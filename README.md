# not-random

rvs23 is not random. This is my personal site, [rvs23.dev](https://rvs23.dev/): work, study and projects, with walkthroughs for the projects worth explaining.

![The home page: the name Rishav Sharma spelled in a field of katakana and digits, with work, study and projects listed by chapter below](docs/images/home.png)

The name is spelled by a field of random characters. None of them ever moves; each one only gets darker or paler as light falls down the columns. Point at anything on the page and the field spells that instead.

Below it, everything is grouped by chapter: each job or degree, with the pet projects from that time. Click a line to read more, or tick **Timeline** to see it all year by year. A project with more to say links to a walkthrough, a page of its own with hand-drawn figures.

Behind another door, at `/matrix/`, the same person is a command line over the digital rain.

## Architecture

The portfolio and the terminal share one repo, one build and one deploy, but no page code.

```mermaid
flowchart LR
    content["<b>content/</b><br/>timeline and<br/>walkthroughs"] --> portfolio["<b>portfolio/</b><br/>writes the pages"]
    matrix["<b>matrix/</b><br/>the terminal"] --> vite
    portfolio --> vite["<b>Vite</b><br/>bundles both,<br/>then a last check"]
    vite --> host["<b>Cloudflare</b><br/>serves the files<br/>at rvs23.dev"]
```

Each half has a diagram of its own: [how a page is made](docs/timeline.md#at-a-glance), and [how the terminal works](docs/matrix.md#at-a-glance).

- **Only files.** No server and no database, so there is nothing to keep running.
- **No framework, and no runtime dependencies.** Everything in `package.json` is for building and testing.
- **The portfolio is finished at build time.** Its scripts only add to a page that already reads from top to bottom.
- **Mistakes stop the build.** A wrong field, a dead internal link or a missing page is named, and nothing ships.
- **Nothing is loaded from elsewhere,** except Cloudflare's visitor count. A security policy blocks the rest.
- **The words live in one place.** Both halves are built from `content/`: Markdown for the pages, YAML for the terminal's lists.

## Run it

You need Node.js 22.13 or newer, in an even version (22, 24, 26).

```bash
npm install
npm run dev      # http://localhost:5173/ and http://localhost:5173/matrix/
npm test         # everything that needs no browser
npm run build    # writes dist/, then checks it
```

Every change is a pull request. GitHub lints, type-checks, tests and builds it, and Cloudflare gives it a preview of its own. Merging to `main` puts it live.

## Folders

| Folder | What is in it |
|---|---|
| `content/` | What the portfolio says |
| `portfolio/` | The code that turns it into pages. `client/` is the little that runs in the browser |
| `matrix/` | The terminal, whole: page, code, styles |
| `public/` | Files served as they are: preview pictures, security headers, the terminal's settings |
| `tests/` | Tests, and the check that ends every build |
| `docs/` | The pages below |

## Docs

| Read | When you want to |
|---|---|
| [timeline.md](docs/timeline.md) | Add an entry, write a walkthrough, draw a figure, or see how a page is made |
| [matrix.md](docs/matrix.md) | Use or change the terminal: commands, themes, the rain |
| [development.md](docs/development.md) | Set up, test, release and deploy |
| [gotchas.md](docs/gotchas.md) | Know what went wrong before, and how it was fixed |
| [manual-tests.md](docs/manual-tests.md) | Look the site over before a release |
| [The primer](docs/primer/01-the-page-and-its-skin.md) | Learn how the terminal works, from scratch |

Licensed under the [MIT License](LICENSE). Fonts and icons keep their own licences, beside the files.
