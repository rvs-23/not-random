/**
 * @file matrix/js/commands/contact.js
 * Lists the ways to get in touch: the links on the home page, without the CV.
 */
import { escapeHtml } from "../utils.js";

/** An address as people say it: the email address, or the name at the end of a profile's link. */
const shortForm = (href) => href.replace(/^mailto:/, "").replace(/\/$/, "").split("/").pop();

/** The ways to get in touch, as lines of HTML. */
export const contactLines = ({ config }) =>
  config.user.links
    .filter(({ icon }) => icon !== "cv")
    .map(({ label, href }) => `<div class="output-line"><span class="output-line-label">${label}:</span> <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortForm(href))}</a></div>`)
    .join("");

export default function contactCommand(args, context) {
  context.appendToTerminal(
    `<div class="output-section"><div class="output-section-title"><i class="fas fa-address-book"></i> ${context.config.contact.title}</div>${contactLines(context)}</div>`,
  );
}
