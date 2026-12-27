/**
 * @file matrix/js/controller/loaderScreen.js
 * The loading screen: random characters, and a line of status that changes.
 */

let matrixLoaderCharsEl, decryptStatusEl, loadingScreenEl;
let loaderCharInterval, statusCyclingInterval;
let currentLoadingMsgIndex = 0;
let allMatrixChars = "";
let loadingMessages = [];

export function initializeLoaderScreen(loaderConfig) {
  loadingScreenEl = document.getElementById("loading-screen");
  matrixLoaderCharsEl = document.getElementById("matrix-loader-chars");
  decryptStatusEl = document.getElementById("decrypt-status");

  allMatrixChars = loaderConfig.matrixChars || "01";
  loadingMessages = loaderConfig.messages || ["LOADING..."];

  if (loadingScreenEl && !loadingScreenEl.classList.contains("hidden")) {
    loaderCharInterval = setInterval(animateLoaderMatrixChars, 120);
    animateLoaderMatrixChars();
    updateLoadingStatusMessage();
    statusCyclingInterval = setInterval(updateLoadingStatusMessage, 340);
  }
}

function animateLoaderMatrixChars() {
  if (!matrixLoaderCharsEl) return;
  let text = "";
  const lines = 4;
  const charsPerLine = 28;
  for (let i = 0; i < lines * charsPerLine; i++) {
    text += allMatrixChars[Math.floor(Math.random() * allMatrixChars.length)];
    if ((i + 1) % charsPerLine === 0 && i < lines * charsPerLine - 1)
      text += "\n";
  }
  matrixLoaderCharsEl.textContent = text;
}

function updateLoadingStatusMessage() {
  if (!decryptStatusEl) return;
  if (currentLoadingMsgIndex < loadingMessages.length) {
    decryptStatusEl.textContent = loadingMessages[currentLoadingMsgIndex];
    currentLoadingMsgIndex++;
  } else {
    decryptStatusEl.textContent =
      loadingMessages[loadingMessages.length - 1] || "SYSTEM ONLINE.";
    if (statusCyclingInterval) clearInterval(statusCyclingInterval);
  }
}

export function hideLoadingScreen() {
  clearInterval(loaderCharInterval);
  clearInterval(statusCyclingInterval);
  loadingScreenEl?.classList.add("hidden");
}
