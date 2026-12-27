/**
 * @file matrix/js/commands/clear.js
 * Empties the output, but for the welcome message.
 */

export default function clearCommand(args, context) {
  const { terminalController } = context;
  terminalController.clearTerminalOutput();
}
