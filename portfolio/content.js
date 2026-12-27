/**
 * @file portfolio/content.js
 * Loads and checks content/: me.md, a file for each entry and note, and the
 * terminal's lists. The mistakes are collected, so that one run lists them all.
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { parse } from "yaml";

const MONTH = /^\d{4}(-(0[1-9]|1[0-2]))?$/; // a bare year will do
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar day, not just the right shape ("2026-02-30" is not). */
const isDay = (d) => DAY.test(d ?? "") && new Date(`${d}T00:00:00Z`).toJSON()?.slice(0, 10) === d;
/** Ids the page itself uses; an entry may not take one. */
const RESERVED_IDS = ["main", "timeline", "colophon"];
/** Addresses that are taken at the site root, beside the pages. */
const RESERVED_SLUGS = ["matrix", "fretboard", "assets", "config", "content", "paper", "favicon", "recruiter"];
const ENTRY_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const NOTE_FILE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const FACTS = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

class ContentError extends Error {}

function check(errors, cond, msg) {
  if (!cond) errors.push(msg);
}

/** Throws what is wrong with one file, if anything is. */
function report(file, errors) {
  if (errors.length) throw new ContentError(`${file}:\n  - ${errors.join("\n  - ")}`);
}

/** An object from YAML, or throws. `above` is how many lines of the file come before it. */
function readYaml(file, yaml, above = 0) {
  let value;
  try {
    value = parse(yaml) ?? {};
  } catch (err) {
    const line = err.linePos?.[0].line;
    throw new ContentError(`${file}${line ? `:${line + above}` : ""}: ${err.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "")}`);
  }
  if (!isObject(value)) throw new ContentError(`${file}: its facts must be like "title: ...", not ${kindOf(value)}`);
  return value;
}

/**
 * The facts at the top of a file, in YAML between two `---` lines, and the text below.
 * Blank lines stand in for the facts, so a mistake in the text is reported on its real line.
 */
function readFacts(file, raw) {
  const top = FACTS.exec(raw);
  if (!top) throw new ContentError(`${file}: must start with its facts, between two --- lines`);
  return { facts: readYaml(file, top[1], 1), text: "\n".repeat(top[0].split("\n").length - 1) + raw.slice(top[0].length) };
}

const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const kindOf = (v) => (v === null ? "null" : Array.isArray(v) ? "a list" : typeof v === "object" ? "an object" : `a ${typeof v}`);

/** The keys that hold text, wherever text is all they may hold. */
const TEXT = {
  site: ["name", "motto", "dek", "description"],
  link: ["label", "href", "icon"],
  entry: ["kind", "start", "end", "label", "org", "title", "summary", "subtitle", "logo", "icon", "tag", "walkthrough", "repo"],
  step: ["label", "note"],
  note: ["title", "summary"],
  terminal: ["name", "title", "bio", "focus", "welcome"],
};

/**
 * Reports each key holding something other than text, and drops it: the checks
 * that follow can then expect text, and `need` says nothing twice.
 */
function checkText(errors, prefix, value, keys) {
  const wrong = keys.filter((k) => value[k] !== undefined && typeof value[k] !== "string");
  for (const k of wrong) errors.push(`${prefix}${k} must be text in quotes, not ${kindOf(value[k])}`);
  return {
    rest: Object.fromEntries(Object.entries(value).filter(([k]) => !wrong.includes(k))),
    need: (key, cond, msg) => wrong.includes(key) || check(errors, cond, msg),
  };
}

/** Every key the site knows. Any other is a typo: "draf" would ship a draft as finished. */
const KEYS = {
  site: ["name", "motto", "dek", "description", "links", "draft"],
  link: ["label", "href", "icon"],
  entry: ["kind", "start", "end", "label", "org", "title", "summary", "subtitle", "logo", "icon", "skills", "tag", "thumb", "walkthrough", "repo", "draft"],
  thumb: ["type", "steps", "loop"],
  step: ["label", "note"],
  note: ["title", "date", "summary", "draft", "inline", "source"],
  terminal: ["name", "title", "bio", "focus", "welcome", "loading", "phrases", "quotes"],
  branch: ["name", "aliases", "children"],
};
function checkKeys(errors, where, value, known) {
  const unknown = Object.keys(value).filter((k) => !known.includes(k));
  check(errors, !unknown.length, `${where}unknown ${unknown.join(", ")}`);
}

