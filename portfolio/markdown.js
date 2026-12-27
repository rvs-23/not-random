/**
 * @file portfolio/markdown.js
 * Markdown to HTML, with a few `:::` blocks of its own. Whatever would quietly
 * go wrong on a page (raw HTML, an unknown block, a remote image) throws.
 */

import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { visit, SKIP } from "unist-util-visit";
import { figureStyle, parseLinearFlowchart, pipelineSvg } from "./figures.js";

const BLOCKS = {
  margin: { tag: "aside", className: "margin-note" },
  note: { tag: "div", className: "callout callout-note" },
  tip: { tag: "div", className: "callout callout-tip" },
  warning: { tag: "div", className: "callout callout-warning" },
  epigraph: { tag: "blockquote", className: "epigraph" },
};

export class MarkdownError extends Error {}

/** Throws, with the file and line. */
function fail(file, node, message) {
  const line = node?.position?.start?.line;
  throw new MarkdownError(`${file}${line ? `:${line}` : ""} — ${message}`);
}

/**
 * An SVG from the figures folder, ready to sit in HTML. `src` starts at `from`, and
 * `node` is only there to name a line in the error.
 */
export function loadFigureSvg(figuresDir, src, file, node, from = figuresDir) {
  const path = resolve(from, src);
  if (relative(figuresDir, path).startsWith("..")) {
    fail(file, node, `figure '${src}' is outside content/figures`);
  }
  if (!path.endsWith(".svg")) fail(file, node, `figure '${src}' must be an .svg`);
  let svg;
  try {
    svg = readFileSync(path, "utf8");
  } catch {
    fail(file, node, `figure '${src}' not found`);
  }
  // What drawing programs write above the picture (an XML line, a comment) doesn't belong in HTML.
  const start = svg.indexOf("<svg");
  if (start < 0) fail(file, node, `figure '${src}' has no <svg> in it`);
  return svg.slice(start).trim();
}

/** Turns `[x][1]` into the link or image it stands for, so the same rules apply. */
function inlineReferences(tree) {
  const definitions = new Map();
  // The first definition of a name wins, as in CommonMark.
  visit(tree, "definition", (node) => {
    if (!definitions.has(node.identifier)) definitions.set(node.identifier, node);
  });
  visit(tree, ["linkReference", "imageReference"], (node) => {
    const { url, title } = definitions.get(node.identifier);
    Object.assign(node, { type: node.type.replace("Reference", ""), url, title });
  });
}

