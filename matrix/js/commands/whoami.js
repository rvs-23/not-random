/**
 * @file matrix/js/commands/whoami.js
 * Prints the profile, section by section as config/index.js lays it out.
 */

import { escapeHtml } from "../utils.js";
import { contactLines } from "./contact.js";

export default function whoamiCommand(args, context) {
  const { appendToTerminal, userConfig, config } = context;
  const whoamiConfig = config.whoami;

  let htmlOutput = "";

  whoamiConfig.sections.forEach((section) => {
    htmlOutput += `<div class="output-section mt-section">`;
    htmlOutput += `<div class="output-section-title"><i class="fas ${section.icon}"></i> ${section.title}</div>`;

    if (section.isBlock) {
      const blockContent = userConfig[section.userKey];
      if (blockContent) {
        htmlOutput += `<div class="output-line">${escapeHtml(blockContent).replace(/\n/g, "<br/>")}</div>`;
      }
    } else if (section.useContact) {
      htmlOutput += contactLines(context);
    } else {
      section.fields.forEach((field) => {
        const value = userConfig[field.userKey] || field.fallback;
        htmlOutput += `<div class="output-line"><span class="output-line-label">${field.label}:</span> ${escapeHtml(value)}</div>`;
      });
    }
    htmlOutput += `</div>`;
  });

  appendToTerminal(htmlOutput, "output-whoami-wrapper");
}
