/**
 * @file tests/docs.test.js
 * Every link in the docs leads to a file, and every #anchor to a heading. The
 * book in docs/primer quotes only code that is really there.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const inFolder = (folder) => readdirSync(join(root, folder)).filter((f) => f.endsWith(".md")).map((f) => join(folder, f));
const docs = ["README.md", ...inFolder("docs"), ...inFolder("docs/primer")];

/** Code samples show links too; only real ones count. */
const prose = (file) => readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "").replace(/`[^`\n]*`/g, "");

/** As GitHub names a heading. */
const anchorsOf = (file) =>
  [...prose(file).matchAll(/^#+ (.+)$/gm)].map(([, text]) => text.toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").replaceAll(" ", "-"));

describe("docs", () => {
  it.each(docs)("%s has no dead link", (doc) => {
    const file = join(root, doc);
    const dead = [...prose(file).matchAll(/\]\((?!https?:|mailto:)([^)#\s]*)(?:#([^)\s]+))?\)/g)]
      .filter(([, path, anchor]) => {
        const target = path ? resolve(dirname(file), path) : file;
        return !existsSync(target) || (anchor && target.endsWith(".md") && !anchorsOf(target).includes(anchor));
      })
      .map(([link]) => link);
    expect(dead).toEqual([]);
  });
});

/** The code blocks of a chapter that begin with the name of their file, as `// matrix/js/main.js`. */
const quotes = (chapter) =>
  [...readFileSync(join(root, chapter), "utf8").matchAll(/^```\w*\n(?:\/\/|#|\/\*|<!--) ([\w./-]+\/[\w./-]+)(?: \*\/| -->)?\n([\s\S]*?)^```/gm)].map(
    ([, file, code]) => ({ file, lines: code.split("\n").map((l) => l.trim()).filter((l) => l && l !== "// ...") }),
  );

describe("the book", () => {
  const chapters = inFolder("docs/primer").filter((file) => /\/\d\d-/.test(file)).sort();

  it("lists its chapters in order", () => {
    const listed = [...prose(join(root, "docs/primer/README.md")).matchAll(/\]\((\d\d-[a-z-]+\.md)\)/g)].map((m) => join("docs/primer", m[1]));
    expect(listed).toEqual(chapters);
  });

  it.each(chapters)("%s quotes the site's own code", (chapter) => {
    const blocks = readFileSync(join(root, chapter), "utf8").match(/^```(?:js|css|html|yaml)$/gm) ?? [];
    expect(quotes(chapter).length, "a block without the name of its file").toBeGreaterThanOrEqual(blocks.length);
    for (const { file, lines } of quotes(chapter)) {
      const source = readFileSync(join(root, file), "utf8");
      expect(lines.filter((line) => !source.includes(line)), file).toEqual([]);
    }
  });
});
