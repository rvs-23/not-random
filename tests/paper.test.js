/**
 * @file tests/paper.test.js
 * The portfolio: its Markdown, the rules for content, the release modes and the
 * shape of the home page. check-dist.mjs checks the links on the built site.
 */

import { fileURLToPath } from "node:url";
import { basename, dirname, join } from "node:path";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, expect, it, vi } from "vitest";

import { renderMarkdown, MarkdownError } from "../portfolio/markdown.js";
import { parseLinearFlowchart } from "../portfolio/figures.js";
import { loadContent, parseEntry, parseNote, parseSite, parseTerminal, parseTree } from "../portfolio/content.js";
import { homePage } from "../portfolio/home.js";
import { fretboardPage } from "../portfolio/fretboard.js";
import { SKILL_ICONS } from "../portfolio/icons.js";
import { notePage, projectPage, feedXml, sitemapXml } from "../portfolio/templates.js";
import { checkLink, collectLinks } from "./check-links.mjs";
import { markEdges, markScroller } from "../portfolio/client/scroll.js";
import { chapters, newestYear, timelineItems, twoColumns, yearRows } from "../portfolio/timeview.js";
import { resolveMode, generate } from "../portfolio/vite-plugin.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const contentDir = join(root, "content");
const figuresDir = join(contentDir, "figures");
const md = (src) => renderMarkdown(src, { file: "t.md", figuresDir }).html;

describe("markdown dialect", () => {
  it("takes a drawing from its <svg> on, and refuses a file without one", () => {
    const dir = join(mkdtempSync(join(tmpdir(), "content-")), "figures");
    mkdirSync(dir);
    writeFileSync(join(dir, "exported.svg"), '<?xml version="1.0"?>\n<!-- by a drawing program -->\n<svg><path /></svg>\n');
    writeFileSync(join(dir, "empty.svg"), "<!-- nothing drawn yet -->");
    const draw = (name) => renderMarkdown(`![A drawing](figures/${name})`, { file: "t.md", figuresDir: dir }).html;
    expect(draw("exported.svg")).toContain("<svg><path /></svg>");
    expect(draw("exported.svg")).not.toMatch(/<\?xml|drawing program/);
    expect(() => draw("empty.svg")).toThrow(/has no <svg>/);
  });

  it("renders margin notes, callouts and small caps", () => {
    const html = md(':::margin{label="RAG"}\nLooks things up.\n:::\n\n:::tip\nHi.\n:::\n\nA [b]{.smallcaps} c.');
    expect(html).toContain('<aside class="margin-note"><p class="margin-term">RAG</p>');
    expect(html).toContain('class="callout callout-tip"');
    expect(html).toContain('<span class="sc">b</span>');
  });

  it("inlines a figure and numbers it", () => {
    const html = md("![Retrieve, then answer.](figures/boundary.svg)");
    expect(html).toMatch(/<figure class="fig"><div class="fig-art" style="--fig-w:\d+px"><svg/);
    expect(html).toContain('<span class="fig-no">Fig. 1</span> — Retrieve, then answer.');
  });

  it("leaves prose colons alone", () => {
    expect(md("a ratio of a:b and 10:30")).toContain("a ratio of a:b and 10:30");
  });

  it.each([
    ["a script link", "[x][1]\n\n[1]: javascript:alert(1)"],
    ["a protocol-relative link", "[x]\n\n[x]: //evil.example"],
    ["a remote image", "![x][1]\n\n[1]: https://example.com/a.svg"],
    ["an inline image", "text ![x][1] text\n\n[1]: figures/boundary.svg"],
  ])("holds %s written by reference to the same rules", (_what, src) => {
    expect(() => md(src)).toThrow(/^t\.md:1 — /);
  });

  it("follows a good reference, to a link or a figure", () => {
    expect(md('[x][A]\n\n[a]: /thing/ "T"')).toContain('<a href="/thing/" title="T">x</a>');
    expect(md("![C.][f]\n\n[f]: figures/boundary.svg")).toContain('<span class="fig-no">Fig. 1</span> — C.');
  });

  it.each(["a:b[note]", "a:b{.x} end", "a:b[]", "a:b{}", "a:b[c]{#i k=v}", "a:b[x:y[z]]", "::b[n]{a=1}"])("keeps %s as typed", (src) => {
    expect(md(src)).toBe(`<p>${src}</p>`);
  });

  it("keeps Markdown working inside brackets after a colon", () => {
    expect(md("a:b[see *this* and [l](/x/)]{.y} z")).toBe('<p>a:b[see <em>this</em> and <a href="/x/">l</a>]{.y} z</p>');
    expect(() => md("a:b[[l](javascript:x)]")).toThrow(MarkdownError);
  });

  it("gives headings ids to link to, on a page of their own only", () => {
    const src = "## How it's `made`\n\n## Übersicht\n\n## How its made\n\n## Main";
    const page = renderMarkdown(src, { file: "t.md", figuresDir, ownPage: true }).html;
    expect([...page.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])).toEqual(["how-its-made", "übersicht", "how-its-made-1", "main-1"]);
    expect(md(src)).not.toContain(" id=");
  });

  it.each([
    ["raw HTML", "<b>x</b>"],
    ["an unknown block", ":::nope\nx\n:::"],
    ["a block left open", ":::note\nbody\n\n## Next section\n\nrest"],
    ["a misspelt label", ':::margin{lable="RAG"}\nx\n:::'],
    ["a remote image", "![x](https://example.com/a.svg)"],
    ["an image escaping figures/", "![x](../secret.svg)"],
    ["an image not at the path written", "![x](../../figures/boundary.svg)"],
    ["a missing figure", "![x](figures/nope.svg)"],
    ["an inline image", "text ![x](figures/boundary.svg) text"],
    ["a branching mermaid chart", "```mermaid\nflowchart LR\n  A --> B\n  A --> C\n```"],
  ])("rejects %s with file and line", (_what, src) => {
    expect(() => md(src)).toThrow(MarkdownError);
    expect(() => md(src)).toThrow(/^t\.md:\d+ — /);
  });
});

