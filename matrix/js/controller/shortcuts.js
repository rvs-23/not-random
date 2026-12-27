/**
 * @file matrix/js/controller/shortcuts.js
 * Keys that work anywhere on the page: Ctrl + \ for the terminal, and the Konami code.
 */
import { toggleTerminalVisibility } from "./terminalController.js";
import { recordEgg } from "../eggs.js";

let konamiCodeSequence = [];
// The last keys pressed, so a stray extra ↑ doesn't spoil the code.
let recentKeys = [];
// What was on the input line before the ↑ that began it.
let beforeArrows = "";
let crtModeActive = false;
let commandInputElement;
let onCrtToggleFeedback = (_isActive) => {};

/** `onCrtToggleCb` hears whether CRT mode is on, each time the Konami code changes it. */
export function initializeShortcuts(config, onCrtToggleCb) {
  konamiCodeSequence = config?.config?.terminal?.konamiCodeSequence || [];
  commandInputElement = document.getElementById("command-input");
  onCrtToggleFeedback = onCrtToggleCb;
  document.addEventListener("keydown", globalKeydownHandler);
  // Capture: before the input's own handler recalls history on ↑.
  document.addEventListener("keydown", konamiKeydownHandler, true);
}

/** Says nothing in the terminal, unlike the Konami code. */
export function setCrtMode(active) {
  crtModeActive = active;
  document.body.classList.toggle("crt-mode", crtModeActive);
}

function toggleCrtMode(activate) {
  setCrtMode(typeof activate === "boolean" ? activate : !crtModeActive);
  if (typeof onCrtToggleFeedback === "function") {
    onCrtToggleFeedback(crtModeActive);
  }
}

function konamiKeydownHandler(e) {
  if (!konamiCodeSequence.length) return;
  const key = e.key.toLowerCase();
  if (key === "arrowup" && recentKeys[recentKeys.length - 1] !== key) {
    beforeArrows = commandInputElement?.value ?? "";
  }
  recentKeys.push(key);
  if (recentKeys.length > konamiCodeSequence.length) recentKeys.shift();
  if (!konamiCodeSequence.every((k, i) => k.toLowerCase() === recentKeys[i])) return;

  recentKeys = [];
  // Keeps the last "a" out of the input; the "b" and any recalled history go too.
  e.preventDefault();
  if (commandInputElement) commandInputElement.value = beforeArrows;
  toggleCrtMode();
  recordEgg("konami");
}

function globalKeydownHandler(e) {
  const key = e.key;

  if (e.ctrlKey && (key === "\\" || key === "|")) {
    e.preventDefault();
    toggleTerminalVisibility();
    return;
  }

  if (
    document.activeElement === commandInputElement ||
    document.activeElement.tagName === "A"
  ) {
    if (key === "Escape" && document.activeElement === commandInputElement) {
      commandInputElement.blur();
    }
    return;
  }
}
