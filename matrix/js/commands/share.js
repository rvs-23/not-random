// @ts-check
/**
 * @file matrix/js/commands/share.js
 * Copies a link that opens the terminal with this theme, preset and font.
 */

import { done } from "../print.js";
import { escapeHtml } from "../utils.js";

/** What the terminal starts with. A link leaves it out, so it stays short. */
const USUAL = { theme: "green", preset: "default", font: "classic" };

const PARTS = /** @type {(keyof typeof USUAL)[]} */ (Object.keys(USUAL));

/**
 * The look in the address of a shared link, or null if it isn't one. Whoever
 * applies a name has to check that it exists.
 * @param {string} search - What follows the address, as "?theme=amber".
 */
export function sharedLook(search) {
  const asked = new URLSearchParams(search);
  if (!PARTS.some((part) => asked.has(part))) return null;
  return /** @type {typeof USUAL} */ (Object.fromEntries(PARTS.map((part) => [part, asked.get(part) ?? USUAL[part]])));
}

export default async function shareCommand(/** @type {string[]} */ _args, /** @type {any} */ { appendToTerminal, getCurrentTheme, rainEngine }) {
  const now = { theme: getCurrentTheme(), preset: rainEngine?.activePresetName, font: rainEngine?.activeFontSet };
  const link = new URL("/matrix/", window.location.origin);
  for (const part of PARTS) {
    if (now[part] && now[part] !== USUAL[part]) link.searchParams.set(part, now[part]);
  }

  let copied = true;
  try {
    await navigator.clipboard.writeText(link.href);
  } catch {
    copied = false; // the browser doesn't allow it, or is too old
  }
  const href = escapeHtml(link.href);
  appendToTerminal(
    done(copied ? "Link copied. It opens with this rain." : "This link opens with this rain.", `<a href="${href}" target="_blank" rel="noopener">${href}</a>`),
  );
}