describe("mermaid flowcharts", () => {
  it("parses a linear chain, labels and caption", () => {
    const chart = parseLinearFlowchart("flowchart LR\n  %% caption: Hi\n  A[One] --> B[Two]\n  B --> C[Three]");
    expect(chart.steps.map((s) => s.label)).toEqual(["One", "Two", "Three"]);
    expect(chart.loop).toBe(false);
    expect(chart.caption).toBe("Hi");
  });

  it("recognises a loop back to the start", () => {
    expect(parseLinearFlowchart("flowchart TD\n A --> B\n B --> C\n C --> A").loop).toBe(true);
  });

  it("rejects a loop into the middle", () => {
    expect(() => parseLinearFlowchart("flowchart TD\n A --> B\n B --> C\n C --> B")).toThrow();
  });
});

/** A content file with these facts. JSON is YAML too, so odd values stay as they are. */
const page = (facts, text = "") => `---\n${JSON.stringify(facts)}\n---\n${text}`;
const facts = { title: "T", kind: "work", start: "2024-03", label: "L", summary: "S" };
const entry = (change = {}, text = "", name = "a.md") => parseEntry(name, page({ ...facts, ...change }, text), contentDir);
const site = (change = {}) => parseSite(page({ name: "N", ...change }, "Hello.\n"), contentDir);

const terminalFacts = { name: "N", title: "T", bio: "B", focus: "F", welcome: "W", loading: ["L"], phrases: ["P"], quotes: ["Q"] };
/** The smallest lists for the terminal that load. */
const lists = {
  "terminal.yaml": JSON.stringify(terminalFacts), // JSON is YAML too
  "skills.yaml": "name: Skills\nchildren: [One]\n",
  "hobbies.yaml": "name: Hobbies\nchildren: [Two]\n",
};

describe("content", () => {
  it("the repo's content validates", () => {
    expect(() => loadContent(contentDir)).not.toThrow();
  });

  it("an entry with text gets a page of its own, and one without doesn't", () => {
    expect(entry()).toEqual({ entry: { id: "a", ...facts }, page: null });
    const { entry: withPage, page: own } = entry({ subtitle: "Longer.", draft: true }, "\n## Why\n");
    expect(withPage).toEqual({ id: "a", ...facts, draft: true, walkthrough: "/a/" });
    expect(own).toMatchObject({ file: "entries/a.md", slug: "a", title: "T", summary: "Longer.", draft: true });
    expect(entry({}, "Text.").page.summary).toBe("S");
  });

  it("a bare year needs no quotes", () => {
    const raw = "---\ntitle: T\nkind: work\nstart: 2023\nend: 2024\nlabel: L\nsummary: S\n---\n";
    expect(parseEntry("a.md", raw).entry).toMatchObject({ start: "2023", end: "2024" });
  });

  it("the text of me.md is the intro", () => {
    expect(site({ motto: "M" })).toEqual({ name: "N", motto: "M", intro: "Hello." });
  });

  it("rejects a logo that isn't in content/logos", () => {
    expect(() => entry({ logo: "nope.svg" })).toThrow(/logo 'nope\.svg'/);
  });

  it("rejects an icon that isn't in content/icons", () => {
    expect(() => entry({ icon: "nope" })).toThrow(/icon 'nope'/);
    expect(() => site({ links: [{ label: "x", href: "/x/", icon: "../logos/x" }] })).toThrow(/links\[0\]\.icon/);
  });

  it("rejects a walkthrough here and elsewhere at once, and a subtitle without one", () => {
    expect(() => entry({ walkthrough: "https://a.example" }, "Text.")).toThrow(/keep one/);
    expect(() => entry({ walkthrough: "/a/" })).toThrow(/must be an https URL/);
    expect(() => entry({ subtitle: "Longer." })).toThrow(/subtitle is for/);
  });

  it("rejects a note whose date disagrees with its filename", () => {
    const raw = "---\ntitle: T\ndate: 2026-01-02\nsummary: S\n---\nBody";
    expect(() => parseNote("2026-01-01-t.md", raw, root)).toThrow(/match the file name/);
  });

  it("borrows a note body from its source file, dropping the H1", () => {
    const raw = "---\ntitle: T\ndate: 2026-01-01\nsummary: S\nsource: docs/primer/05-the-rain.md\n---\n";
    const note = parseNote("2026-01-01-t.md", raw, root);
    expect(note.body.startsWith("# ")).toBe(false);
    expect(note.body.length).toBeGreaterThan(1000);
  });

  it("refuses a source outside the repo", () => {
    const raw = "---\ntitle: T\ndate: 2026-01-01\nsummary: S\nsource: ../../etc/hosts\n---\n";
    expect(() => parseNote("2026-01-01-t.md", raw, root)).toThrow(/inside the repo/);
  });
});

