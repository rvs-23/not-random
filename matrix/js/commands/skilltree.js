/**
 * @file matrix/js/commands/skilltree.js
 * Draws the tree of skills, or the branch at a path like `ai > genai`.
 */

import { escapeHtml } from "../utils.js";

export default function skillTreeCommand(args, context) {
  const { appendToTerminal, config, renderTree } = context;
  const { skills } = config;

  const pathArg = args.join(" ").trim();
  let targetNode = skills;
  let displayPath = skills.name;

  if (pathArg) {
    const pathParts = pathArg
      .toLowerCase()
      .split(">")
      .map((p) => p.trim())
      .filter((p) => p);
    let currentNode = skills;
    let currentPathForDisplayArray = [];
    let pathFound = true;

    for (const part of pathParts) {
      let foundNodeInChildren = null;
      if (currentNode.children) {
        foundNodeInChildren = currentNode.children.find((child) => {
          return [child.name, ...(child.aliases ?? [])].some((name) => name.toLowerCase() === part);
        });
      }
      if (foundNodeInChildren) {
        currentNode = foundNodeInChildren;
        currentPathForDisplayArray.push(currentNode.name);
      } else {
        const errorPathTrail =
          currentPathForDisplayArray.length > 0
            ? currentPathForDisplayArray.join(" > ") + " > "
            : "";
        appendToTerminal(
          `<div class='output-error'>Path segment not found: "${escapeHtml(part)}" in "${escapeHtml(errorPathTrail)}${escapeHtml(part)}"</div>`,
          "output-error-wrapper",
        );
        appendToTerminal(
          `<div>Hint: Check available aliases or names. Current skill root: '${escapeHtml(skills.name)}'.</div>`,
          "output-text-wrapper",
        );
        pathFound = false;
        break;
      }
    }
    if (pathFound) {
      targetNode = currentNode;
      displayPath = [skills.name, ...currentPathForDisplayArray].join(" > ");
    } else {
      return;
    }
  }

  const titleHtml = `<div class="output-section-title section-title-plain"><i class="fas fa-sitemap"></i> Skill Pathway: ${escapeHtml(displayPath)}</div>`;
  const rows = [];
  if (targetNode.children?.length) {
    targetNode.children.forEach((child, i, all) => renderTree(child, "  ", i === all.length - 1, rows));
  } else {
    rows.push("    └── (End of this skill branch or no further sub-skills listed.)");
  }

  appendToTerminal(titleHtml + rows.join("<br/>"), "output-skilltree-wrapper");

  if (!pathArg) {
    appendToTerminal(
      "<div>Hint: Navigate deeper using names or aliases (e.g., `skilltree se`, `skilltree ai > genai`).</div>",
      "output-text-wrapper",
    );
  }
}