/** An icon is named by its file in content/icons, without the extension. */
function checkIcon(errors, where, icon, contentDir) {
  if (icon === undefined) return;
  check(
    errors,
    /^[a-z0-9-]+$/.test(icon) && existsSync(join(contentDir, "icons", `${icon}.svg`)),
    `${where}icon '${icon}' must be a file in content/icons`,
  );
}

function checkLinks(errors, links, contentDir) {
  if (links === undefined) return;
  if (!Array.isArray(links)) return errors.push(`links must be a list, not ${kindOf(links)}`);
  links.forEach((link, i) => {
    const at = `links[${i}]`;
    if (!isObject(link)) return errors.push(`${at} must be an object, not ${kindOf(link)}`);
    checkKeys(errors, `${at}: `, link, KEYS.link);
    const { rest: l, need } = checkText(errors, `${at}.`, link, TEXT.link);
    need("label", isStr(l.label), `${at}.label is required`);
    need("href", isStr(l.href) && /^(https?:\/\/|mailto:|\/(?!\/))/.test(l.href), `${at}.href must be http(s), mailto: or root-relative`);
    checkIcon(errors, `${at}.`, l.icon, contentDir);
  });
}

function checkThumb(errors, thumb, contentDir) {
  if (thumb === undefined) return;
  check(
    errors,
    (isStr(thumb) && /^[a-z0-9-]+\.svg$/.test(thumb) && existsSync(join(contentDir, "figures", thumb))) ||
      (thumb?.type === "pipeline" && Array.isArray(thumb.steps) && thumb.steps.length > 1),
    "thumb must be a file in content/figures or a pipeline",
  );
  if (!Array.isArray(thumb?.steps)) return;
  checkKeys(errors, "thumb: ", thumb, KEYS.thumb);
  thumb.steps.forEach((step, i) => {
    if (isStr(step)) return;
    const at = `thumb.steps[${i}]`;
    if (!isObject(step)) return errors.push(`${at} must be a string, or have a label`);
    checkKeys(errors, `${at}: `, step, KEYS.step);
    const { rest, need } = checkText(errors, `${at}.`, step, TEXT.step);
    need("label", isStr(rest.label), `${at}.label is required`);
  });
}

const checkFlag = (errors, name, value) =>
  check(errors, value === undefined || typeof value === "boolean", `${name} must be true or false`);

/** What an entry can be. Notes join as writing. */
const ENTRY_KINDS = ["work", "study", "project", "writing"];

/** Reads me.md, or throws. The text below its facts is the intro. */
export function parseSite(raw, contentDir = "") {
  const errors = [];
  const { facts, text } = readFacts("me.md", raw);
  checkKeys(errors, "", facts, KEYS.site);
  const { rest: site, need } = checkText(errors, "", facts, TEXT.site);
  need("name", isStr(site.name), "name is required");
  need("motto", site.motto === undefined || isStr(site.motto), "motto must not be empty");
  checkFlag(errors, "draft", facts.draft);
  checkLinks(errors, facts.links, contentDir);
  report("me.md", errors);
  return { ...facts, intro: text.trim() };
}

/** YAML reads a bare year as a number. */
const asDate = (v) => (Number.isInteger(v) ? String(v) : v);

/**
 * Reads one entry, or throws. The file's name is its id, whatever folder it is in.
 * Text below the facts makes a walkthrough, a page of its own at /<id>/, returned as `page` (else null).
 */
