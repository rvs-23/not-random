/**
 * @file portfolio/client/scroll.js
 * Drawings and code that are wider than the page, and scroll sideways.
 */

const ATTRIBUTES = ["tabindex", "role", "aria-label"];

/**
 * Safari won't take the keyboard into a box that scrolls sideways unless the
 * box can take focus. Only one that does scroll gets it, so there is no empty
 * stop on the way through a page.
 */
export function markScroller(el) {
  if (el.scrollWidth <= el.clientWidth) return ATTRIBUTES.forEach((a) => el.removeAttribute(a));
  const caption = el.closest("figure")?.querySelector("figcaption")?.textContent.trim();
  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", caption || "Code sample");
}

/** How much is hidden on each side. paper.css fades that side out. */
export function markEdges(el) {
  el.style.setProperty("--before", `${el.scrollLeft}px`);
  el.style.setProperty("--after", `${el.scrollWidth - el.clientWidth - el.scrollLeft}px`);
}
