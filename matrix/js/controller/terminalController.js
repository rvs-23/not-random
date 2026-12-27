// @ts-check
/**
 * @file terminalController.js
 * Manages terminal DOM elements, input, output, history, and related functionalities.
 */

import { escapeHtml, isTouch, own } from "../utils.js";
import { recordEgg } from "../eggs.js";
import { decodeReveal } from "../effects/decode.js";
import { ALIASES, HIDDEN_COMMANDS } from "../commands/0_index.js";
import { themes } from "../config/index.js";
import { problem } from "../print.js";
import { listedManPages } from "../commands/man.js";
import { RAIN_SUBCOMMANDS, RAIN_SWITCHES, GRAVITY_LEVELS } from "../commands/rain.js";
import { TERM_SUBCOMMANDS } from "../commands/term.js";

const MAX_HISTORY = 100;
/** Blocks of output kept; the oldest go first. */
const MAX_BLOCKS = 300;

const state = {
  elements: { output: null, input: null, container: null },
  // `draft` is the unsent line, kept while the arrows walk through old ones.
  history: { entries: [], index: 0, draft: "" },
  terminal: { visible: true, opacity: 0.8 },
  lastCommand: null, // the echoed line of the last command run
  // Tab: the command names it offers, the matches for what was typed, which
  // comes next, and the line it last wrote.
  completion: { names: [], matches: [], next: 0, wrote: null },
  config: { user: { userName: "User" }, welcomeMsg: "Welcome!" },
  commands: {},
  getContext: () => ({}),
};

/** Ready for typing, unless that would raise a phone's keyboard over the page. */
export function focusInput() {
  if (!isTouch()) state.elements.input?.focus();
}

export function initializeTerminalController(
  config,
  commands,
  commandContextFunc,
) {
  state.elements.output = document.getElementById("terminal-output");
  state.elements.input = document.getElementById("command-input");
  state.elements.container = document.getElementById("contentContainer");

  const termConfig = config.config.terminal;
  state.terminal.opacity =
    termConfig.initialOpacity ?? state.terminal.opacity;
  state.config.user = config.config.user || state.config.user;

  state.commands = commands;
  state.getContext = commandContextFunc;

  // Tab offers neither the hidden easter eggs nor the older names.
  state.completion.names = Object.keys(state.commands)
    .filter((cmd) => !HIDDEN_COMMANDS.has(cmd) && !own(ALIASES, cmd))
    .sort();

  // Setup initial styles and welcome message
  document.documentElement.style.setProperty(
    "--terminal-opacity",
    String(state.terminal.opacity),
  );

  const plainNameArt = `<span class="ascii-name">${(state.config.user.name || "USER").toUpperCase()}</span>`;
  const welcomeText = `Type 'help' for commands. Toggle terminal: Ctrl + \\ or nav bar icon.`;
  state.config.welcomeMsg = `${plainNameArt}\n${welcomeText}`;

  if (state.elements.input) {
    state.elements.input.addEventListener("keydown", handleCommandInputKeydown);
    state.elements.input.addEventListener("input", () => {
      state.getContext().rainEngine?.hush(state.elements.container);
      state.completion.wrote = null;
    });
  }
  // Names in the output that run when tapped (print.js).
  state.elements.output?.addEventListener("click", (e) => {
    const name = /** @type {HTMLElement} */ (e.target).closest("[data-run]");
    if (!name || state.elements.input?.disabled) return;
    runCommand(/** @type {HTMLElement} */ (name).dataset.run);
  });
  if (state.elements.container) {
    state.elements.container.addEventListener("click", (e) => {
      if (!state.terminal.visible) return;
      const target = /** @type {HTMLElement} */ (e.target);
      if (target.closest("a, button, input")) return;
      // The click that ends a selection: focusing now would clear it.
      if (window.getSelection()?.isCollapsed === false) return;
      // On a phone this opens the keyboard, so only the input line does it.
      if (target.closest(".prompt-line")) state.elements.input?.focus();
      else focusInput();
    });
  }

  // Tapping the rain (outside the terminal) blurs the input — the touch
  // equivalent of Esc/Ctrl+\ for dismissing the mobile keyboard. Listen on
  // document, not the canvas: #matrix-canvas is pointer-events:none, so taps
  // pass straight through it and a canvas listener never fires.
  document.addEventListener("pointerdown", (e) => {
    if (document.activeElement !== state.elements.input) return;
    if (state.elements.container?.contains(e.target)) return;
    state.elements.input?.blur();
  });

  displayInitialWelcomeMessage(true);
  renderCommandChips(Boolean(config.paperIndex));
  document.body.classList.remove("terminal-hidden");

  focusInput();
}

