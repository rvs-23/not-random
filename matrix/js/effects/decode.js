/**
 * @file matrix/js/effects/decode.js
 * Text that starts as random characters and settles from left to right, and a
 * wait that can be cut short.
 */

const GLYPHS = "アァカサタナハマヤャラワガザダバパ0123456789ABCDEF";

/** When the last character starts to settle: 0 is with the first, 1 is at the very end. */
const STAGGER = 0.65;

export function prefersReducedMotion() {
  return Boolean(
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
}

/**
 * Resolves once the final text stands. With reduced motion that is at once.
 * @param {HTMLElement} element - Loses whatever it holds.
 * @param {string} text - Plain text, not HTML.
 * @param {object} [opts]
 * @param {number} [opts.duration] - In ms.
 * @param {AbortSignal} [opts.signal] - Aborting shows the final text at once.
 * @returns {Promise<void>}
 */
export function decodeReveal(element, text, opts = {}) {
  const { duration = 1000, signal } = opts;
  if (prefersReducedMotion() || signal?.aborted) {
    element.textContent = text;
    return Promise.resolve();
  }
  const chars = [...text];
  const len = chars.length;
  const totalFrames = 22;
  const frameMs = duration / totalFrames;
  let frame = 0;

  // Hidden from screen readers, so a live region only reads out the final text.
  const scramble = document.createElement("span");
  scramble.setAttribute("aria-hidden", "true");
  element.replaceChildren(scramble);

  return new Promise((resolve) => {
    const finish = () => {
      clearInterval(interval);
      signal?.removeEventListener("abort", finish);
      element.textContent = text;
      resolve();
    };
    signal?.addEventListener("abort", finish);
    const interval = setInterval(() => {
      let output = "";
      const progress = frame / totalFrames;

      for (let i = 0; i < len; i++) {
        if (chars[i] === " ") {
          output += " ";
          continue;
        }

        const charDelay = (i / len) * STAGGER;
        const charProgress = Math.max(0, (progress - charDelay) / (1 - charDelay));

        if (charProgress >= 1) {
          output += chars[i];
        } else if (charProgress > 0.5 && Math.random() < charProgress) {
          output += chars[i];
        } else {
          output += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }

      scramble.textContent = output;
      frame++;

      if (frame >= totalFrames) finish();
    }, frameMs);
  });
}

/** @param {number} ms @param {AbortSignal} [signal] - Aborting ends the wait. It never rejects. */
export function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });
}
