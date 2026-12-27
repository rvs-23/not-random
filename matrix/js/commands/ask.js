/**
 * @file matrix/js/commands/ask.js
 * Finds the command, skill or hobby a question is about, by its words alone.
 * Anything typed that isn't a command also lands here.
 */

import { closestName } from "../closest.js";
import { choices, problem, runLink } from "../print.js";
import { own } from "../utils.js";
import { ALIASES, HIDDEN_COMMANDS } from "./0_index.js";

const MAX_FOUND = 8;

/** Words that say nothing about what a question is about. */
const FILLER = new Set(
  ("a about an and any are at can could did do does for from have how i in is it know like me my of on " +
    "or please show tell that the there this to us use used was what when where which who why " +
    "will with would you your").split(" "),
);

/** Without short endings, so "what's docker" is asked as "what docker", and "don't" as "do". */
const wordsOf = (/** @type {string} */ text) =>
  text.toLowerCase().replace(/n?['’](?:s|t|re|m|ll|d|ve)\b/g, "").split(/[^a-z0-9]+/).filter(Boolean);

/**
 * The route with the most keywords in the question. Only whole words count, or
 * their plural, so that "fun" doesn't find "function".
 * @param {string} question
 * @param {Array<{ keywords: string[], command: string }>} routes
 * @returns {{ keywords: string[], command: string } | null}
 */
export function matchAskRoute(question, routes) {
  const words = new Set(wordsOf(question));
  const hit = (kw) =>
    words.has(kw) || words.has(`${kw}s`) || words.has(`${kw}es`);
  let best = null;
  let bestScore = 0;
  for (const route of routes) {
    const score = route.keywords.filter(hit).length;
    if (score > bestScore) {
      bestScore = score;
      best = route;
    }
  }
  return best;
}

/**
 * Skills and hobbies whose name holds every meaningful word of the question.
 * @param {string} question
 * @param {{ skillsData?: any, hobbiesData?: any }} data
 */
export function findInTrees(question, { skillsData, hobbiesData }) {
  const words = wordsOf(question).filter((word) => !FILLER.has(word));
  if (!words.length) return [];
  const found = [];

  const walk = (node, kind, path) => {
    for (const child of node?.children ?? []) {
      const known = [...wordsOf(child.name), ...(child.aliases ?? [])];
      const matches = words.every((word) =>
        known.some((k) => k === word || (word.length > 3 && k.startsWith(word))),
      );
      const here = [...path, child.aliases?.[0] ?? child.name.toLowerCase()];
      if (matches) {
        // A skill with nothing under it is shown among its neighbours.
        const branch = child.children?.length ? here : path;
        found.push({
          command: kind === "skill" ? `skilltree ${branch.join(" > ")}`.trim() : "hobbies",
          label: child.name,
          note: path.length ? `${kind}, in ${node.name}` : kind,
        });
      }
      walk(child, kind, here);
    }
  };
  walk(skillsData, "skill", []);
  walk(hobbiesData, "hobby", []);
  return found.slice(0, MAX_FOUND);
}

/** `thme amber` was meant to be `theme amber`; "then why" wasn't. */
function correctTypo([first, ...rest], commandNames) {
  const typed = first.toLowerCase();
  if (rest.length && (typed.length < 4 || FILLER.has(typed))) return null;
  const names = commandNames.filter((name) => !HIDDEN_COMMANDS.has(name) && !own(ALIASES, name));
  const close = closestName(typed, names);
  return close && [close, ...rest].join(" ");
}

export default function askCommand(args, context) {
  const { appendToTerminal, config, terminalController, commandNames = [] } = context;
  const question = args.join(" ").trim();

  if (!question) {
    const examples = config.ask.examples.map((q) => ({ command: `ask ${q}`, label: q }));
    appendToTerminal(`<div>Ask in plain words, like:</div>${choices(examples)}`);
    return;
  }

  const route = matchAskRoute(question, config.ask.routes);
  // "work experience" is a question for `about`, not a search for "Workshop".
  if (!route || ["skills", "hobbies"].includes(route.command)) {
    const found = findInTrees(question, context);
    if (found.length) return appendToTerminal(choices(found));
  }
  // Up then brings back the question, not where it led.
  const answer = (command) => terminalController.runCommand(command, { remember: false });
  if (route) return answer(route.command);

  // "What do you do": nothing in it but the one it is asked of.
  const words = wordsOf(question);
  if (words.includes("you") && words.every((word) => FILLER.has(word))) return answer("whoami");

  const corrected = correctTypo(args, commandNames);
  // As in `help`: one tap must not wipe someone's settings.
  const safe = corrected?.startsWith("reset") ? "help reset" : corrected;
  appendToTerminal(
    problem(
      `I don't know '${question}'.`,
      corrected ? `Did you mean ${runLink(safe, corrected)}?` : `Try ${runLink("help")} or ${runLink("whoami")}.`,
    ),
  );
}