/**
 * Add output, and scroll to its end, unless that would push the command that
 * made it out of view: long output is read from its start.
 */
export function appendToTerminal(htmlContent, type = "output-text-wrapper") {
  if (!state.elements.output) return null;
  const lineDiv = document.createElement("div");
  lineDiv.classList.add(type);
  lineDiv.innerHTML = htmlContent;
  const { output } = state.elements;
  output.appendChild(lineDiv);
  // Before the scroll below, which is measured from what is left.
  while (output.childElementCount > MAX_BLOCKS) output.firstElementChild.remove();
  const end = output.scrollHeight - output.clientHeight;
  output.scrollTop = state.lastCommand?.isConnected
    ? Math.min(end, state.lastCommand.offsetTop)
    : end;
  return lineDiv;
}

/** Echo + record + dispatch a command line. Shared by Enter and runCommand. */
function submitCommand(fullCommandText, remember = true) {
  if (!fullCommandText) return;
  if (
    remember &&
    state.history.entries[state.history.entries.length - 1] !== fullCommandText
  ) {
    state.history.entries.push(fullCommandText);
    if (state.history.entries.length > MAX_HISTORY) {
      state.history.entries.shift();
    }
  }
  state.history.index = state.history.entries.length;
  state.history.draft = "";

  state.lastCommand = null; // the new line is the one to scroll to
  state.lastCommand = appendToTerminal(
    `<div><span class="prompt-arrow">&gt;</span> <span class="output-command">${escapeHtml(fullCommandText)}</span></div>`,
  );

  void processCommand(fullCommandText);
  // After the command, so that `rain ripple` answers with one.
  state.getContext().rainEngine?.ripple(state.elements.container);
}

/**
 * Run a command programmatically — used by click-to-run chips and deep links.
 * @param {string} text
 * @param {{ remember?: boolean }} [opts] - `false` when the visitor typed something else to get here.
 */
export function runCommand(text, { remember = true } = {}) {
  const trimmed = (text || "").trim();
  if (!trimmed) return;
  setInput("");
  submitCommand(trimmed, remember);
  focusInput();
}

/**
 * Lock or unlock command entry — the input and the click-to-run chips — for
 * cinematic sequences (`wake`). Unlocking also refocuses the input.
 * @param {boolean} locked
 */
export function setInputLocked(locked) {
  if (state.elements.input) state.elements.input.disabled = locked;
  document
    .querySelectorAll("#command-chips .command-chip")
    .forEach((chip) => {
      /** @type {HTMLButtonElement} */ (chip).disabled = locked;
    });
  if (!locked) focusInput();
}

/** Render clickable command chips above the input for quick discovery. */
function renderCommandChips(paperPublished = false) {
  const host = document.getElementById("command-chips");
  if (!host) return;
  const chips = paperPublished
    ? ["about", "whoami", "skills", "contact", "rain", "help"]
    : ["whoami", "skills", "contact", "rain", "help"];
  host.replaceChildren();
  for (const cmd of chips) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "command-chip";
    btn.textContent = cmd;
    btn.setAttribute("aria-label", `Run ${cmd}`);
    btn.addEventListener("click", () => runCommand(cmd));
    host.appendChild(btn);
  }
}