describe("the rules for content", () => {
  it("rejects impossible months and an end before its start", () => {
    expect(() => entry({ start: "2024-13" })).toThrow(/start must be/);
    expect(() => entry({ end: "2023" })).toThrow(/end is before its start/);
    expect(() => entry({ end: "2024" })).not.toThrow(); // a bare year may end a start in that year
  });

  it("rejects a key it doesn't know, wherever it is", () => {
    expect(() => entry({ draf: true })).toThrow(/entries\/a\.md:\n {2}- unknown draf/);
    expect(() => entry({ thumb: { type: "pipeline", steps: ["a", "b"], lop: true } })).toThrow(/thumb: unknown lop/);
    expect(() => site({ tagline: "x" })).toThrow(/me\.md:\n {2}- unknown tagline/);
    expect(() => site({ links: [{ label: "x", href: "/x/", icn: "y" }] })).toThrow(/links\[0\]: unknown icn/);
    const note = page({ title: "T", summary: "S", date: "2026-01-02", draf: true }, "Hi.\n");
    expect(() => parseNote("2026-01-02-t.md", note, root)).toThrow(/unknown draf/);
  });

  it("rejects names and addresses the site uses, and protocol-relative links", () => {
    expect(() => entry({}, "", "timeline.md")).toThrow(/used by the page itself/);
    expect(() => entry({}, "Text.", "matrix.md")).toThrow(/the address \/matrix\/ is reserved/);
    expect(() => entry({}, "", "matrix.md")).not.toThrow(); // no text, so no page
    expect(() => entry({}, "", "Bad Name.md")).toThrow(/kebab-case/);
    expect(() => site({ links: [{ label: "x", href: "//evil.example" }] })).toThrow(/href must be/);
  });

  it("rejects a note dated on a day that doesn't exist", () => {
    for (const day of ["2026-02-30", "2026-13-01", "2026-00-10"]) {
      const raw = `---\ntitle: T\ndate: ${day}\nsummary: S\n---\nHi.\n`;
      expect(() => parseNote(`${day}-t.md`, raw, root), day).toThrow(/real YYYY-MM-DD/);
    }
  });

  it("rejects a Markdown link with a script scheme", () => {
    expect(() => md("[x](javascript:alert(1))")).toThrow(MarkdownError);
    expect(md("[x](/thing/) [y](#a) [z](https://a.example)")).toContain('href="/thing/"');
  });
});

