// @ts-check
/**
 * @file matrix/js/eggs.js
 * Tracks which easter eggs the visitor has discovered, in localStorage.
 */

const STORAGE_KEY = "rv_eggs";

/** Every egg, as `ee` lists them: the hidden commands by name, and the Konami code. */
export const EGGS = [
  { id: "wake", desc: 'The Matrix opening sequence. "Wake up..."' },
  { id: "redpill", desc: "You take the red pill. Welcome to the real world." },
  { id: "bluepill", desc: "The story ends. Ignorance is bliss." },
  { id: "nospoon", desc: "The terminal bends. It is only yourself." },
  { id: "sudo", desc: "Attempt superuser command." },
  { id: "decode", desc: "Decode-reveal a random Matrix quote." },
  {
    id: "konami",
    label: "Konami code",
    desc: "<span class='output-text-small'>&uarr;&uarr;&darr;&darr;&larr;&rarr;&larr;&rarr;BA</span> Toggles CRT mode.",
  },
];
const isEgg = (id) => EGGS.some((egg) => egg.id === id);

/** The ids found so far. Whatever else is in storage is left out. */
export function getUnlockedEggs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(isEgg) : [];
  } catch {
    return [];
  }
}

/** Safe to call with any command's name: only an egg is kept, and only once. */
export function recordEgg(id) {
  if (!isEgg(id)) return;
  const unlocked = getUnlockedEggs();
  if (unlocked.includes(id)) return;
  unlocked.push(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked));
  } catch {
    // Storage is blocked: nothing to remember.
  }
}

export function clearEggs() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // As above.
  }
}