function handleCommandInputKeydown(e) {
  if (!state.terminal.visible) return;
  // A Chinese or Japanese keyboard is still composing (229 in Safari): its Enter picks a character.
  if (!isTouch() && (e.isComposing || e.keyCode === 229)) return;

  if (e.key === "PageUp" || e.key === "PageDown") {
    e.preventDefault();
    const { output } = state.elements;
    output.scrollTop += (e.key === "PageUp" ? -0.9 : 0.9) * output.clientHeight;
    return;
  }

  if (e.key === "Tab") {
    // Nothing to complete, or going back: Tab moves on, as on any page.
    if (e.shiftKey || !state.elements.input.value) return;
    if (state.elements.input.disabled || complete()) e.preventDefault();
    return;
  }

  if (e.key === "Enter") {
    e.preventDefault();
    if (state.elements.input.disabled) return;
    const fullCommandText = state.elements.input.value.trim();
    setInput("");
    submitCommand(fullCommandText);
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    walkHistory(e.key === "ArrowUp" ? -1 : 1);
  }
}

/** Replaces the line. What Tab was offering belonged to the old one. */
function setInput(text) {
  state.elements.input.value = text;
  state.completion.wrote = null;
}

/** A line back or forward. After the newest comes the one not sent yet. */
function walkHistory(step) {
  const { history } = state;
  const { input } = state.elements;
  const last = history.entries.length;
  if (history.index === last) history.draft = input.value;
  history.index = Math.min(last, Math.max(0, history.index + step));
  setInput(history.entries[history.index] ?? history.draft);
  setTimeout(() => input.setSelectionRange(input.value.length, input.value.length), 0);
}

/** What the last word of a line could become. */
function completionsFor(line) {
  const words = line.toLowerCase().split(" ");
  const typed = words[words.length - 1];
  let names = [];
  if (words.length === 1) names = state.completion.names;
  else if (own(state.commands, words[0])) names = getArgumentSuggestions(words[0], state.getContext(), line);
  return names.filter((name) => name.startsWith(typed));
}

/**
 * Completes the word being typed. Pressed again, it goes on to the next match.
 * @returns {boolean} Whether there was anything to complete.
 */
function complete() {
  const { completion } = state;
  const { input } = state.elements;
  if (input.value !== completion.wrote) {
    completion.matches = completionsFor(input.value);
    completion.next = 0;
  }
  const { matches } = completion;
  if (!matches.length) return false;
  const before = input.value.slice(0, input.value.lastIndexOf(" ") + 1);
  input.value = completion.wrote = before + matches[completion.next++ % matches.length];
  return true;
}

// Exported for the contract smoke test — pure function of (command, context, input).
export function getArgumentSuggestions(commandName, context, currentInput) {
  const inputParts = currentInput.trim().split(/\s+/);
  // Words the user has finished typing: a trailing space commits the last word,
  // otherwise it's still being typed. Fixes "rain preset " + Tab suggesting
  // subcommands (the old trim-then-split dropped the trailing space, so a
  // committed 2-word input was indistinguishable from a mid-word one).
  const completedParts = currentInput.endsWith(" ")
    ? inputParts.length
    : inputParts.length - 1;
  switch (own(ALIASES, commandName) ?? commandName) {
    case "theme":
      // Single-argument commands: nothing to complete after the first arg.
      return completedParts >= 2 ? [] : [...themes];
    case "rain": {
      if (completedParts <= 1) return [...RAIN_SUBCOMMANDS];
      const { presets = {}, fontSets = {} } = context.rainEngine ?? {};
      const values = {
        preset: Object.keys(presets).sort(),
        font: Object.keys(fontSets).sort(),
        size: ["reset"],
        gravity: ["off", ...Object.keys(GRAVITY_LEVELS)],
        glyphspeed: ["reset", "1", "3", "6", "10", "15", "20"],
        motion: ["on", "off"],
        ...Object.fromEntries(RAIN_SWITCHES.map((name) => [name, ["on", "off"]])),
      };
      return own(values, inputParts[1]?.toLowerCase()) ?? [];
    }
    case "term": {
      if (completedParts <= 1) return [...TERM_SUBCOMMANDS];
      const values = {
        opacity: ["reset"],
        fontsize: ["small", "default", "large"],
        size: ["reset"],
      };
      return own(values, inputParts[1]?.toLowerCase()) ?? [];
    }
    case "help":
      return completedParts >= 2 ? [] : listedManPages(context.manPages);
    case "wallpaper":
      return completedParts >= 2 ? [] : Object.keys(context.config?.wallpaper?.sizes || {});
    case "download":
      return completedParts >= 2 ? [] : ["cv"];
    default:
      return [];
  }
}