describe("wrong types and typos in content", () => {
  const message = (read) => {
    try {
      read();
    } catch (err) {
      expect(err.constructor.name).toBe("ContentError");
      return err.message;
    }
    return "";
  };

  it("names the file and every field, all at once", () => {
    const steps = [null, { label: "x", note: 4 }];
    const got = message(() => entry({ title: 5, kind: "job", start: "May", label: undefined, repo: ["https://a.example"], thumb: { type: "pipeline", steps } }));
    expect(got).toMatch(/^entries\/a\.md:/);
    const fields = ["title must", "kind must", "start must", "label is", "repo must", "thumb.steps[0] must", "thumb.steps[1].note must"];
    for (const field of fields) expect(got).toContain(`- ${field}`);
    expect(got.match(/\n {2}- /g)).toHaveLength(fields.length);
    expect(got).toContain("title must be text in quotes, not a number");
  });

  it("does the same for me.md", () => {
    const got = message(() => site({ name: 1, dek: 2, links: [null, { label: 3, href: ["/x/"] }] }));
    for (const field of ["name", "dek", "links[0]", "links[1].label", "links[1].href"]) expect(got).toContain(`- ${field} must`);
    expect(message(() => site({ links: "x" }))).toContain("links must be a list, not a string");
  });

  it("says which field of a note isn't text", () => {
    const note = page({ title: "T", summary: ["a"], date: "2026-01-02" }, "Hi.\n");
    expect(() => parseNote("2026-01-02-t.md", note, root)).toThrow("summary must be text in quotes, not a list");
  });

  /** A content folder with these files. */
  const folder = (files) => {
    const dir = mkdtempSync(join(tmpdir(), "content-"));
    mkdirSync(join(dir, "entries"));
    mkdirSync(join(dir, "notes"));
    for (const [name, raw] of Object.entries({ ...lists, ...files })) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), raw);
    }
    return () => loadContent(dir);
  };
  const me = page({ name: "N" });

  it("lists the mistakes of all files in one run", () => {
    const load = folder({ "me.md": page({}), "entries/a.md": page({ ...facts, kind: "job" }), "entries/b.md": page({ ...facts, start: "x" }) });
    expect(message(load)).toMatch(/^me\.md:\n {2}- name[\s\S]*entries\/a\.md:\n {2}- kind[\s\S]*entries\/b\.md:\n {2}- start/);
    expect(message(folder({}))).toBe("me.md is missing");
  });

  it("rejects two entries with one name, in whatever folders", () => {
    const load = folder({ "me.md": me, "entries/one/a.md": page(facts), "entries/two/a.md": page(facts) });
    expect(message(load)).toBe("two entries have the same name: a");
  });

  it("rejects two pages with one address", () => {
    const note = page({ title: "T", summary: "S", date: "2026-01-02" }, "Hi.\n");
    expect(folder({ "me.md": me, "entries/thing.md": page(facts, "Text."), "notes/2026-01-02-thing.md": note })).toThrow(/same address: thing/);
  });

  it.each([
    ["a colon inside a plain sentence", "---\ntitle: T\nsummary: a: b\n---\n", /^entries\/a\.md:3: Nested mappings/],
    ["a quote that never ends", '---\ntitle: "T\nkind: work\n---\n', /^entries\/a\.md:\d+: /],
    ["no facts at all", "Hello.\n", /^entries\/a\.md: must start with its facts/],
    ["facts that are only words", "---\nhello\n---\n", /^entries\/a\.md: its facts must be like/],
  ])("names the file, and the line if there is one, for %s", (_what, raw, re) => {
    expect(message(folder({ "me.md": me, "entries/a.md": raw }))).toMatch(re);
  });

  it("gives a mistake in the text its real line", () => {
    const own = entry({}, "Fine.\n\n<b>no</b>\n").page; // three lines of facts, then the text
    expect(() => renderMarkdown(own.body, { file: own.file, figuresDir })).toThrow(/entries\/a\.md:6/);
  });
});

describe("sideways scrollers", () => {
  const box = (scrollWidth, caption) => {
    const attributes = {};
    return {
      attributes,
      scrollWidth,
      clientWidth: 280,
      closest: () => (caption ? { querySelector: () => ({ textContent: caption }) } : null),
      setAttribute: (name, value) => (attributes[name] = value),
      removeAttribute: (name) => delete attributes[name],
    };
  };

  it("can be focused and are named only while they scroll", () => {
    const figure = box(600, " Fig. 1 — Rain. ");
    markScroller(figure);
    expect(figure.attributes).toEqual({ tabindex: "0", role: "group", "aria-label": "Fig. 1 — Rain." });
    figure.scrollWidth = 280;
    markScroller(figure);
    expect(figure.attributes).toEqual({});
  });

  it("names a code block, which has no caption", () => {
    const code = box(600);
    markScroller(code);
    expect(code.attributes["aria-label"]).toBe("Code sample");
  });

  it("say how much is hidden on each side", () => {
    const hidden = {};
    const figure = { ...box(600), scrollLeft: 100, style: { setProperty: (name, value) => (hidden[name] = value) } };
    markEdges(figure);
    expect(hidden).toEqual({ "--before": "100px", "--after": "220px" });
  });
});

describe("checking outside links", () => {
  it("collects each link once, with the pages it is on", () => {
    const a = '<a href="https://a.example/?x=1&amp;y=2">a</a><link href="https://no.example"><a href="/own/">o</a>';
    const links = collectLinks([["/", a], ["/b/", `${a}<pre>&lt;a href="https://code.example"&gt;</pre>`]]);
    expect([...links.keys()]).toEqual(["https://a.example/?x=1&y=2"]);
    expect([...links.get("https://a.example/?x=1&y=2")]).toEqual(["/", "/b/"]);
  });

  const answers = (head, get) => async (_url, { method }) => {
    const status = method === "HEAD" ? head : get;
    if (!status) throw new TypeError("fetch failed");
    return { ok: status < 400, status };
  };

  it.each([
    ["a page that answers", 200, 0, "ok"],
    ["one that only answers GET", 405, 200, "ok"],
    ["a missing page", 404, 404, "dead"],
    ["one that turns robots away", 999, 999, "refused"],
    ["a host that doesn't answer", 0, 0, "dead"],
  ])("judges %s", async (_what, head, get, state) => {
    expect((await checkLink("https://a.example", answers(head, get))).state).toBe(state);
  });
});

