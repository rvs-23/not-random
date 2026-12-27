/**
 * @file matrix/js/commands/decode.js
 * Hidden: decodes what was typed, or a random quote.
 */

import { decodeReveal } from "../effects/decode.js";

export default async function decodeCommand(args, context) {
  const { appendToTerminal, config } = context;

  let text;
  if (args.length > 0) {
    text = args.join(" ");
  } else {
    const quotes = config.matrixQuotes;
    let quote = quotes[Math.floor(Math.random() * quotes.length)];
    // Not escaped: decodeReveal writes plain text.
    quote = quote.replace("{{userName}}", config.user.name || "User");
    text = quote;
  }

  const el = appendToTerminal("");
  await decodeReveal(el, text, { duration: 1200 });
}