async function processCommand(fullCommandText) {
  const parts = [];
  let inQuotes = false;
  let currentPart = "";
  for (let i = 0; i < fullCommandText.length; i++) {
    const char = fullCommandText[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === " " && !inQuotes) {
      if (currentPart) parts.push(currentPart);
      currentPart = "";
    } else {
      currentPart += char;
    }
  }
  if (currentPart) parts.push(currentPart);

  if (!parts.length) return;

  const commandName = parts[0].toLowerCase();
  const command = own(state.commands, commandName);
  const context = state.getContext();
  try {
    if (command) {
      await command(parts.slice(1), context);
      recordEgg(commandName); // no-op unless it's a tracked easter egg
    } else {
      // Anything that isn't a command is read as a question.
      await state.commands.ask(parts, context);
    }
  } catch (err) {
    console.error("Error executing command:", commandName, err);
    appendToTerminal(problem(`'${commandName}' went wrong: ${err.message || "unknown error"}`));
  }
}

// Holds the deferred decode-on-load tagline animation until the loader fades.
let pendingWelcomeDecode = null;

function displayInitialWelcomeMessage(animate = false) {
  if (!state.elements.output || !state.config.welcomeMsg) return;

  // welcomeMsg is "<name banner>\n<tagline>". Show the banner instantly; the
  // tagline can decode-reveal on first load only (not on every `clear`).
  const [nameHtml, ...taglineParts] = state.config.welcomeMsg.split("\n");
  const tagline = taglineParts.join(" ");
  const wrapper = appendToTerminal(
    `${nameHtml}<br/><span class="welcome-tagline"></span>`,
    "output-welcome-wrapper",
  );
  const taglineEl = /** @type {HTMLElement|null} */ (
    wrapper?.querySelector(".welcome-tagline")
  );
  if (!taglineEl) return;
  taglineEl.textContent = tagline;

  const reduce = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (animate && !reduce) {
    // Stash the decode rather than running it now: init happens behind the
    // still-visible loader, so playing it here would finish unseen. main.js
    // calls playWelcomeDecode() once the loader fades and the terminal shows.
    // Until then the line keeps its place, so nothing below it moves later.
    taglineEl.style.visibility = "hidden";
    pendingWelcomeDecode = async () => {
      taglineEl.style.visibility = "";
      // The scrambled characters are wider, and could wrap onto another line.
      taglineEl.style.height = `${taglineEl.offsetHeight}px`;
      await decodeReveal(taglineEl, tagline, { duration: 900 });
      taglineEl.style.height = "";
    };
  }
}

/** Play the deferred decode-on-load tagline (once, after the loader hides). */
export function playWelcomeDecode() {
  if (!pendingWelcomeDecode) return;
  const run = pendingWelcomeDecode;
  pendingWelcomeDecode = null;
  run(); // fire-and-forget: decoration, never blocks input
}

export function clearTerminalOutput() {
  if (state.elements.output) {
    state.elements.output.innerHTML = "";
    displayInitialWelcomeMessage();
  }
}

/** Back to the look the stylesheet and the settings give it. */
export function resetTerminalAppearance() {
  setTerminalOpacity(state.terminal.opacity);
  setTerminalFontSize("");
  setTerminalSize("", "");
}

/** @param {string} width @param {string} height - CSS lengths; "" for the default. */
export function setTerminalSize(width, height) {
  Object.assign(state.elements.container.style, { width, height });
}