describe("release mode", () => {
  it("is review unless told preview or production", () => {
    expect(resolveMode(undefined)).toBe("review");
    expect(resolveMode("preview")).toBe("preview");
    expect(() => resolveMode("yes")).toThrow(/PAPER_PUBLISH/);
  });

  // A folder of its own, so a running dev server keeps its pages.
  const outDir = () => mkdtempSync(join(tmpdir(), "paper-"));

  it("writes the home page and each walkthrough in preview", () => {
    const dir = outDir();
    const { files, projects } = generate({ root, mode: "preview", outDir: dir });
    expect(files[0]).toBe(join(dir, "index.html"));
    expect(projects.length).toBeGreaterThan(0);
    expect(readdirSync(dir)).toEqual(expect.arrayContaining(["index.html", ...projects.map((p) => p.slug)]));
  });
});

describe("the terminal's lists", () => {
  const terminal = (change) => () => parseTerminal(JSON.stringify({ ...terminalFacts, ...change }));

  it("says what is missing, empty or misspelt in terminal.yaml", () => {
    expect(terminal({})()).toEqual(terminalFacts);
    expect(terminal({ welcome: undefined, bio: 3, phrases: [], quotes: ["a", 7], quote: "x" })).toThrow(
      /^terminal\.yaml:\n(?=[\s\S]*welcome is required)(?=[\s\S]*bio must be text)(?=[\s\S]*phrases must be a list)(?=[\s\S]*quotes must be a list)(?=[\s\S]*unknown quote)/,
    );
  });

  it("reads a plain word as a name with nothing under it", () => {
    const tree = parseTree("skills.yaml", "name: S\nchildren:\n  - A\n  - name: B\n    aliases: [b]\n    children: [C]\n");
    expect(tree).toEqual({ name: "S", children: [{ name: "A" }, { name: "B", aliases: ["b"], children: [{ name: "C" }] }] });
  });

  it.each([
    ["a number", "name: S\nchildren: [1]\n", /S: a name must be text, not a number/],
    ["a branch without a name", "name: S\nchildren:\n  - children: [A]\n", /S: a name is missing/],
    ["an empty branch", "name: S\nchildren:\n  - name: A\n", /A: children must be a list/],
    ["aliases that are no list", "name: S\nchildren:\n  - name: A\n    aliases: a\n    children: [B]\n", /A: aliases must be a list/],
    ["a typo", "name: S\nchildren: [A]\nalias: [s]\n", /S: unknown alias/],
    ["broken YAML", "name: S\nchildren: [A\n", /^skills\.yaml:\d+: /],
  ])("stops at %s in a tree", (_what, raw, re) => {
    expect(() => parseTree("skills.yaml", raw)).toThrow(re);
  });
});

describe("the folders of content/entries", () => {
  it("are the chapters of the home page", () => {
    const folderOf = Object.fromEntries(
      readdirSync(join(contentDir, "entries"), { recursive: true, encoding: "utf8" })
        .filter((name) => name.endsWith(".md"))
        .map((name) => [basename(name, ".md"), dirname(name)]),
    );
    const { timeline } = loadContent(contentDir);
    const folders = chapters(timelineItems(timeline.entries)).map(({ org, own, pets }) => {
      const used = [...new Set([...own, ...pets].map((e) => folderOf[e.id]))];
      expect(used, `${org} is spread over folders`).toHaveLength(1);
      return used[0];
    });
    expect(new Set(folders).size, "two chapters share a folder").toBe(folders.length);
  });
});

