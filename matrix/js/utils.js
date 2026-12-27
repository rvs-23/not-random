// @ts-check
/**
 * @file matrix/js/utils.js
 * Small helpers for more than one part of the terminal.
 */

/** How many letters two words share, in the same order. Ignores case. @param {string} s1 @param {string} s2 */
export function getLongestCommonSubsequence(s1, s2) {
  s1 = s1.toLowerCase();
  s2 = s2.toLowerCase();
  const m = s1.length;
  const n = s2.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        s1[i - 1] === s2[j - 1]
          ? dp[i - 1][j - 1] + 1
          : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

/** How many letters to add, drop or replace to turn one word into the other. Ignores case. @param {string} s1 @param {string} s2 */
export function getLevenshteinDistance(s1, s2) {
  s1 = s1.toLowerCase();
  s2 = s2.toLowerCase();
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else {
        if (j > 0) {
          let newValue = costs[j - 1];
          if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          }
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
    }
    if (i > 0) {
      costs[s2.length] = lastValue;
    }
  }
  return costs[s2.length];
}

/**
 * Adds a node and everything under it to `outputLines`, a line of HTML each.
 * @param {{ name?: string, children?: Array<object> }} node
 * @param {string} prefix - What stands before the branch on every line.
 * @param {boolean} isLast - Among its neighbours.
 * @param {string[]} outputLines
 */
export function renderTree(node, prefix, isLast, outputLines) {
  const connector = isLast ? "└── " : "├── ";
  const name = node.name ? escapeHtml(node.name) : "Unnamed";
  outputLines.push(`${prefix}${connector}${name}`);
  if (node.children && node.children.length > 0) {
    const newPrefix = prefix + (isLast ? "    " : "│   ");
    node.children.forEach((child, index) => {
      renderTree(child, newPrefix, index === node.children.length - 1, outputLines);
    });
  }
}

/** A phone or tablet, where a finger is the only pointer. */
export const isTouch = () =>
  Boolean(globalThis.matchMedia?.("(hover: none) and (pointer: coarse)").matches);

/**
 * Looks up a word that someone typed. A plain `obj[key]` would also find "constructor".
 * @param {object | null | undefined} obj
 * @param {string | null | undefined} key
 * @returns {any} Undefined if it isn't there.
 */
export function own(obj, key) {
  return obj != null && key != null && Object.prototype.hasOwnProperty.call(obj, key)
    ? obj[key]
    : undefined;
}

/** Text, safe to put into HTML, inside a quoted attribute too. @param {string} str */
export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