export function parseEntry(name, raw, contentDir = "") {
  const file = `entries/${name}`;
  const errors = [];
  const id = ENTRY_FILE.exec(basename(name))?.[1];
  check(errors, id, "the file name must be kebab-case.md");
  check(errors, !RESERVED_IDS.includes(id) && !id?.startsWith("note-"), `the name '${id}' is used by the page itself`);
  const { facts, text } = readFacts(file, raw);
  for (const key of ["start", "end"]) if (key in facts) facts[key] = asDate(facts[key]);
  checkKeys(errors, "", facts, KEYS.entry);
  const { rest: e, need } = checkText(errors, "", facts, TEXT.entry);
  for (const key of ["label", "title", "summary"]) need(key, isStr(e[key]), `${key} is required`);
  for (const key of ["org", "tag", "subtitle"]) need(key, e[key] === undefined || isStr(e[key]), `${key} must not be empty`);
  need("kind", ENTRY_KINDS.includes(e.kind), `kind must be one of ${ENTRY_KINDS.join(", ")}`);
  need("start", MONTH.test(e.start ?? ""), "start must be YYYY or YYYY-MM");
  need("end", e.end === undefined || e.end === "present" || MONTH.test(e.end), `end must be YYYY, YYYY-MM or "present"`);
  if (MONTH.test(e.start ?? "") && MONTH.test(e.end ?? "")) {
    // Compared at the precision both share: "2024" may end a "2024-02" start.
    const n = Math.min(e.start.length, e.end.length);
    check(errors, e.end.slice(0, n) >= e.start.slice(0, n), "end is before its start");
  }
  check(errors, facts.skills === undefined || (Array.isArray(facts.skills) && facts.skills.every(isStr)), "skills must be a list of words");
  need(
    "logo",
    e.logo === undefined || (/^[a-z0-9-]+\.(svg|png|webp)$/.test(e.logo) && existsSync(join(contentDir, "logos", e.logo))),
    `logo '${e.logo}' must be a file in content/logos`,
  );
  checkIcon(errors, "", e.icon, contentDir);
  checkThumb(errors, facts.thumb, contentDir);
  need("repo", e.repo === undefined || /^https:\/\//.test(e.repo), "repo must be an https URL");
  need("walkthrough", e.walkthrough === undefined || /^https:\/\//.test(e.walkthrough), "walkthrough must be an https URL");
  checkFlag(errors, "draft", facts.draft);

  const hasPage = isStr(text);
  check(errors, !hasPage || !e.walkthrough, "has a walkthrough elsewhere, and text for one here: keep one");
  check(errors, hasPage || !e.subtitle, "subtitle is for an entry with text below its facts");
  check(errors, !hasPage || !RESERVED_SLUGS.includes(id), `the address /${id}/ is reserved`);
  report(file, errors);

  const { subtitle, ...entry } = facts;
  if (!hasPage) return { entry: { id, ...entry }, page: null };
  return {
    entry: { id, ...entry, walkthrough: `/${id}/` },
    page: { file, slug: id, title: entry.title, summary: subtitle ?? entry.summary, body: text, draft: entry.draft === true },
  };
}

/**
 * Reads one note, or throws. With a `source`, its body is that Markdown file of
 * the repo, without the `# Title` at its top.
 */
export function parseNote(name, raw, repoRoot) {
  const file = `notes/${name}`;
  const errors = [];
  const m = NOTE_FILE.exec(name);
  check(errors, m, "the file name must be YYYY-MM-DD-kebab-slug.md");
  const { facts, text } = readFacts(file, raw);
  checkKeys(errors, "", facts, KEYS.note);
  const { rest: note, need } = checkText(errors, "", facts, TEXT.note);
  need("title", isStr(note.title), "title is required");
  need("summary", isStr(note.summary), "summary is required");
  check(errors, isDay(facts.date), "date must be a real YYYY-MM-DD day");
  check(errors, !m || facts.date === m[1], "date must match the file name");
  checkFlag(errors, "draft", facts.draft);
  checkFlag(errors, "inline", facts.inline);
  check(errors, !RESERVED_SLUGS.includes(m?.[2]), `the address /${m?.[2]}/ is reserved`);
  let body = text;
  if (facts.source !== undefined) {
    const path = resolve(repoRoot, String(facts.source));
    check(errors, !relative(repoRoot, path).startsWith(".."), "source must be inside the repo");
    check(errors, existsSync(path), `source '${facts.source}' not found`);
    check(errors, !text.trim(), "a note with a source must have no text of its own");
    if (!errors.length) body = readFileSync(path, "utf8").replace(/^#\s.*\n+/, "");
  }
  report(file, errors);
  return {
    file,
    slug: m[2],
    title: facts.title,
    date: facts.date,
    summary: facts.summary,
    draft: facts.draft === true,
    // A short note is read in the timeline, and has no page of its own.
    inline: facts.inline === true,
    source: facts.source ? String(facts.source) : null,
    body,
  };
}

const isWords = (v) => Array.isArray(v) && v.length > 0 && v.every(isStr);

/** Reads terminal.yaml, or throws. */
export function parseTerminal(raw) {
  const errors = [];
  const words = readYaml("terminal.yaml", raw);
  checkKeys(errors, "", words, KEYS.terminal);
  const { rest, need } = checkText(errors, "", words, TEXT.terminal);
  for (const key of TEXT.terminal) need(key, isStr(rest[key]), `${key} is required`);
  for (const key of ["loading", "phrases", "quotes"]) check(errors, isWords(words[key]), `${key} must be a list of lines of text`);
  report("terminal.yaml", errors);
  return words;
}

/**
 * Reads skills.yaml or hobbies.yaml, or throws. A plain word is short for a `name`
 * with nothing under it.
 * @returns {{ name: string, aliases?: string[], children?: object[] }}
 */
export function parseTree(file, raw) {
  const errors = [];
  const read = (node, where) => {
    if (isStr(node)) return { name: node };
    if (!isObject(node)) return errors.push(`${where}: a name must be text, not ${kindOf(node)}`);
    const at = isStr(node.name) ? node.name : where;
    check(errors, isStr(node.name), `${where}: a name is missing`);
    checkKeys(errors, `${at}: `, node, KEYS.branch);
    check(errors, node.aliases === undefined || isWords(node.aliases), `${at}: aliases must be a list of words`);
    check(errors, Array.isArray(node.children) && node.children.length > 0, `${at}: children must be a list`);
    return { ...node, children: Array.isArray(node.children) ? node.children.map((child) => read(child, at)) : [] };
  };
  const tree = read(readYaml(file, raw), "at the top");
  report(file, errors);
  return tree;
}

/** Runs `read`, and keeps what it says is wrong with the content. */
function attempt(errors, read) {
  try {
    return read();
  } catch (err) {
    if (!(err instanceof ContentError)) throw err;
    errors.push(err.message);
    return null;
  }
}

/** Every .md file under `dir`, by name. Its folders are only there to keep things findable. */
function readFolder(dir, errors, read) {
  if (!existsSync(dir)) return [];
  const names = readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".md"))
    .sort((a, b) => (basename(a) < basename(b) ? -1 : 1));
  return names.map((name) => attempt(errors, () => read(name, readFileSync(join(dir, name), "utf8")))).filter(Boolean);
}

/** Everything under `contentDir`, with the newest note first. Throws if anything is wrong. */
export function loadContent(contentDir) {
  const errors = [];
  const readFile = (name, read) =>
    attempt(errors, () => {
      const path = join(contentDir, name);
      if (!existsSync(path)) throw new ContentError(`${name} is missing`);
      return read(readFileSync(path, "utf8"));
    });
  const site = readFile("me.md", (raw) => parseSite(raw, contentDir));
  const terminal = readFile("terminal.yaml", parseTerminal);
  const skills = readFile("skills.yaml", (raw) => parseTree("skills.yaml", raw));
  const hobbies = readFile("hobbies.yaml", (raw) => parseTree("hobbies.yaml", raw));
  const parsed = readFolder(join(contentDir, "entries"), errors, (name, raw) => parseEntry(name, raw, contentDir));
  const notes = readFolder(join(contentDir, "notes"), errors, (name, raw) => parseNote(name, raw, join(contentDir, "..")));
  const projects = parsed.map((p) => p.page).filter(Boolean);

  const twice = (list) => list.filter((x, i) => list.indexOf(x) !== i).join(", ");
  const names = twice(parsed.map((p) => p.entry.id));
  const slugs = twice([...notes, ...projects].map((n) => n.slug));
  if (names) errors.push(`two entries have the same name: ${names}`);
  else if (slugs) errors.push(`two pages want the same address: ${slugs}`);

  if (errors.length) throw new ContentError(errors.join("\n"));
  notes.sort((a, b) => b.date.localeCompare(a.date));
  return { timeline: { site, entries: parsed.map((p) => p.entry) }, notes, projects, terminal, skills, hobbies };
}

/** What is still a draft, in words for an error message. */
export function listDrafts({ timeline, notes }) {
  return [
    ...(timeline.site.draft ? ["me.md"] : []),
    ...timeline.entries.filter((e) => e.draft).map((e) => `entry '${e.id}'`),
    ...notes.filter((n) => n.draft).map((n) => `note '${n.slug}'`),
  ];
}
