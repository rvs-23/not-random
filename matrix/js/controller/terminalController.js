// @ts-check
/**
 * @file matrix/js/controller/terminalController.js
 * The terminal window: its input line, output, history, Tab, look, and running commands.
 */

import { escapeHtml, isTouch, own } from "../utils.js";
import { recordEgg } from "../eggs.js";
import { decodeReveal, prefersReducedMotion } from "../effects/decode.js";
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
  elements: { output: null, input: null, ghost: null, container: null },
  // `draft` is the unsent line, kept while the arrows walk through old ones.
  history: { entries: [], index: 0, draft: "" },
  // `opacity` is the default, which a reset goes back to.
  terminal: { visible: true, opacity: 0 },
  lastCommand: null, // the echoed line of the last command run
  // Tab: the names it offers, the matches for what was typed, which comes next, and the line it last wrote.
  completion: { names: [], matches: [], next: 0, wrote: null },
  welcomeMsg: "",
  commands: {},
  getContext: () => ({}),
};

/** Ready for typing, unless that would raise a phone's keyboard over the page. */
export function focusInput() {
  if (!isTouch()) state.elements.input?.focus();
}

/** Call once. `commandContextFunc` returns what every command receives. */
export function initializeTerminalController(
  config,
  commands,
  commandContextFunc,
) {
  state.elements.output = document.getElementById("terminal-output");
  state.elements.input = document.getElementById("command-input");
  state.elements.ghost = document.getElementById("command-ghost");
  state.elements.container = document.getElementById("contentContainer");

  const termConfig = config.config.terminal;
  state.terminal.opacity = termConfig.initialOpacity;

  state.commands = commands;
  state.getContext = commandContextFunc;

  // Hidden commands and older names are not offered.
  state.completion.names = Object.keys(state.commands)
    .filter((cmd) => !HIDDEN_COMMANDS.has(cmd) && !own(ALIASES, cmd))
    .sort();

  document.documentElement.style.setProperty(
    "--terminal-opacity",
    String(state.terminal.opacity),
  );

  const plainNameArt = `<span class="ascii-name">${config.config.user.name.toUpperCase()}</span>`;
  state.welcomeMsg = `${plainNameArt}\n${config.config.welcome}`;

  if (state.elements.input) {
    state.elements.input.addEventListener("keydown", handleCommandInputKeydown);
    state.elements.input.addEventListener("input", () => {
      state.getContext().rainEngine?.hush(state.elements.container);
      state.completion.wrote = null;
      showGhost();
    });
    // A press must not take the focus from the line. An iPhone gives the focus
    // away after `touchend`, closes its keyboard and forgets the click.
    state.elements.ghost.addEventListener("mousedown", (e) => e.preventDefault());
    state.elements.ghost.addEventListener("touchend", takeGhost);
    state.elements.ghost.addEventListener("click", takeGhost);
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

  // A tap on the rain closes a phone's keyboard. The canvas takes no pointer events, so listen on document.
  document.addEventListener("pointerdown", (e) => {
    if (document.activeElement !== state.elements.input) return;
    if (state.elements.container?.contains(e.target)) return;
    state.elements.input?.blur();
  });

  displayInitialWelcomeMessage(true);
  renderCommandChips();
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

/** Prints the line, remembers it, and runs it. */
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
 * Runs a line as if it was typed.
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
 * For a scene, during which nothing else may run. Unlocking puts the focus back.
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

function renderCommandChips() {
  const host = document.getElementById("command-chips");
  if (!host) return;
  host.replaceChildren();
  for (const cmd of ["about", "whoami", "skills", "contact", "rain", "help"]) {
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

  if (e.key === "ArrowRight" && state.elements.ghost.textContent) {
    const { value, selectionStart } = state.elements.input;
    if (selectionStart === value.length && complete()) e.preventDefault();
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
  showGhost();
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
  showGhost();
  return true;
}

/** A press on the faint letters: finishes the word, ready for the next one. */
function takeGhost(e) {
  e.preventDefault();
  const { input } = state.elements;
  complete();
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

/** Once a word has begun, shows faintly what Tab would add to it. A line too long for the window shows nothing. */
function showGhost() {
  const { input, ghost } = state.elements;
  const typed = input.value.slice(input.value.lastIndexOf(" ") + 1);
  const fits = input.scrollWidth <= input.clientWidth;
  ghost.textContent = typed && fits ? (completionsFor(input.value)[0] ?? "").slice(typed.length) : "";
  ghost.style.setProperty("--typed", String(input.value.length));
}

/** Everything the word being typed could be, before what is typed of it counts. */
export function getArgumentSuggestions(commandName, context, currentInput) {
  const inputParts = currentInput.trim().split(/\s+/);
  // A space at the end means that the last word is finished.
  const completedParts = currentInput.endsWith(" ")
    ? inputParts.length
    : inputParts.length - 1;
  switch (own(ALIASES, commandName) ?? commandName) {
    case "theme":
      return completedParts >= 2 ? [] : [...themes];
    case "rain": {
      if (completedParts <= 1) return [...RAIN_SUBCOMMANDS];
      if (completedParts >= 3) return [];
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
      if (completedParts >= 3) return [];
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
      recordEgg(commandName);
    } else {
      // Anything that isn't a command is read as a question.
      await state.commands.ask(parts, context);
    }
  } catch (err) {
    console.error("Error executing command:", commandName, err);
    appendToTerminal(problem(`'${commandName}' went wrong: ${err.message || "unknown error"}`));
  }
}

let pendingWelcomeDecode = null;

function displayInitialWelcomeMessage(animate = false) {
  if (!state.elements.output) return;

  // Its first line is the name, the rest the tagline.
  const [nameHtml, ...taglineParts] = state.welcomeMsg.split("\n");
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

  if (animate && !prefersReducedMotion()) {
    // The loading screen still hides it: playWelcomeDecode() runs this later. The line keeps its place until then.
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

/** Decodes the tagline, the first time only. Call it once the loading screen is gone. */
export function playWelcomeDecode() {
  if (!pendingWelcomeDecode) return;
  const run = pendingWelcomeDecode;
  pendingWelcomeDecode = null;
  run();
}

/** Leaves the welcome message. */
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

// Each toggle drops the last one's handler. Else a quick hide and show would end hidden.
let pendingToggleEnd = null;

/** Run `finish` when the container's own toggle animation ends. */
function onToggleAnimationEnd(container, finish) {
  if (pendingToggleEnd) {
    container.removeEventListener("animationend", pendingToggleEnd);
    pendingToggleEnd = null;
  }
  // With reduced motion there is no animation, so its end never comes.
  if (prefersReducedMotion()) {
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
    // Closes a phone's keyboard too.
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

/** "default" if the page has no theme. */
export function getCurrentThemeName() {
  const themeClass = Array.from(document.body.classList).find((cls) =>
    cls.startsWith("theme-"),
  );
  return themeClass ? themeClass.replace("theme-", "") : "default";
}