export function getTerminalSize() {
  const { width, height } = state.elements.container.style;
  return { width, height };
}

/** @param {number} share - 0 to 1 */
export function setTerminalOpacity(share) {
  document.documentElement.style.setProperty("--terminal-opacity", String(share));
}

export function getTerminalOpacity() {
  const style = getComputedStyle(document.documentElement);
  return parseFloat(style.getPropertyValue("--terminal-opacity"));
}

/** @param {string} size - A CSS size; "" for the default. */
export function setTerminalFontSize(size) {
  document.documentElement.style.setProperty("--terminal-font-size", size);
}

export function getTerminalFontSize() {
  return document.documentElement.style.getPropertyValue("--terminal-font-size");
}

const TERMINAL_HIDDEN_MSG = "Terminal hidden. Restore: Ctrl + \\ or nav icon.";
const TERMINAL_RESTORED_MSG = "Terminal restored. Hide: Ctrl + \\ or nav icon.";

// The in-flight show/hide animationend handler. Every toggle drops it first,
// so a hide handler can't outlive a fast re-show and fire on the show
// animation's animationend (which stranded a "visible" terminal as .hidden).
let pendingToggleEnd = null;

/** Run `finish` when the container's own toggle animation ends. */
function onToggleAnimationEnd(container, finish) {
  if (pendingToggleEnd) {
    container.removeEventListener("animationend", pendingToggleEnd);
    pendingToggleEnd = null;
  }
  // Reduced motion sets `animation: none`, so animationend never fires —
  // apply the end state now instead of leaking a listener that never runs.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return;
  }
  pendingToggleEnd = (e) => {
    if (e.target !== container) return; // bubbled from a child animation
    container.removeEventListener("animationend", pendingToggleEnd);
    pendingToggleEnd = null;
    finish();
  };
  container.addEventListener("animationend", pendingToggleEnd);
}

export function toggleTerminalVisibility() {
  state.terminal.visible = !state.terminal.visible;

  const container = state.elements.container;
  container.classList.remove("is-appearing", "is-hiding");

  if (!state.terminal.visible) {
    // Drop focus so the mobile on-screen keyboard dismisses with the terminal.
    state.elements.input?.blur();
    container.classList.add("is-hiding");
    document.body.classList.add("terminal-hidden");

    onToggleAnimationEnd(container, () => {
      container.classList.add("hidden");
      container.classList.remove("is-hiding");
    });

    if (state.elements.output) {
      appendToTerminal(`<div>${TERMINAL_HIDDEN_MSG}</div>`);
    }
  } else {
    container.classList.remove("hidden");
    container.style.display = "flex";

    container.classList.add("is-appearing");
    document.body.classList.remove("terminal-hidden");

    onToggleAnimationEnd(container, () => {
      container.classList.remove("is-appearing");
    });

    setTimeout(focusInput, 50);

    const lastMessageElement = state.elements.output
      ? state.elements.output.lastChild
      : null;
    const lastMessageText = lastMessageElement
      ? lastMessageElement.textContent
      : "";
    if (
      !lastMessageText ||
      (!lastMessageText.includes(TERMINAL_HIDDEN_MSG) &&
        !lastMessageText.includes(TERMINAL_RESTORED_MSG))
    ) {
      if (state.elements.output) {
        appendToTerminal(`<div>${TERMINAL_RESTORED_MSG}</div>`);
      }
    }
  }
}

/** @param {string} name @returns {boolean} False if there is no such theme. */
export function applyTheme(name) {
  if (!themes.includes(name)) return false;
  for (const className of [...document.body.classList]) {
    if (className.startsWith("theme-")) document.body.classList.remove(className);
  }
  document.body.classList.add(`theme-${name}`);
  return true;
}

export function getCurrentThemeName() {
  const themeClass = Array.from(document.body.classList).find((cls) =>
    cls.startsWith("theme-"),
  );
  return themeClass ? themeClass.replace("theme-", "") : "default";
}
