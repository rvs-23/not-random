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
import { contactLinks } from "./commands/contact.js";
import { restoreRain, whyStill } from "./commands/rain.js";
import { chosenOpacity, restoreTerm } from "./commands/term.js";
import { load, save } from "./settings.js";
import { own, renderTree } from "./utils.js";
import { loader, sentientRainPhrases } from "./config/index.js";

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

/** Gives the icons at the bottom their addresses. Medium's stays hidden without one. */
function hydrateNavLinks({ user, contact }) {
  for (const { key, href } of [...contactLinks(user, contact), { key: "cv", href: user.cvLink }]) {
    const link = document.getElementById(`nav-${key}-link`);
    if (!link || !href) continue;
    link.href = href;
    link.classList.remove("nav-icon--hidden");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  initializeLoaderScreen(loader);
  const allData = await loadAllData();

  // The theme first: the rain reads its colours when it starts.
  terminalController.applyTheme(load("theme") ?? "");

  let rainEngine = null;
  try {
    rainEngine = new RainEngine(allData.rainConfig, sentientRainPhrases);
  } catch (err) {
    console.error("Rain engine disabled:", err.message);
  }

  if (rainEngine) restoreRain(rainEngine);

  const registeredCommands = getAllCommands();
  const commandContext = {
    config: allData.config,
    userConfig: allData.config.user,
    skillsData: allData.skillsData,
    hobbiesData: allData.hobbiesData,
    manPages: allData.manPages,
    appendToTerminal: terminalController.appendToTerminal,
    terminalController: terminalController,
    rainEngine: rainEngine,
    renderTree: renderTree,
    mainContentContainer: document.getElementById("contentContainer"),
    getCurrentTheme: terminalController.getCurrentThemeName,
    paper: allData.paperIndex,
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
    // inject anything, wipe someone's settings or hide the terminal.
    const deepLinkCmd = (
      new URLSearchParams(window.location.search).get("cmd") || ""
    )
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    const notByLink = ["reset", "hide", "toggleterm"];
    if (own(registeredCommands, deepLinkCmd) && !notByLink.includes(deepLinkCmd)) {
      setTimeout(() => terminalController.runCommand(deepLinkCmd), 500);
    }
  }

  hydrateNavLinks(allData.config);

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
  revealApp();
  if (!rainStarted) {
    terminalController.appendToTerminal(
      '<div class="output-error">The rain failed to start. The terminal still works.</div>',
    );
  }
});