describe("a finished site (no drafts)", () => {
  // A small site of its own, because the real one still has drafts.
  const dir = mkdtempSync(join(tmpdir(), "paper-site-"));
  mkdirSync(join(dir, "content", "notes"), { recursive: true });
  mkdirSync(join(dir, "content", "entries"));
  symlinkSync(join(contentDir, "icons"), join(dir, "content", "icons"));
  const write = (name, raw) => writeFileSync(join(dir, "content", name), raw);
  for (const [name, raw] of Object.entries(lists)) write(name, raw);
  write("me.md", page({ name: "Test <Person>", dek: "Builder" }));
  write("entries/job.md", page({ title: "Role", kind: "work", start: "2024-03", end: "present", label: "Org", summary: "Did things." }));
  write("entries/thing.md", page({ title: "Thing", kind: "project", start: "2025-01", label: "Pet project", summary: "A thing." }, "Body.\n"));
  write("notes/2026-01-02-hello.md", page({ title: "Hello & co", date: "2026-01-02", summary: "First." }, "Hi.\n"));
  write("notes/2026-01-03-wip.md", page({ title: "Wip", date: "2026-01-03", summary: "Not yet.", draft: true }, "Hi.\n"));
  write("notes/2026-01-04-short.md", page({ title: "Short", date: "2026-01-04", summary: "Brief.", inline: true }, "All of it.\n"));

  const build = (mode) => {
    const outDir = mkdtempSync(join(tmpdir(), "paper-out-"));
    const result = generate({ root: dir, mode, outDir });
    return { dir: outDir, result, home: readFileSync(join(outDir, "index.html"), "utf8") };
  };

  it("production ships clean pages and leaves draft notes out", () => {
    const { dir, result, home } = build("production");
    expect(home).not.toContain("noindex");
    expect(home).not.toContain("draft-tag");
    expect(home).not.toContain("preview-banner");
    expect(home).toContain("Test &lt;Person&gt;");
    expect(readdirSync(dir).sort()).toEqual(["404.html", "fretboard", "hello", "index.html", "thing"]);
    expect(result.notes.map((n) => n.slug)).toEqual(["short", "hello"]);
    // A short note has no page: it is read in the timeline, where its feed link leads.
    expect(home).toMatch(/id="note-short"[\s\S]*All of it\./);
  });

  it("review ships everything indexed, with drafts tagged; preview adds noindex", () => {
    const review = build("review");
    expect(review.home).toContain('class="draft-tag"');
    expect(review.home).not.toContain("noindex");
    expect(readdirSync(review.dir)).toContain("wip");
    expect(build("preview").home).toContain('content="noindex"');
  });

  /** A copy of this site's words, to break. */
  const copy = () => {
    const copied = mkdtempSync(join(tmpdir(), "paper-copy-"));
    cpSync(join(dir, "content"), join(copied, "content"), { recursive: true });
    return { dir: copied, outDir: join(copied, "out"), entries: join(copied, "content", "entries") };
  };

  it("production refuses an unfinished entry, and leaves the last pages alone", () => {
    const { dir, outDir, entries } = copy();
    generate({ root: dir, mode: "production", outDir });
    writeFileSync(join(entries, "job.md"), page({ ...facts, draft: true }));
    expect(() => generate({ root: dir, mode: "production", outDir })).toThrow(/drafts remain: entry 'job'/);
    expect(readdirSync(outDir)).toContain("index.html");
  });

  it("a typo in a walkthrough leaves the last pages alone", () => {
    const { dir, outDir, entries } = copy();
    generate({ root: dir, mode: "review", outDir });
    writeFileSync(join(entries, "thing.md"), page(facts, "<b>no</b>\n"));
    expect(() => generate({ root: dir, mode: "review", outDir })).toThrow(/thing\.md/);
    expect(readdirSync(outDir).sort()).toEqual(["404.html", "fretboard", "hello", "index.html", "thing", "wip"]);
  });

  it("the 404 page is never indexed, and claims no address", () => {
    const html = readFileSync(join(build("production").dir, "404.html"), "utf8");
    expect(html).toContain('content="noindex"');
    expect(html).not.toMatch(/canonical|og:url/);
  });

  it("marks a draft note in the feed, as its page does", () => {
    const { result } = build("review");
    const feed = feedXml(result.notes, { site: result.site });
    expect(feed).toContain("<title>Wip (in review)</title>");
    expect(feed.match(/in review/g)).toHaveLength(1);
  });

  it("a borrowed note's links lead to other borrowed notes, or to the file on GitHub", () => {
    const note = (slug, source, body = "") => ({ slug, source, body, file: `${slug}.md`, title: slug, date: "2026-01-02", summary: "S" });
    const first = note("one", "docs/primer/01-a.md", "[a](02-b.md#top) [b](../gotchas.md) [c](/x/) [d](https://a.example)");
    const { result } = build("review");
    const html = notePage(first, { mode: "review", site: result.site, notes: [first, note("two", "docs/primer/02-b.md")] });
    const links = [...html.split('<div class="prose">')[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(links.slice(0, 4)).toEqual(["/two/#top", "https://github.com/rvs-23/not-random/blob/main/docs/gotchas.md", "/x/", "https://a.example"]);
  });

  it("feed, sitemap and the terminal list the same pages", () => {
    const { result } = build("production");
    const feed = feedXml(result.notes, { site: result.site });
    expect(feed).toContain("<title>Hello &amp; co</title>");
    expect(feed).toContain("<link>https://rvs23.dev/hello/</link>");
    const sitemap = sitemapXml(result.notes, result.projects);
    expect(sitemap.match(/<loc>/g)).toHaveLength(3);
    expect(sitemap).not.toContain("/matrix/");
    expect(result.words.notes.map((n) => n.url)).toEqual(["/#note-short", "/hello/"]);
  });
});

describe("rendered pages", () => {
  const content = loadContent(contentDir);
  const ctx = {
    mode: "preview",
    site: content.timeline.site,
    timeline: content.timeline,
    notes: content.notes,
    projects: content.projects,
    figuresDir,
    iconsDir: join(contentDir, "icons"),
    buildDate: "2026-01-01",
  };
  const home = homePage(ctx);
  const pages = new Map([["/", home]]);
  for (const n of content.notes.filter((n) => !n.inline)) {
    pages.set(`/${n.slug}/`, notePage(n, ctx));
  }
  for (const p of content.projects) {
    pages.set(`/${p.slug}/`, projectPage(p, ctx));
  }

  it("shows every entry in the lists and in the timeline", () => {
    const ids = [...content.timeline.entries.map((e) => e.id), ...content.notes.map((n) => `note-${n.slug}`)];
    expect([...home.matchAll(/class="row" href="#([^"]+)"/g)].map((m) => m[1]).sort()).toEqual([...ids].sort());
    expect([...home.matchAll(/<article class="ev[^>]* id="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual([...ids].sort());
  });

  it("keeps its email links as they are, on every page", () => {
    for (const [path, html] of pages) {
      const inside = /<!--email_off-->([\s\S]*)<!--\/email_off-->/.exec(html)?.[1] ?? "";
      expect(html.match(/mailto:/g), path).toEqual(inside.match(/mailto:/g));
    }
    expect(home).toContain("mailto:");
  });

  it("is a full page without a script: the name, and no id twice", () => {
    expect(home).toContain(`<h1>${content.timeline.site.name}</h1>`);
    expect(home).toMatch(/<noscript><style>[^<]*\.tl/);
    const ids = [...home.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual([...new Set(ids)]);
  });

  it("keeps the fretboard hidden: not indexed, and linked from no page", () => {
    const fretboard = fretboardPage(ctx);
    expect(fretboardPage({ ...ctx, mode: "review" })).toContain('content="noindex"');
    for (const html of pages.values()) expect(html).not.toContain("/fretboard/");
    const shown = [...fretboard.matchAll(/href="\/#([^"]+)" data-id/g)].map((m) => m[1]);
    expect(shown.sort()).toEqual([...home.matchAll(/class="row" href="#([^"]+)"/g)].map((m) => m[1]).sort());
    for (const id of shown) expect(fretboard).toContain(`data-for="${id}"`);
  });

  it("plays a semitone per fret, from each string's open note", () => {
    const note = (id) => fretboardPage(ctx).match(new RegExp(`data-id="${id}"[^>]*data-note="([^"]+)"`))[1];
    expect(note("ontologize")).toBe("G"); // Work is the low E; 2025 is the third fret
    expect(note("osmania")).toBe("G♯"); // Study is A; 2017 is the eleventh
  });

  it("has a file for every skill with an icon", () => {
    const files = readdirSync(join(contentDir, "icons"));
    for (const name of Object.values(SKILL_ICONS)) expect(files).toContain(`${name}.svg`);
  });

  it("carries no Matrix styling or scripts", () => {
    expect(home).not.toMatch(/style\.css|themes\.css|main\.js|matrix-canvas/);
  });
});

describe("terminal commands for the paper site", async () => {
  const { default: about } = await import("../matrix/js/commands/about.js");
  const { default: notes } = await import("../matrix/js/commands/notes.js");
  const run = (cmd, config) => {
    const out = [];
    cmd([], { appendToTerminal: (h) => out.push(h), config });
    return out.join("");
  };

  it("say so when there is no note yet", () => {
    expect(run(notes, { notes: [] })).toContain("No notes published yet");
  });

  it("link to the page and escape note fields", () => {
    const config = { notes: [{ title: "<b>x</b>", date: "2026-01-01", summary: "s", url: "/x/" }] };
    expect(run(about, config)).toContain('href="/"');
    const html = run(notes, config);
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("<b>x</b>");
  });
});

describe("the falling light", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("document", { documentElement: null });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  const { falling } = await import("../portfolio/client/light.js");
  vi.unstubAllGlobals();

  const light = () => {
    const seen = { at: 0, passed: [] };
    const marks = [{ at: 0, name: "top" }, { at: 0.5, name: "middle" }];
    const step = falling({ marks, seconds: 1, rest: 1, move: (at) => (seen.at = at), pass: (m) => seen.passed.push(m.name) });
    const run = (from, to) => { for (let t = from; t <= to; t += 20) step(t); };
    return { seen, run };
  };

  it("passes each mark once on the way down, and again the next time", () => {
    const { seen, run } = light();
    run(0, 1900);
    expect(seen.passed).toEqual(["top", "middle"]);
    run(1920, 3900);
    expect(seen.passed).toEqual(["top", "middle", "top", "middle"]);
  });

  it("goes on after a pause from where it was", () => {
    const { seen, run } = light();
    run(0, 300);
    expect(seen).toEqual({ at: 0.3, passed: ["top"] });
    run(60_000, 60_000);
    expect(seen).toEqual({ at: 0.3, passed: ["top"] });
    run(60_020, 60_240);
    expect(seen.passed).toEqual(["top", "middle"]);
  });
});

describe("colours", () => {
  it("come from the design system, never from a stylesheet or script", () => {
    const files = readdirSync(join(root, "portfolio"), { recursive: true }).filter((f) => /\.(css|js)$/.test(f));
    const own = files.filter((f) => /#[\da-f]{3,8}\b(?=[;,"' )])|\b(rgb|hsl)a?\(/i.test(readFileSync(join(root, "portfolio", f), "utf8")));
    expect(files.length).toBeGreaterThan(20);
    expect(own).toEqual([]);
  });
});

describe("the shape of the home page", () => {
  const entry = (id, kind, org, start, end) => ({ id, kind, label: org, start, end });
  const items = timelineItems([
    entry("school", "study", "School", "2017-05", "2020-05"),
    entry("masters", "study", "Uni · College", "2020-08", "2022-05"),
    entry("tutor", "work", "Tutors", "2020-11", "2021-12"),
    { ...entry("junior", "work", "Firm GBS", "2022-10", "2024-10"), org: "Firm" },
    { ...entry("senior", "work", "Firm GBS", "2024-10", "2025-08"), org: "Firm" },
    entry("firm-tool", "project", "Firm", "2023"),
    entry("now", "work", "Now", "2025-08", "present"),
    entry("before-all", "project", "Pet project", "2015"),
    entry("in-gap", "project", "Pet project", "2022-07"),
    entry("on-the-day", "project", "Pet project", "2025-08"),
    entry("while-tutoring", "writing", "Medium", "2021-05"),
  ], [{ slug: "hi", date: "2026-01-02", title: "Hi", summary: "S" }]);
  const ids = (list) => list.map((e) => e.id);
  const list = chapters(items);
  const chapter = (org) => list.find((c) => c.org === org);

  it("has a chapter per job or degree, latest end first", () => {
    expect(list.map((c) => c.org)).toEqual(["Now", "Firm", "Uni", "Tutors", "School"]);
    expect([chapter("Firm").start, chapter("Firm").end]).toEqual(["2022-10", "2025-08"]);
  });

  it("keeps what was done for an employer with that employer", () => {
    expect(ids(chapter("Firm").own)).toEqual(["senior", "junior", "firm-tool"]);
  });

  it("puts the rest in the chapter it began in", () => {
    expect(ids(chapter("Now").pets)).toEqual(["note-hi", "on-the-day"]);
    expect(ids(chapter("Uni").pets)).toEqual(["in-gap", "while-tutoring"]);
    expect(ids(chapter("School").pets)).toEqual(["before-all"]);
  });

  it("lets a job held during a degree stand alone", () => {
    expect(chapter("Tutors").pets).toEqual([]);
  });

  it("splits the columns where they come out most even", () => {
    const c = (org, n) => ({ org, own: Array(n).fill({}), pets: [] });
    expect(twoColumns([c("a", 3), c("b", 5), c("c", 5), c("d", 2)]).map((x) => x.map((y) => y.org))).toEqual([["a", "b"], ["c", "d"]]);
    expect(twoColumns([c("a", 1)])).toEqual([[c("a", 1)], []]);
  });

  it("shows every entry once in the chapters", () => {
    expect(ids(list.flatMap((c) => [...c.own, ...c.pets])).sort()).toEqual(ids(items).sort());
  });

  it("has a row per year that has something, ongoing things in the newest", () => {
    const rows = yearRows(items, 2027);
    expect(rows.map((r) => r.year)).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2017, 2015]);
    expect(ids(rows[0].left)).toEqual(["now"]);
    expect(rows[0].right).toEqual([]);
  });

  it("puts jobs and work for an employer on the left of the line", () => {
    const rows = yearRows(items, 2027);
    expect(ids(rows.flatMap((r) => r.left)).sort()).toEqual(["firm-tool", "junior", "now", "senior", "tutor"]);
  });

  it("never shows a newest year before 2027", () => {
    expect(newestYear("2026-12-23")).toBe(2027);
    expect(newestYear("2029-01-01")).toBe(2029);
  });
});
