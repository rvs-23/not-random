/**
 * @file portfolio/escape.js
 * How text from content/ gets into HTML.
 */

/** Text, safe to put into HTML, inside a quoted attribute too. */
export const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
