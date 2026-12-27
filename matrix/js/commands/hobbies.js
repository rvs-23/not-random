/**
 * @file matrix/js/commands/hobbies.js
 * Lists the hobbies, with one level of detail under each.
 */

import { escapeHtml } from "../utils.js";

export default function hobbiesCommand(args, context) {
  const { appendToTerminal, hobbiesData } = context;

  if (
    !hobbiesData ||
    !hobbiesData.children ||
    hobbiesData.children.length === 0
  ) {
    appendToTerminal(
      "<div class='output-error'>Hobbies data not loaded or is empty. Please check 'public/config/content/hobbies.json'.</div>",
      "output-error-wrapper",
    );
    return;
  }

  let htmlOutput = `<div class="output-section-title"><i class="fas fa-puzzle-piece"></i> ${hobbiesData.name || "HOBBIES & INTERESTS"}</div>`;

  hobbiesData.children.forEach((category) => {
    const categoryName = category.name
      ? escapeHtml(category.name)
      : "Unnamed Category";
    htmlOutput += `<div class="output-skills-category">${categoryName}</div>`;
    htmlOutput += `<ul class="output-skills-list">`;

    if (category.children && category.children.length > 0) {
      category.children.forEach((subCategory) => {
        const subCategoryName = subCategory.name
          ? escapeHtml(subCategory.name)
          : "Unnamed Hobby";
        htmlOutput += `<li>${subCategoryName}</li>`;
        if (subCategory.children && subCategory.children.length > 0) {
          htmlOutput += `<ul>`;
          subCategory.children.forEach((item) => {
            const itemName = item.name ? escapeHtml(item.name) : "Detail";
            htmlOutput += `<li>${itemName}</li>`;
          });
          htmlOutput += `</ul>`;
        }
      });
    } else {
      const aliasToSuggest =
        category.aliases && category.aliases.length > 0
          ? category.aliases[0]
          : categoryName
              .toLowerCase()
              .split(" ")[0]
              .replace(/&lt;|&gt;/g, "");
      htmlOutput += `<li>Details for ${categoryName} (Future: use 'hobbytree ${aliasToSuggest}' for more)</li>`;
    }
    htmlOutput += `</ul>`;
  });
  appendToTerminal(htmlOutput, "output-skills-wrapper");
}
