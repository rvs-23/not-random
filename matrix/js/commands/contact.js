/**
 * @file matrix/js/commands/contact.js
 * Lists the ways to get in touch, and holds the addresses for whatever else shows them.
 */
import { escapeHtml } from "../utils.js";

/** The channels someone has filled in, each with its address and the text to show. */
export const contactLinks = (user, { channels }) =>
  channels
    .filter(({ userKey }) => user[userKey])
    .map(({ label, userKey, urlPrefix, isHandle }) => ({
      key: userKey,
      label,
      href: urlPrefix + encodeURI(user[userKey]),
      text: isHandle ? `@${user[userKey]}` : user[userKey],
    }));

/** The channels as lines of HTML. */
export const contactLines = ({ userConfig, config }) =>
  contactLinks(userConfig, config.contact)
    .map(({ label, href, text }) => `<div class="output-line"><span class="output-line-label">${label}:</span> <a href="${href}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a></div>`)
    .join("");

export default function contactCommand(args, context) {
  context.appendToTerminal(
    `<div class="output-section"><div class="output-section-title"><i class="fas fa-address-book"></i> ${context.config.contact.title}</div>${contactLines(context)}</div>`,
  );
}
