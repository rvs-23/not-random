/**
 * @file matrix/js/commands/hobbies.js
 * Lists the hobbies, with one level of detail under each.
 */

import { escapeHtml } from "../utils.js";

const listItem = ({ name, children }) => {
  const details = children?.map((child) => `<li>${escapeHtml(child.name)}</li>`).join("");
  return `<li>${escapeHtml(name)}</li>${details ? `<ul>${details}</ul>` : ""}`;
};

export default function hobbiesCommand(args, context) {
  const { appendToTerminal, config } = context;
  const { hobbies } = config;
  let htmlOutput = `<div class="output-section-title"><i class="fas fa-puzzle-piece"></i> ${escapeHtml(hobbies.name)}</div>`;
  for (const area of hobbies.children) {
    htmlOutput += `<div class="output-skills-category">${escapeHtml(area.name)}</div>`;
    htmlOutput += `<ul class="output-skills-list">${(area.children ?? []).map(listItem).join("")}</ul>`;
  }
  appendToTerminal(htmlOutput, "output-skills-wrapper");
}
