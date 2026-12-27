# Development

How to set up the repo, run the checks, and ship. The two halves of the site have their own guides: [timeline.md](timeline.md) and [matrix.md](matrix.md). What went wrong along the way is in [gotchas.md](gotchas.md).

## Contents

- [Setup](#setup)
- [Commands](#commands)
- [URL map](#url-map)
- [Release modes](#release-modes)
- [Tests](#tests)
- [Deployment](#deployment)
- [Conventions](#conventions)

## Setup

You need Node.js 22.13 or newer, in an even version (22, 24, 26). `.nvmrc` names the one that GitHub and Cloudflare use.

```bash
git clone https://github.com/rvs-23/not-random.git
cd not-random
npm install
npm run dev
```

The dev server serves the home page at http://localhost:5173/ and the terminal at http://localhost:5173/matrix/. What each folder holds is in the [README](../README.md#folders).

## Commands

```bash
npm run dev          # dev server with live reload
npm test             # every test that needs no browser
npm run test:browser # after a build: the site in Chrome's and Safari's engines
npm run lint         # ESLint over all the code
npm run typecheck    # tsc over the files marked // @ts-check, no output
npm run build        # dist/, then tests/check-dist.mjs
npm run preview      # serve dist/ locally
npm run check-links  # after a build: which outside links no longer work
npm run pictures     # after a build: retake the pictures of the site
```

Run `npm run pictures` in every pull request that changes how the site looks. It retakes the pictures in [`docs/images/`](images/) and the two that a chat shows for a shared link, so none of them shows an old site. The script is [`take.mjs`](images/take.mjs). It uses the browser of the [browser tests](#tests); `BROWSER_PATH` points it to another one, such as Brave.

## URL map

| URL | What | Source |
|---|---|---|
| `/` | The home page | Generated from `content/me.md` and `content/entries/` |
| `/<slug>/` | A walkthrough or note | Generated from `content/entries/` or `content/notes/` |
| `/fretboard/` | The entries on a guitar neck. Hidden: `noindex`, linked from nowhere | Generated from the same files as the home page |
| `/matrix/` | The terminal | `matrix/index.html` |
| `/feed.xml` | RSS of the notes | Generated |
| `/sitemap.xml`, `/robots.txt` | The home page, walkthroughs and notes, for search engines. Not in preview | Generated |
| `/404.html` | Served for any unknown URL | Generated |
| `/recruiter` | Redirects to `/` | `_redirects`, generated |

[`public/_headers`](../public/_headers) sets what Cloudflare sends with every file: the security policy, and how long a browser may keep a copy. The policy allows only this site's own scripts, so an inline script, or one from elsewhere, won't run.

## Release modes

The whole site is always built. The variable `PAPER_PUBLISH` only decides how unfinished copy is treated, as in `PAPER_PUBLISH=preview npm run build`.

| Value | Drafts | Indexing | Use it for |
|---|---|---|---|
| unset | Shown, tagged "in review" | Indexed, with a sitemap | The live site while copy is still being reviewed |
| `preview` | Shown, tagged "in review" | `noindex` and a banner on every page but the terminal | Pull-request previews |
| `production` | Fail the build, by name. Draft notes are left out instead | Indexed, with a sitemap | The live site once every draft flag is cleared |

Any other value fails the build. `npm run dev` follows the same variable. After every build, [`tests/check-dist.mjs`](../tests/check-dist.mjs) confirms that `dist/` is whole: a home page, a page for every walkthrough, no orphan pages, no dead internal links, no script the security policy would block, the picture for shared links, a valid feed, a home page that is `noindex` in preview and only there, no draft tag in production, and the terminal at `/matrix/`.

## Tests

`npm test` runs these, and needs no browser:

| File | What it covers |
|---|---|
| [`tests/paper.test.js`](../tests/paper.test.js) | Content validation, the Markdown rules, the release modes (on a small draft-free fixture site), chapters and year rows, and that the fretboard stays hidden |
| [`tests/contract.test.js`](../tests/contract.test.js) | Whether the terminal's parts agree: commands with help, man pages and the functions they call, `rain.json` with its rules, themes with their CSS, icons, Tab completion |
| [`tests/rain.test.js`](../tests/rain.test.js) | The rain: its clock, the extras that change how it is drawn, the memory its pictures take, and wallpapers |
| [`tests/sound.test.js`](../tests/sound.test.js) | The sound of the rain: which streams sing, when, and that every preset has a voice |
| [`tests/terminal.test.js`](../tests/terminal.test.js) | The terminal's hidden scenes, keys, Tab and history |
| [`tests/docs.test.js`](../tests/docs.test.js) | That every link in these docs leads somewhere, and that the code quoted in the book is the site's |
| [`tests/commands.test.js`](../tests/commands.test.js) | What the commands answer to good and bad input, and what they keep for the next visit |

The tests render the real `content/` folder, so an invalid entry fails `npm test` as well as the build.

`npm run test:browser` opens the built site in two browsers: an entry, the timeline, a note on the fretboard, a few commands, a link that runs one, the torch, a wallpaper, a narrow phone, and both pages without JavaScript. It adds the security policy from `public/_headers`, and any error on a page fails the test. Build without `preview` first, because the tests read the sitemap. The first time, run `npx playwright install chromium webkit` to get the browsers. The tests are in [`tests/browser/`](../tests/browser/).

GitHub runs all of this on every pull request and on `main`: lint, type check, `npm test`, the build and the browser tests in Chrome's engine ([checks.yml](../.github/workflows/checks.yml)). Its Linux machines have no graphics chip, and Safari's engine draws the rain too slowly there. So run `npm run test:browser` on a Mac before a pull request. `main` only takes a pull request whose `checks` job passed, so a new name for that job must also go into the branch's rules on GitHub. Code scanning runs there too, set up in GitHub's settings, not in a file. What only a person can judge is in [manual-tests.md](manual-tests.md).

## Deployment

Cloudflare Pages runs `npm run build` and serves `dist/`: the live site from `main`, and a preview for every pull request. Nothing is pushed straight to `main`. `PAPER_PUBLISH` is set in Cloudflare, once for each:

- **Production environment:** unset, so unfinished entries ship with an "in review" tag. Once every draft flag in `content/` is cleared, set it to `production`, so a stray draft can never ship.
- **Preview environment:** optionally `preview`, so preview links stay out of search engines.

## Conventions

- **Plain JavaScript with JSDoc types.** `npm run typecheck` checks the files that begin with `// @ts-check`. There is nothing to compile.
- **No runtime dependencies.** A new package may only help to build or test the site.
- **Comments say why.** They explain a decision or a constraint, not what the next line does.
