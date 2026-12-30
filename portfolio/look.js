/**
 * @file portfolio/look.js
 * The colours of the pages, each named after its job. They come from the design
 * system in vendor/, so a stylesheet or a script only ever names the job.
 */

import { main } from "rv-design-tokens";

const JOBS = /** @type {const} */ (["page", "sheet", "panel", "hover", "line", "field", "quiet", "ink", "link", "underline", "focus"]);

/** Goes into the head of every page, so scripts can read the colours too. */
export const COLOURS = `:root { ${JOBS.map((job) => `--${job}: ${main.light[job]}`).join("; ")} }`;
