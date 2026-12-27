/**
 * @file matrix/js/commands/ee.js
 * Hidden: lists every hidden command, and which ones the visitor has found.
 */

import { EGGS, getUnlockedEggs } from "../eggs.js";

export default function eeCommand(_args, context) {
  const { appendToTerminal } = context;
  const unlocked = getUnlockedEggs();
  const count = unlocked.length;
  const total = EGGS.length;

  let output =
    `<div class="output-section-title section-title-plain"><i class="fas fa-egg icon-inline"></i> EASTER EGGS</div>` +
    `<div class="output-text-small">Discovered: <span class="output-success">${count}</span> / ${total}</div>` +
    `<div class="output-section">`;

  for (const { id, label = id, desc } of EGGS) {
    const found = unlocked.includes(id);
    const marker = found
      ? `<span class="output-success">[✓]</span>`
      : `<span class="output-text-small">[ ]</span>`;
    const name = found
      ? `<span class="output-success">${label}</span>`
      : `<span class="output-text-small">${label}</span>`;
    output += `<div>${marker} ${name}: ${desc}</div>`;
  }

  output += `</div>`;
  appendToTerminal(output);
}
