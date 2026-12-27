/**
 * @file portfolio/client/scroll.js
 * Drawings and code that are wider than the page, and scroll sideways.
 */

const ATTRIBUTES = ["tabindex", "role", "aria-label"];

/**
 * Lets a box that scrolls take the focus, or Safari's keyboard can't scroll it.
 * The others don't, or they would be empty stops on the way through a page.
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
