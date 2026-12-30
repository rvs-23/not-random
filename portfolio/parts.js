/**
 * @file portfolio/parts.js
 * Small pieces of HTML that more than one page uses. What comes from content/ is
 * escaped here, or goes through renderMarkdown, which refuses raw HTML.
 */

import { renderMarkdown, loadFigureSvg } from "./markdown.js";
import { esc } from "./escape.js";
import { dataFigureSvg } from "./figures.js";
import { iconSvg, SKILL_ICONS } from "./icons.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-07-05" as "5 Jul 2026", the same in every locale. */
export function formatDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const formatMonth = (d) => (d.length > 4 ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : d);

/** "Aug 2025 – now", "2024 – 2025", "May 2021": an entry's span. */
export function when(e) {
  if (!e.end) return formatMonth(e.start);
  return `${formatMonth(e.start)} – ${e.end === "present" ? "now" : formatMonth(e.end)}`;
}

/** The same span in years, for scanning: "2025 – now", "2021". */
export function years(e) {
  const from = e.start.slice(0, 4);
  const to = e.end === "present" ? "now" : (e.end ?? e.start).slice(0, 4);
  return from === to ? from : `${from} – ${to}`;
}

/** A date inside a sentence, set the way the pages set dates. */
export const dated = (text) => `<span class="date">${text}</span>`;

/** "in review" for a draft. Empty in production, where nothing is one. */
export function draftTag(item, ctx) {
  return item.draft && ctx.mode !== "production" ? `&ensp;<span class="draft-tag">in review</span>` : "";
}

/** Markdown inside a page. `where` names it in an error. */
export function md(src, ctx, where) {
  return renderMarkdown(src, { file: where, figuresDir: ctx.figuresDir }).html;
}

const relAttr = (href) => (/^https?:/.test(href) ? ` rel="noopener"` : "");

/** Links in a row, each with its icon if it has one. */
export function linksHtml(links, ctx) {
  if (!links?.length) return "";
  const items = links.map(
    (l) => `<a href="${esc(l.href)}"${relAttr(l.href)}>${l.icon ? iconSvg(ctx.iconsDir, l.icon) : ""}${esc(l.label)}</a>`,
  );
  return `<p class="links">${items.join("")}</p>`;
}

/** What stands beside an entry: its logo, or else its icon. Vite finds the logo by the full path. */
export function markHtml(e, ctx) {
  if (e.logo) return `<img class="logo" src="/content/logos/${esc(e.logo)}" alt="" width="28" height="28" decoding="async" />`;
  return e.icon ? iconSvg(ctx.iconsDir, e.icon) : "";
}

/** The skills an entry used, each with its icon if it has one. */
export function toolsHtml(e, ctx) {
  if (!e.skills?.length) return "";
  const items = e.skills.map((s) => `<li>${SKILL_ICONS[s] ? iconSvg(ctx.iconsDir, SKILL_ICONS[s]) : ""}${esc(s)}</li>`);
  return `<ul class="tools">${items.join("")}</ul>`;
}

/** The ways into an entry: its walkthrough, note or article, and its code. */
export function goHtml(e) {
  const links = [];
  if (e.walkthrough) {
    const away = e.walkthrough.startsWith("https://");
    const label = /medium\.com|faun\.pub/.test(e.walkthrough) ? "Read on Medium" : e.kind === "writing" ? "Read" : "Walkthrough";
    links.push([e.walkthrough, `${label} ${away ? "↗" : "→"}`]);
  }
  if (e.repo) links.push([e.repo, "Code ↗"]);
  return links.length ? `<p class="go">${links.map(([href, label]) => `<a href="${esc(href)}"${relAttr(href)}>${label}</a>`).join("")}</p>` : "";
}

/** "Swiss Re, 2023 – 2024", with its tag and whether it is in review. */
export function whereHtml(e, ctx) {
  return `<p class="where">${e.tag ? `<span class="tag">${esc(e.tag)}</span>&ensp;` : ""}${esc(e.label)}, ${dated(when(e))}${draftTag(e, ctx)}</p>`;
}

/** The text of a short note, which has no page of its own. */
export function bodyHtml(e, ctx) {
  return e.note?.inline ? `<div class="prose">${md(e.note.body, ctx, e.note.file)}</div>` : "";
}

/** An entry's drawing, small. Decorative: the walkthrough has it with a caption. */
export function thumbHtml(e, ctx) {
  if (!e.thumb) return "";
  const svg = typeof e.thumb === "string" ? loadFigureSvg(ctx.figuresDir, e.thumb, `${e.id}.md`) : dataFigureSvg(e.thumb);
  return `<div class="thumb" aria-hidden="true">${svg.replace("<svg", '<svg focusable="false"')}</div>`;
}
