/**
 * @file matrix/js/main.js
 * Starts the page: loads the data, starts the rain, and hands the terminal its commands.
 */

import { loadAllData } from "./controller/dataLoader.js";
import {
  initializeLoaderScreen,
  hideLoadingScreen,
} from "./controller/loaderScreen.js";

import RainEngine from "./rain/engine.js";

import * as terminalController from "./controller/terminalController.js";
import { initializeShortcuts } from "./controller/shortcuts.js";

import { getAllCommands } from "./commands/0_index.js";
import { restoreRain, whyStill } from "./commands/rain.js";
import { sharedLook } from "./commands/share.js";
import { chosenOpacity, restoreTerm } from "./commands/term.js";
import { runLink } from "./print.js";
import { load, save } from "./settings.js";
import { own, renderTree } from "./utils.js";
import { loader, phrases } from "./config/index.js";

function initTitleBarDots(tc, config) {
  const dots = document.querySelectorAll(".terminal-dot");
  if (dots.length < 3) return;

  dots[0].addEventListener("click", (e) => {
    e.stopPropagation();
    tc.toggleTerminalVisibility();
  });

  // See-through, and back. It reads the live opacity, because `reset` and `term opacity` change it too.
  const DIM_OPACITY = 0.3;
  const isDim = (opacity) => Math.abs(opacity - DIM_OPACITY) < 0.005;
  dots[1].addEventListener("click", (e) => {
    e.stopPropagation();
    const chosen = chosenOpacity({ config });
    const solid = isDim(chosen) ? config.terminal.initialOpacity : chosen;
    tc.setTerminalOpacity(isDim(tc.getTerminalOpacity()) ? solid : DIM_OPACITY);
  });

  dots[2].addEventListener("click", (e) => {
    e.stopPropagation();
    tc.setTerminalSize("", "");
    save("window", null);
  });
}

/** Shows the icons at the bottom that have an address. */
function showNavLinks({ user }) {
  for (const { icon, href } of user.links) {
    const link = document.getElementById(`nav-${icon}-link`);
    if (!link) continue;
    link.href = href;
    link.classList.remove("nav-icon--hidden");
  }
}

/** The rain takes its colours and typeface from the stylesheet, and Safari runs this script without waiting for it. */
async function stylesheetsLoaded() {
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')];
  // index.html hides the page until style.css shows it. Safari has a `sheet` even for a file that failed.
  const styled = () => getComputedStyle(document.body).visibility === "visible";
  if (links.every((link) => link.sheet) && styled()) return;
  // "load" also comes if one of them failed.
  await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  if (!styled()) document.getElementById("until-styled")?.remove(); // a bare page beats a black one
}

document.addEventListener("DOMContentLoaded", async () => {
  await stylesheetsLoaded();
  initializeLoaderScreen(loader);
  const allData = await loadAllData();

  // The theme first: the rain reads its colours when it starts.
  // A shared link brings its own look, which isn't saved.
  const shared = sharedLook(window.location.search);
  terminalController.applyTheme(shared?.theme ?? load("theme") ?? "");

  let rainEngine = null;
  try {
    rainEngine = new RainEngine(allData.rainConfig, phrases);
  } catch (err) {
    console.error("Rain engine disabled:", err.message);
  }

  if (rainEngine) restoreRain(rainEngine, shared);

  const registeredCommands = getAllCommands();
  const commandContext = {
    config: allData.config,
    userConfig: allData.config.user,
    manPages: allData.manPages,
    appendToTerminal: terminalController.appendToTerminal,
    terminalController: terminalController,
    rainEngine: rainEngine,
    renderTree: renderTree,
    mainContentContainer: document.getElementById("contentContainer"),
    getCurrentTheme: terminalController.getCurrentThemeName,
    commandNames: Object.keys(registeredCommands),
  };

  terminalController.initializeTerminalController(
    allData,
    registeredCommands,
    () => commandContext,
  );
  restoreTerm(commandContext);

  initializeShortcuts(allData, (isCrtActive) => {
    terminalController.appendToTerminal(
      `<div class="output-success">Analog Channel Override: CRT Mode ${
        isCrtActive ? "Engaged" : "Disengaged"
      }.</div>`,
    );
  });

  function revealApp() {
    terminalController.focusInput();

    terminalController.playWelcomeDecode();

    // ?cmd=<name> runs one known command, without arguments. A shared link must not
    // inject anything, wipe someone's settings, fill their clipboard or hide the terminal.
    const deepLinkCmd = (
      new URLSearchParams(window.location.search).get("cmd") || ""
    )
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    const notByLink = ["reset", "hide", "toggleterm", "share"];
    if (own(registeredCommands, deepLinkCmd) && !notByLink.includes(deepLinkCmd)) {
      setTimeout(() => terminalController.runCommand(deepLinkCmd), 500);
    }
  }

  showNavLinks(allData.config);

  const navToggleTerm = document.getElementById("nav-toggle-term");
  if (navToggleTerm) {
    navToggleTerm.addEventListener("click", (e) => {
      e.preventDefault();
      terminalController.toggleTerminalVisibility();
    });
  }

  initTitleBarDots(terminalController, allData.config);

  // Behind the loading screen, so that the fade reveals rain already falling. If it fails, the terminal still opens.
  const rainStarted = rainEngine ? (await rainEngine.start()) !== false : true;
  hideLoadingScreen();
  const still = rainEngine && rainStarted ? whyStill(rainEngine) : "";
  if (still) terminalController.appendToTerminal(still);
  if (shared) {
    terminalController.appendToTerminal(
      `<div>Someone shared this rain with you. Change it with ${runLink("rain")} and ${runLink("theme")}, then ${runLink("share")} yours.</div>`,
    );
  }
  revealApp();
  if (!rainStarted) {
    terminalController.appendToTerminal(
      '<div class="output-error">The rain failed to start. The terminal still works.</div>',
    );
  }
});
