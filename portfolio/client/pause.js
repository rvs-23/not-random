/**
 * @file portfolio/client/pause.js
 * The button that pauses the moving light. The choice is kept, and holds for
 * every page that has one.
 */

let paused = false;
try {
  paused = localStorage.getItem("rv_paused") === "1";
} catch {
  // Storage is blocked: the choice lasts for this visit.
}

export const isPaused = () => paused;

/** `apply(paused)` stops what moves, or lets it go on. */
export function pauseButton(apply) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pause";
  const label = () => {
    button.textContent = paused ? "Play" : "Pause";
    button.setAttribute("aria-label", `${button.textContent} the moving characters`);
  };
  button.addEventListener("click", () => {
    paused = !paused;
    apply(paused);
    label();
    try {
      localStorage.setItem("rv_paused", paused ? "1" : "0");
    } catch {
      // As above.
    }
  });
  label();
  return button;
}
