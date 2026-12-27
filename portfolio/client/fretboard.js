/**
 * @file portfolio/client/fretboard.js
 * Draws the strings, lets them ring, runs katakana along them, and opens the
 * entry behind a note. Where everything sits is read back from the page, so
 * the layout stays in fretboard.css.
 */

import { calm, falling, fitCanvas, glyphsReady, kanaTrail, whileVisible } from "./light.js";
import { isPaused, pauseButton } from "./pause.js";
import { pluck, startAudio } from "./sound.js";

const $ = (selector) => document.querySelector(selector);
const board = $(".board");
const says = $(".says");
const hello = $(".hello");
const soundButton = $(".sound");
const flat = matchMedia("(min-width: 62rem)");

const strings = [...document.querySelectorAll(".string")].map((label) => ({ label, gauge: Number(label.dataset.gauge), place: 0, rung: -Infinity, force: 0, head: null }));
const notes = [...document.querySelectorAll(".entry")].map((el) => ({ el, string: strings[el.dataset.string], at: 0 }));

// The strings.

const canvas = document.createElement("canvas");
canvas.setAttribute("aria-hidden", "true");
board.prepend(canvas);
const c = canvas.getContext("2d");
board.classList.toggle("is-live", Boolean(c)); // else the page's own strings stay

/** Where the page has put each string and note. */
function place() {
  fitCanvas(canvas);
  const box = board.getBoundingClientRect();
  const across = (r) => (flat.matches ? r.top + r.height / 2 - box.top : r.left + r.width / 2 - box.left);
  const along = (r) => (flat.matches ? (r.left + r.width / 2 - box.left) / box.width : (r.top + r.height / 2 - box.top) / box.height);
  for (const s of strings) s.place = across(s.label.getBoundingClientRect());
  for (const n of notes) n.at = along((n.el.matches(".bar") && flat.matches ? n.el : n.el.querySelector(".note")).getBoundingClientRect());
}

function draw(now) {
  if (!c) return;
  const [W, H] = [canvas.clientWidth, canvas.clientHeight];
  const long = flat.matches ? W : H;
  const point = (at, across) => (flat.matches ? [at, across] : [across, at]);
  c.clearRect(0, 0, W, H);
  c.strokeStyle = "#a3a6ad";
  strings.forEach((s, i) => {
    const age = (now - s.rung) / 1000;
    const swing = age < 2 ? s.force * 16 * Math.exp(-4 * age) * Math.sin(age * 85) : 0;
    c.lineWidth = s.gauge;
    c.beginPath();
    c.moveTo(...point(0, s.place));
    c.quadraticCurveTo(...point(long / 2, s.place + swing), ...point(long, s.place));
    c.stroke();
    if (s.head === null || s.head > 1.25) return;
    kanaTrail(c, { head: s.head * long, length: long, now, seed: i, ...(flat.matches && { size: 17, step: 9.5, trail: 24 }), point: (at) => point(at, s.place) });
  });
}

function ring(string, force) {
  if (calm || isPaused()) return;
  string.rung = performance.now();
  string.force = force;
}

function settle() {
  place();
  draw(performance.now());
}
new ResizeObserver(settle).observe(board);
settle();

// One slow strum down the years, then quiet. The strings take turns.
const strum = strings.map((s, i) =>
  falling({
    marks: notes.filter((n) => n.string === s),
    seconds: 7,
    rest: 7,
    delay: 0.6 + i * 3.5,
    move: (at) => (s.head = at),
    pass({ el }) {
      el.classList.add("is-lit");
      setTimeout(() => el.classList.remove("is-lit"), 1100); // as long as it fades in fretboard.css
      ring(s, 0.3);
    },
  }),
);
if (!calm) {
  let pause = null;
  void glyphsReady().then(() => {
    const frame = (now) => {
      strum.forEach((step) => step(now));
      draw(now);
    };
    pause = whileVisible(board, frame, isPaused());
  });
  soundButton.after(
    pauseButton((on) => {
      pause?.(on);
      // Straight strings, and no light left halfway.
      for (const s of strings) [s.head, s.rung] = [null, -Infinity];
      draw(performance.now());
    }),
  );
}

// Picking a note.

let held = null;
let sound = false;

function tell() {
  soundButton.textContent = !sound ? "Sound is off" : held ? `Sound is on (${held.dataset.note})` : "Sound is on: pick a note";
}
soundButton.hidden = false;
soundButton.addEventListener("click", () => {
  sound = !sound;
  soundButton.setAttribute("aria-pressed", String(sound));
  tell();
  if (sound) setTimeout(startAudio, 50); // once the button has changed
});

const detailOf = (entry) => says.querySelector(`[data-for="${entry.dataset.id}"]`);

const close = document.createElement("button");
close.type = "button";
close.className = "close";
close.textContent = "Close";
close.addEventListener("click", () => shut({ andReturn: true }));

function shut({ andReturn = false } = {}) {
  if (!held) return;
  const entry = held;
  held = null;
  entry.removeAttribute("aria-current");
  detailOf(entry).hidden = true;
  hello.hidden = false;
  tell();
  if (andReturn) entry.focus();
}

function open(entry) {
  shut();
  held = entry;
  entry.setAttribute("aria-current", "true");
  const detail = detailOf(entry);
  detail.hidden = false;
  detail.querySelector(".where").append("\u2002", close);
  detail.querySelector(".thumb")?.classList.add("is-drawn");
  hello.hidden = true;
  tell();
  says.scrollTop = 0;
  says.focus({ preventScroll: true });
  ring(strings[entry.dataset.string], 1);
  if (sound) pluck(Number(entry.dataset.midi));
  // Upright, the words cover the foot of the screen: keep the note in view.
  const top = entry.getBoundingClientRect().top;
  if (!flat.matches && top > innerHeight * 0.4) scrollBy({ top: top - innerHeight * 0.2, behavior: calm ? "auto" : "smooth" });
}

/** The entry under a plain click. With a key held, the link opens as on any page. */
const entryAt = (ev) => (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey ? null : ev.target.closest(".entry"));
const pick = (entry) => (entry === held ? shut() : open(entry));

// Like a string, a note answers the press. A finger's may be the start of a
// scroll, so that one waits for the click, as the keyboard does.
let pressed = null;
board.addEventListener("pointerdown", (ev) => {
  pressed = ev.pointerType === "mouse" && ev.button === 0 ? entryAt(ev) : null;
  if (!pressed) return;
  pick(pressed);
  if (held) setTimeout(() => says.focus({ preventScroll: true })); // the browser focuses the link first
});
board.addEventListener("click", (ev) => {
  const entry = entryAt(ev);
  if (!entry) return;
  ev.preventDefault();
  if (ev.detail === 0 || entry !== pressed) pick(entry); // 0: no pointer was involved
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") shut({ andReturn: true });
});
