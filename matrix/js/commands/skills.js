/**
 * @file matrix/js/commands/skills.js
 * Lists the areas of skill, with the first three of each. `skilltree` has the rest.
 */

import { escapeHtml } from "../utils.js";

export default function skillsCommand(args, context) {
  const { appendToTerminal, config } = context;
  const { skills } = config;
  let htmlOutput = `<div class="output-section-title"><i class="fas fa-cogs"></i> ${escapeHtml(skills.name)}</div>`;

  skills.children.forEach((category) => {
    const categoryName = escapeHtml(category.name);
    htmlOutput += `<div class="output-skills-category">${categoryName}</div>`;
    htmlOutput += `<ul class="output-skills-list">`;

    if (category.children && category.children.length > 0) {
      category.children.slice(0, 3).forEach((subCategory) => {
        htmlOutput += `<li>${escapeHtml(subCategory.name)}</li>`;
      });
      if (category.children.length > 3) {
        const aliasToSuggest =
          category.aliases && category.aliases.length > 0
            ? category.aliases[0]
            : categoryName
                .toLowerCase()
                .split(" ")[0]
                .replace(/&lt;|&gt;/g, "");
        htmlOutput += `<li>... and more (use 'skilltree ${aliasToSuggest}')</li>`;
      }
    } else {
      htmlOutput += `<li>(Details for ${categoryName} via 'skilltree')</li>`;
    }
    htmlOutput += `</ul>`;
  });

  htmlOutput += `<br/><div>Type 'skilltree' for a detailed breakdown or 'skilltree [path]' to explore specific areas (e.g., 'skilltree ai').</div>`;
  appendToTerminal(htmlOutput, "output-skills-wrapper");
}
