# The portfolio

The pages at `/`, `/<slug>/` and `/fretboard/`: what they show, how to change what they say, and how they are generated. To understand it from scratch, read [the book](primer/README.md). For setup and deployment see [development.md](development.md), and for what went wrong along the way, [gotchas.md](gotchas.md).

## Contents

- [At a glance](#at-a-glance)
- [Add or change an entry](#add-or-change-an-entry)
- [Entry fields](#entry-fields)
- [Write a walkthrough](#write-a-walkthrough)
- [The Markdown it accepts](#the-markdown-it-accepts)
- [Figures](#figures)
- [Notes](#notes)
- [Drafts](#drafts)
- [How a page is generated](#how-a-page-is-generated)
- [Colours and fonts](#colours-and-fonts)
- [Where to change what](#where-to-change-what)

## At a glance

The home page shows the same entries two ways.

- **Signal,** the default: the name in a field of characters, then a list per *chapter*. Clicking a line opens the entry in place.
- **The timeline,** behind the Timeline checkbox: a line of years with work on the left, projects and learning on the right.

Chapters are worked out from the data; there is no list of employers in the code:

1. A chapter is an organisation that has a job or a degree. The one that ended last comes first.
2. Entries with the same `org` belong to it.
3. Everything else goes under "Pet projects" in the latest chapter that had begun by then.
4. A chapter that ran wholly inside another, like a part-time job during a degree, takes no pet projects.

`/fretboard/` shows the entries on a guitar neck. It is hidden on purpose: no page links to it, and it is `noindex` and absent from the sitemap.

Everything comes from files in `content/`. The code in `portfolio/` reads them, validates them, and writes static HTML during the Vite build. The code in `portfolio/client/` runs in the browser and only adds to that HTML: without it, the home page shows the name as text, the lists, and the timeline below them.

| Address | Shows |
|---|---|
| `/` | The lists |
| `/#timeline` | The timeline |
| `/#nebula` | The timeline, at that entry |

```mermaid
flowchart LR
    me["content/me.md"] --> load["Load and validate<br/>(content.js)"]
    md["content/entries/&lt;chapter&gt;/*.md<br/>content/notes/*.md"] --> load
    load --> render["Render HTML<br/>(templates.js, markdown.js)"]
    render --> out[".generated/build/ (generated)"]
    out --> vite["Vite build"]
    vite --> dist["dist/index.html<br/>dist/&lt;slug&gt;/index.html"]
```

## Add or change an entry

Every dated thing is one file in [`content/entries/`](../content/entries/): its facts at the top, in YAML between two `---` lines. The page sorts by `start`.

The folders are the chapters of the home page: a job or a degree, with what else began in that time. The page works the chapters out from the dates, and `npm test` fails if a file sits in another folder than its chapter.

```markdown
---
title: Hisaab, a finances tracker
kind: project
start: 2026-06
label: Pet project
icon: coins
skills: [Python, Streamlit, pytest]
repo: https://github.com/rvs-23/hisaab-tracker
summary: >-
  A local app for two people that replaced a finance spreadsheet and answers one
  question: did we invest what the plan said this year?
draft: true
---
```

- **The file's name is the entry's id,** and its anchor on the page: `nebula.md` is `/#nebula`. `main`, `timeline`, `colophon` and `note-…` are taken.
- **`>-` means that text follows,** indented, on as many lines as you like. It may hold colons and quotes, which YAML would trip over on a plain line.

Save the file and the dev server reloads the page. A mistake (a missing field, a misspelt key, a logo that does not exist) stops the build, with a list of every mistake in every file. The dev server prints the same list in its terminal, and keeps showing the last good page.

The header comes from [`content/me.md`](../content/me.md): `name`, `motto`, `links`, `description` (for search engines) and `dek` (a line of titles, used by the RSS feed). The text below its facts is the intro.

## Entry fields

| Field | Required | What it is |
|---|---|---|
| `kind` | yes | `work`, `study`, `project` or `writing`. A job or a degree is a main event: it makes a chapter, and gets a larger title and its skills in the timeline. |
| `start` | yes | `YYYY` or `YYYY-MM`. Decides the order, the chapter and the year. |
| `end` | no | `YYYY`, `YYYY-MM` or `present`, not before `start`. Shown as "Oct 2022 – Aug 2025". Something still `present` sits in the newest year. |
| `label` | yes | Who or what it was for: an organisation, or "Pet project". |
| `org` | no | The organisation it belongs to, when the label says more or less than that. Defaults to the label up to " · ". |
| `title` | yes | The entry's name. |
| `summary` | yes | One line. |
| `subtitle` | no | The line under the title on the entry's own page. Without it, that page shows the summary. |
| `logo` | no | A file in `content/logos/`: an `.svg`, or else a `.webp` or `.png` of 144 pixels. Say where it comes from in `SOURCES.txt`. Shown beside the entry. |
| `icon` | no | A file in `content/icons/`, named without `.svg`. Used when there is no logo. |
| `skills` | no | A list. Shown for jobs and degrees, and on the walkthrough page. Some have an icon, from the list in [`icons.js`](../portfolio/icons.js). |
| `walkthrough` | no | An `https://` article elsewhere. For a page on this site, [write it below the facts](#write-a-walkthrough). |
| `repo` | no | An `https://` link, shown as "Code". The title links here when there is no walkthrough. |
| `thumb` | no | A small figure in the timeline: a file in `content/figures/`, or a `type: pipeline` with a list of two `steps` or more. |
| `tag` | no | A boxed word before the label, such as `Explainer`. |
| `draft` | no | `true` while the wording is not final. See [Drafts](#drafts). |

## Write a walkthrough

Write it in Markdown below an entry's facts. The text makes a page of its own at `/<file name>/`, and the entry links to it. An entry without text has no page.

```markdown
---
title: Nebula, a retrieval assistant
...
---

## The problem

To price a risk, an underwriter reads about the company behind it.
```

The name may not be an address the site already uses (`matrix`, `assets`, `config` and a few others).

## The Markdown it accepts

Standard Markdown with tables and footnotes, plus a small set of extras. What is not allowed is below the table: the build stops at the first one, with the file and line. Marks from other tools, such as `==highlight==`, appear as you typed them.

| You write | You get |
|---|---|
| `:::margin{label="RAG"}` … `:::` | A note in the margin, with a bold lead-in term |
| `:::note`, `:::tip`, `:::warning` | A ruled callout |
| `:::epigraph` | A large italic quotation |
| `[RAG]{.smallcaps}` | Small capitals |
| `![Caption](../../figures/rain.svg)` alone in a paragraph | A numbered figure with the SVG inlined. The path starts at the file, so GitHub shows it too |
| A `mermaid` block with a `flowchart` that doesn't branch | A pipeline figure in the page's own style. A line `%% caption: …` in it becomes the caption |

Not allowed: raw HTML, unknown `:::` blocks, images that are not an SVG in `content/figures/`, images inside a sentence, and links that are not `http(s)`, `mailto:`, `#anchor` or root-relative. On a walkthrough or a note with its own page, each heading can be linked to by its words: `## How it works` is `#how-it-works`.

## Figures

Figures are hand-written SVG files in `content/figures/`, inlined into the page so they take the page's ink colour and can animate.

- Use `stroke="currentColor"` and no fills, so the figure follows the page's ink.
- Give a path `class="d"` and `pathLength="1"` to have it draw itself in when it scrolls into view. Readers who ask for reduced motion see it complete.
- `class="soft"` draws a stroke in the grey of thin lines; `class="fill"` fills a shape with ink.
- Text inside a figure uses `class="fig-label"` (mono) or `class="fig-note"` (italic).

## Notes

A note is a dated piece of writing in `content/notes/YYYY-MM-DD-<slug>.md`, with `title`, `date` (the one in the file name) and `summary` as its facts. It joins the entries as writing, gets a page at `/<slug>/`, and appears in the RSS feed at `/feed.xml`. Two options:

- `inline: true` keeps a short note on the home page, in the timeline, with no page of its own.
- `source: docs/<file>.md` borrows the body from another Markdown file in the repo, so a document is written once. The [rules above](#the-markdown-it-accepts) hold for that file too, so it can't have PNG pictures or links to other files.

There are no notes yet; the first one makes the folder.

## Drafts

Mark anything unfinished with `draft: true`: an entry with its walkthrough, a note, or `me.md` for the header.

- By default a draft is published with a dashed "in review" tag beside it.
- With `PAPER_PUBLISH=production`, a draft entry or header fails the build and is named in the error. Draft notes are left out instead.

[development.md](development.md#release-modes) has all the release modes, and when to use each.

## How a page is generated

[`portfolio/vite-plugin.js`](../portfolio/vite-plugin.js) runs the first three steps at the start of every dev and build run, and the last one during a build.

1. **Load and validate.** [`content.js`](../portfolio/content.js) reads `me.md`, the entries and the notes, checks every field, and lists the mistakes of all files at once.
2. **Render.** [`home.js`](../portfolio/home.js), [`fretboard.js`](../portfolio/fretboard.js) and [`templates.js`](../portfolio/templates.js) build the pages as template strings, from the pieces in [`parts.js`](../portfolio/parts.js). [`timeview.js`](../portfolio/timeview.js) works out the chapters and year rows. [`markdown.js`](../portfolio/markdown.js) turns Markdown into HTML through unified, remark and rehype; [`figures.js`](../portfolio/figures.js) draws pipeline figures. [`look.js`](../portfolio/look.js) puts the colours in the head of every page.
3. **Write.** The plugin writes the pages, and a `404.html`, to `.generated/build/` at the repo root (`.generated/dev/` for the dev server, so a build never disturbs a running one). Git ignores both folders. Each run wipes its own first, so a deleted page cannot linger.
4. **Bundle.** The plugin hands the pages to Vite, which puts a fingerprint in the name of each CSS, script, font and logo file. Then the plugin moves each page to the site root and adds `feed.xml`, `_redirects` and, except in preview, `sitemap.xml` and `robots.txt`.

In dev, the plugin answers `/` and `/<slug>/` with the files in `.generated/dev/`, and writes them again when anything in `content/` or `portfolio/` changes.

## Colours and fonts

The pages use my design system. It is packed in `vendor/` and installed like any other package, for the build only.

- **Colours** go by their job: `var(--ink)` for text, `var(--quiet)` for dates, `var(--link)` for links inside text. A stylesheet or script never holds a colour itself, and a test makes sure of it. Drawings use the page's ink, and other people's logos keep their own colours.
- **Fonts:** Anek Latin for words, Spectral for dates and figure numbers, Google Sans Code for code. The field of characters uses M PLUS 1 Code and M PLUS 1p, and the fretboard Jost. Each file is cut down to the characters the site needs.
- **A new version of the design system:** put its file in `vendor/`, run `npm install -D ./vendor/<file>`, and delete the old one.

The terminal has its own colours and fonts, and takes nothing from here.

## Where to change what

| To change | Edit |
|---|---|
| What an entry or its walkthrough says | `content/entries/<chapter>/<name>.md` |
| The header and the links | `content/me.md` |
| How chapters and years are worked out | `portfolio/timeview.js` |
| The HTML of the home page, or of the fretboard | `portfolio/home.js`, `portfolio/fretboard.js` |
| Links, dates, tags, tools | `portfolio/parts.js` |
| Which skill has an icon | `portfolio/icons.js`, and the SVG in `content/icons/` |
| Colours | Nothing here: they come from the design system, see [below](#colours-and-fonts). `portfolio/look.js` lists the ones in use |
| Fonts, text sizes, walkthrough pages | `portfolio/paper.css`, and the font files in `portfolio/fonts/` |
| How the home page or the fretboard looks | `portfolio/home.css`, `portfolio/fretboard.css` |
| The field of characters, the falling light | `portfolio/client/signal.js`, `line.js`, `light.js` |
| The Pause button | `portfolio/client/pause.js` |
| The picture shown for shared links | Nothing by hand: `npm run pictures` makes `public/og.png` from the home page |
| A rule about what content is valid | `portfolio/content.js`, with a test in `tests/paper.test.js` |
