// @ts-check
/**
 * @file matrix/js/rain/palette.js
 * From a theme's few colours to the colour of a glyph at any brightness.
 */

/** How many steps of brightness have a colour of their own. */
const LUT_SIZE = 64;
const LUT_LAST = LUT_SIZE - 1;

/** Reads `#rgb`, `#rrggbb` and `rgb(1, 2, 3)`, with or without an alpha. Anything else gives `fallback`. */
export function parseColorRGB(str, fallback) {
  if (typeof str === "string") {
    const s = str.trim();
    if (s[0] === "#") {
      const hex = s.slice(1);
      if (hex.length === 3) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
      } else if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
      }
    } else {
      const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
      if (m) return { r: +m[1], g: +m[2], b: +m[3] };
    }
  }
  return fallback;
}

/** Channels are 0 to 255, and are rounded and clamped. */
export function rgbToHex(r, g, b) {
  const h = (n) => {
    const v = n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
    return v < 16 ? "0" + v.toString(16) : v.toString(16);
  };
  return "#" + h(r) + h(g) + h(b);
}

/**
 * One "#rrggbb" per step of brightness, blended between the stops.
 * @param {{at:number, c:{r:number,g:number,b:number}}[]} stops ascending by `at`
 * @returns {string[]}
 */
function buildLUT(stops) {
  const lut = new Array(LUT_SIZE);
  const last = stops.length - 1;
  for (let i = 0; i < LUT_SIZE; i++) {
    const pos = i / LUT_LAST;
    let s = 0;
    while (s < last && pos > stops[s + 1].at) s++;
    const a = stops[s];
    const bStop = stops[s + 1] ?? a;
    const span = bStop.at - a.at;
    const t = span > 0 ? (pos - a.at) / span : 0;
    const tc = t < 0 ? 0 : t > 1 ? 1 : t;
    lut[i] = rgbToHex(
      a.c.r + (bStop.c.r - a.c.r) * tc,
      a.c.g + (bStop.c.g - a.c.g) * tc,
      a.c.b + (bStop.c.b - a.c.b) * tc,
    );
  }
  return lut;
}

/** A theme's colours by brightness: the background, the trail, the glow, and white from 0.85 up. */
export function rainPalette(themeColors) {
  return buildLUT([
    { at: 0.0, c: parseColorRGB(themeColors.background, { r: 0, g: 0, b: 0 }) },
    { at: 0.08, c: parseColorRGB(themeColors.primary, { r: 0, g: 255, b: 0 }) },
    { at: 0.5, c: parseColorRGB(themeColors.glow, { r: 159, g: 255, b: 159 }) },
    { at: 0.85, c: { r: 255, g: 255, b: 255 } },
  ]);
}
