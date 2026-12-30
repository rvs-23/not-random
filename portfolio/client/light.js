/**
 * @file portfolio/client/light.js
 * The idea the pages share, from the terminal's rain: the letters never move,
 * only the light does.
 */

/** The visitor asked for less motion. Read once: a change counts from the next page. */
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Half-width katakana, from M PLUS 1p; digits come from M PLUS 1 Code. */
export const KANA = [..."ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ"];
export const GLYPH_FONT = '"M PLUS 1 Code", "M PLUS 1p", monospace';

/** Colours by their job. Every page has them in its head (look.js). */
export const [PAGE, INK, FIELD] = ["page", "ink", "field"].map((job) => getComputedStyle(document.documentElement).getPropertyValue(`--${job}`).trim());

/** Resolves once the characters can be drawn, or can't be loaded at all. */
export const glyphsReady = () =>
  Promise.allSettled(["400", "700"].map((weight) => document.fonts.load(`${weight} 16px ${GLYPH_FONT}`, "ｱ0")));

/**
 * Calls `frame(now)` on every animation frame while `el` is on screen. Returns a
 * function that pauses it (true), or lets it run again (false).
 */
export function whileVisible(el, frame, paused = false) {
  let id = 0;
  let seen = false;
  const loop = (now) => {
    id = requestAnimationFrame(loop);
    frame(now);
  };
  const update = () => {
    cancelAnimationFrame(id);
    if (seen && !paused) id = requestAnimationFrame(loop);
  };
  new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(el);
  return (on) => {
    paused = on;
    update();
  };
}

/**
 * A light that falls along a track, 0 to 1, again and again. Returns the function to call each frame.
 * `move(at)` gets its place, `pass(mark)` each mark it crosses. After a pause it goes on from where it was.
 */
export function falling({ marks, seconds, rest, delay = 0, move, pass }) {
  let start = null;
  let last = null;
  let before = -1;
  return (now) => {
    start ??= now + delay * 1000;
    if (now - last > 500 && last !== null) start += now - last;
    last = now;
    if (now < start) return;
    const at = (((now - start) / 1000) % (seconds + rest)) / seconds;
    move(at, now);
    if (at < before) before = -1;
    for (const m of marks) if (m.at > before && m.at <= at) pass(m);
    before = at;
  };
}

/**
 * Katakana along a line, `step` px apart, with a trail behind the head. `point`
 * turns a distance along the line into a place on the canvas.
 */
export function kanaTrail(c, { head, length, now, seed = 0, size = 14, step = 13, trail = 13, point }) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `700 ${size}px ${GLYPH_FONT}`;
  const first = Math.floor(head / step);
  for (let i = trail; i >= 0; i--) {
    const cell = first - i;
    const at = (cell + 0.5) * step;
    if (cell < 0 || at > length) continue;
    const [x, y] = point(at);
    const left = 1 - i / (trail + 1);
    // The head keeps changing; behind it, each cell keeps the character it got.
    const pick = i ? Math.imul(cell * 97 + seed * 1013 + 1, 2654435761) >>> 8 : Math.floor(now / 140) * 13 + seed;
    c.globalAlpha = Math.min(1, 2.5 * left);
    c.fillStyle = PAGE; // the line gives way to the character
    c.fillRect(x - step / 2, y - size / 2, step, size);
    c.globalAlpha = 0.8 * left;
    c.fillStyle = INK;
    c.fillText(KANA[pick % KANA.length], x, y);
  }
  c.restore();
}

/** Sizes a canvas to its box at the screen's resolution. True if it changed. */
export function fitCanvas(canvas) {
  const d = devicePixelRatio || 1;
  const [w, h] = [Math.round(canvas.clientWidth * d), Math.round(canvas.clientHeight * d)];
  if (canvas.width === w && canvas.height === h) return false;
  [canvas.width, canvas.height] = [w, h];
  canvas.getContext("2d")?.setTransform(d, 0, 0, d, 0, 0);
  return true;
}