/** Remark plugin: applies the rules, and turns the extras into what remark knows. */
function paperDialect({ file, figuresDir, figureCounter, resolveLink }) {
  return (tree, source) => {
    inlineReferences(tree);
    visit(tree, (node, index, parent) => {
      if (node.type === "html") fail(file, node, "raw HTML is not allowed");

      if (node.type === "link") {
        if (resolveLink) node.url = resolveLink(node.url);
        if (!/^(https?:\/\/|mailto:|#|\/(?!\/))/.test(node.url)) {
          fail(file, node, `link '${node.url}' must be http(s), mailto:, #anchor or root-relative`);
        }
      }

      if (node.type === "code" && node.lang === "mermaid") {
        let chart;
        try {
          chart = parseLinearFlowchart(node.value);
        } catch (err) {
          fail(file, node, err.message);
        }
        const n = ++figureCounter.n;
        parent.children[index] = figureNode(pipelineSvg(chart), n, chart.caption);
        return SKIP;
      }

      if (node.type === "containerDirective") {
        const block = BLOCKS[node.name];
        if (!block) fail(file, node, `unknown block ':::${node.name}'`);
        // Without its closing line, a block swallows the rest of the page.
        const { start, end } = node.position;
        if (!/\n[\t >]*:{3,}[\t ]*$/.test(String(source).slice(start.offset, end.offset))) {
          fail(file, node, `':::${node.name}' has no closing ':::'`);
        }
        const unknown = Object.keys(node.attributes ?? {}).find((key) => key !== "label");
        if (unknown) fail(file, node, `':::${node.name}' has an unknown '${unknown}'`);
        const label = node.attributes?.label;
        node.data = {
          hName: block.tag,
          hProperties: { className: block.className.split(" ") },
        };
        if (label) {
          node.children.unshift({
            type: "paragraph",
            data: { hProperties: { className: ["margin-term"] } },
            children: [{ type: "text", value: label }],
          });
        }
        return;
      }

      // Prose with a colon in it ("a:b[1]") looks like a directive: put back what was typed.
      // What is between the brackets stays Markdown.
      if (node.type === "textDirective" || node.type === "leafDirective") {
        const { start, end } = node.position;
        const typed = (from, to) => ({ type: "text", value: String(source).slice(from, to) });
        const inner = node.children;
        const back = inner.length
          ? [typed(start.offset, inner[0].position.start.offset), ...inner, typed(inner.at(-1).position.end.offset, end.offset)]
          : [typed(start.offset, end.offset)];
        if (node.type === "leafDirective") {
          parent.children[index] = { type: "paragraph", position: node.position, children: back };
        } else {
          parent.children.splice(index, 1, ...back);
        }
        return [SKIP, index];
      }

      if (
        node.type === "paragraph" &&
        node.children.length === 1 &&
        node.children[0].type === "image"
      ) {
        const img = node.children[0];
        if (/^[a-z]+:|^\/\/|^\//i.test(img.url)) {
          fail(file, img, `image '${img.url}' must be a file in content/figures`);
        }
        const n = ++figureCounter.n;
        // The path starts at the file it is written in, so that GitHub shows the picture too.
        const svg = loadFigureSvg(figuresDir, img.url, file, img, join(figuresDir, "..", dirname(file)));
        parent.children[index] = figureNode(svg, n, img.alt || "");
        return SKIP;
      }
      if (node.type === "image") {
        fail(file, node, "images must stand alone in their own paragraph");
      }

      // remark leaves this one as plain text.
      if (node.type === "text" && node.value.includes("]{.smallcaps}")) {
        const parts = node.value.split(/\[([^\]]+)\]\{\.smallcaps\}/);
        const out = parts.map((value, i) =>
          i % 2
            ? { type: "emphasis", data: { hName: "span", hProperties: { className: ["sc"] } }, children: [{ type: "text", value }] }
            : { type: "text", value },
        );
        parent.children.splice(index, 1, ...out);
        return [SKIP, index + out.length];
      }
    });
  };
}

/**
 * Remark plugin: gives each heading an id made from its words, as GitHub does,
 * so `[see below](#how-it-works)` has somewhere to go.
 */
function headingIds() {
  return (tree) => {
    const used = new Set(["main"]); // the page's own id
    visit(tree, "heading", (node) => {
      let words = "";
      visit(node, (part) => void (words += part.type === "text" || part.type === "inlineCode" ? part.value : ""));
      const slug = words.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-") || "section";
      let id = slug;
      for (let n = 1; used.has(id); n++) id = `${slug}-${n}`;
      used.add(id);
      node.data = { ...node.data, hProperties: { id } };
    });
  };
}

function figureNode(svg, n, caption) {
  return {
    type: "figure",
    data: { hName: "figure", hProperties: { className: ["fig"] } },
    children: [
      { type: "html-svg", data: { hName: "div", hProperties: { className: ["fig-art"] } }, children: [], svg },
      {
        type: "figcaption",
        data: { hName: "figcaption" },
        children: [
          { type: "emphasis", data: { hName: "span", hProperties: { className: ["fig-no"] } }, children: [{ type: "text", value: `Fig. ${n}` }] },
          { type: "text", value: caption ? ` — ${caption}` : "" },
        ],
      },
    ],
  };
}

/**
 * @param {string} source
 * @param {{ file: string, figuresDir: string, ownPage?: boolean, resolveLink?: (url: string) => string }} opts
 *   `ownPage` gives headings ids, which could clash on a page shared with other entries.
 * @returns {{ html: string }}
 */
export function renderMarkdown(source, { file, figuresDir, ownPage = false, resolveLink }) {
  const figureCounter = { n: 0 };
  const svgs = [];
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .use(paperDialect, { file, figuresDir, figureCounter, resolveLink })
    .use(ownPage ? [headingIds] : [])
    .use(remarkRehype, {
      // rehype would escape an SVG, so a comment holds its place until the end.
      handlers: {
        "html-svg": (_state, node) => {
          svgs.push(node.svg);
          return {
            type: "element",
            tagName: "div",
            properties: { className: ["fig-art"], style: figureStyle(node.svg) },
            children: [{ type: "comment", value: `svg:${svgs.length - 1}` }],
          };
        },
      },
    })
    .use(rehypeStringify);
  const html = String(processor.processSync(source)).replace(
    /<!--svg:(\d+)-->/g,
    (_, i) => svgs[Number(i)],
  );
  return { html };
}
