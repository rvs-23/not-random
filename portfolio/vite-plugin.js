/**
 * @file portfolio/vite-plugin.js
 * Writes the portfolio's pages before Vite builds or serves them, and what goes
 * beside them: the feed, the sitemap, the redirects and the terminal's index.
 */

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, dirname } from "node:path";

import { loadContent, listDrafts } from "./content.js";
import { homePage } from "./home.js";
import { fretboardPage } from "./fretboard.js";
import {
  notFoundPage,
  notePage,
  projectPage,
  feedXml,
  sitemapXml,
  SITE_URL,
} from "./templates.js";

const MODES = new Set(["preview", "production"]);

/** A folder each, so a build never disturbs a running dev server. */
const outName = (dev) => (dev ? ".generated/dev" : ".generated/build");

/** The release mode from PAPER_PUBLISH: "review" when it is unset. docs/development.md says what each does. */
export function resolveMode(value = process.env.PAPER_PUBLISH) {
  if (value && !MODES.has(value)) {
    throw new Error(`PAPER_PUBLISH must be "preview" or "production", got "${value}"`);
  }
  return value || "review";
}

/**
 * Writes every page to `outDir`, after wiping it. Returns their paths, and what the
 * feed and the terminal need.
 */
export function generate({
  root,
  mode,
  dev = false,
  buildDate = new Date(),
  outDir = join(root, outName(dev)),
}) {
  // Everything is checked and rendered before the disk is touched, so a failed
  // run leaves the last pages intact.
  const content = loadContent(join(root, "content"));
  if (mode === "production") {
    // A draft note is left out. Any other draft stops the build.
    const drafts = listDrafts({ ...content, notes: [] });
    if (drafts.length) {
      throw new Error(`PAPER_PUBLISH=production but drafts remain: ${drafts.join(", ")}`);
    }
  }
  const notes =
    mode === "production" ? content.notes.filter((n) => !n.draft) : content.notes;
  const ctx = {
    mode,
    site: content.timeline.site,
    timeline: content.timeline,
    notes,
    projects: content.projects,
    figuresDir: join(root, "content", "figures"),
    iconsDir: join(root, "content", "icons"),
    buildDate: buildDate.toISOString().slice(0, 10),
  };

  const pages = [
    [join(outDir, "index.html"), homePage(ctx)],
    // Hidden: linked from nowhere, not indexed, not in the sitemap.
    [join(outDir, "fretboard", "index.html"), fretboardPage(ctx)],
    // Without a 404.html, Cloudflare Pages answers every unknown URL with /.
    [join(outDir, "404.html"), notFoundPage(ctx)],
  ];
  for (const note of notes.filter((n) => !n.inline)) {
    pages.push([join(outDir, note.slug, "index.html"), notePage(note, ctx)]);
  }
  for (const project of content.projects) {
    pages.push([join(outDir, project.slug, "index.html"), projectPage(project, ctx)]);
  }
  rmSync(outDir, { recursive: true, force: true });
  for (const [file, html] of pages) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
  }
  return { files: pages.map(([f]) => f), notes, projects: content.projects, site: ctx.site, words: terminalWords({ ...content, notes }) };
}

/** Everything from content/ that the terminal says. */
export function terminalWords({ timeline, terminal, skills, hobbies, notes }) {
  return {
    ...terminal,
    links: timeline.site.links ?? [],
    skills,
    hobbies,
    notes: notes.map((n) => ({
      title: n.title,
      date: n.date,
      summary: n.summary,
      url: n.inline ? `/#note-${n.slug}` : `/${n.slug}/`,
    })),
  };
}

/** The terminal imports its words under this name, so they are part of its script. */
const WORDS = "virtual:content";
const WORDS_ID = `\0${WORDS}`;

/** Cloudflare's _redirects, for an old address that was shared. */
const REDIRECTS = "/recruiter   /   301\n/recruiter/  /   301\n";

export default function paperPlugin() {
  let root;
  let mode;
  let command;
  let result = { files: [], notes: [], projects: [], site: null, words: null };

  return {
    name: "paper",
    enforce: "post",

    config(config, env) {
      root = config.root || process.cwd();
      command = env.command;
      mode = resolveMode();
      result = generate({ root, mode, dev: command === "serve" });
      if (command !== "build") return;
      const input = { matrix: join(root, "matrix", "index.html") };
      for (const file of result.files) {
        // Keyed by path, so no slug can collide with the home page's entry.
        input[`page:${relative(join(root, outName(false)), file)}`] = file;
      }
      return { build: { rolldownOptions: { input } } };
    },

    resolveId: (id) => (id === WORDS ? WORDS_ID : undefined),
    load: (id) => (id === WORDS_ID ? `export default ${JSON.stringify(result.words)};` : undefined),

    configureServer(server) {
      const regenerate = (file) => {
        if (!file.includes(`${root}/content/`) && !file.includes(`${root}/portfolio/`)) return;
        try {
          result = generate({ root, mode, dev: true });
          const words = server.moduleGraph.getModuleById(WORDS_ID);
          if (words) server.moduleGraph.invalidateModule(words);
          server.ws.send({ type: "full-reload" });
        } catch (err) {
          server.config.logger.error(`[paper] ${err.message}`);
        }
      };
      server.watcher.add(join(root, "content"));
      server.watcher.on("change", regenerate);
      server.watcher.on("add", regenerate);
      server.watcher.on("unlink", regenerate);

      // Pages from the site root, and the feed, which only a build writes.
      server.middlewares.use((req, res, next) => {
        const [path, query] = req.url.split("?");
        const out = outName(true);
        if (!existsSync(join(root, out, "index.html"))) {
          result = generate({ root, mode, dev: true });
        }
        if (path.endsWith("/") && existsSync(join(root, out, path, "index.html"))) {
          req.url = `/${out}${path}index.html${query ? `?${query}` : ""}`;
        }
        if (path === "/feed.xml") {
          res.setHeader("Content-Type", "application/rss+xml");
          return res.end(feedXml(result.notes, { site: result.site }));
        }
        next();
      });
    },

    generateBundle(_options, bundle) {
      if (command !== "build") return;
      const emit = (fileName, source) => this.emitFile({ type: "asset", fileName, source });
      emit("_redirects", REDIRECTS);
      emit("feed.xml", feedXml(result.notes, { site: result.site }));
      if (mode !== "preview") {
        emit("sitemap.xml", sitemapXml(result.notes, result.projects));
        emit("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
      }

      // Vite names a page after its path in the repo, so each one moves up to the site root.
      for (const [key, asset] of Object.entries(bundle)) {
        const OUT = outName(false);
        if (!key.startsWith(`${OUT}/`) || !key.endsWith(".html")) continue;
        // Rolldown ignores writes to `bundle`, so the page is emitted again under its new name.
        delete bundle[key];
        emit(key.slice(OUT.length + 1), asset.source);
      }
    },
  };
}
