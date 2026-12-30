/**
 * @file docs/images/take.mjs
 * Retakes every picture of the site from the last build: `npm run pictures`.
 * The same site gives the same pictures, so git shows which ones changed. (The
 * frosted glass in terminal.jpg can differ by a shade that nobody sees.)
 */

import { chromium } from "@playwright/test";
import { preview } from "vite";

const PORT = 4391;

/** The home page's name and motto alone, large enough for the small card in a chat. */
const CARD = `
  .links, .swap, .lists, .tl, footer, .draft-tag, .skip, .hello :not(.motto) { display: none !important; }
  .home main { max-width: none; padding: 52px 60px 0; }
  .field { height: 414px !important; margin: 0 !important; }
  .says { margin-top: 34px !important; }
  .motto { font-size: 50px !important; }
  body::after { content: "rvs23.dev"; position: absolute; right: 62px; bottom: 52px; font-size: 27px; color: var(--quiet); }
`;

/** A page where chance always starts from the same seed, and time only passes in `pass`. */
async function open(browser, path, { width, height, scale = 1 }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.addInitScript(() => {
    let seed = 23;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  });
  await page.clock.pauseAt(1000);
  await page.goto(`http://localhost:${PORT}${path}`);
  return page;
}

/** The browser tells a page about sizes and visibility in real time, so that has to arrive first. */
async function pass(page, ms) {
  await page.waitForTimeout(500);
  await page.clock.runFor(ms);
}

async function home(browser, size) {
  const page = await open(browser, "/", size);
  await page.waitForSelector(".is-drawn");
  return page;
}

async function terminal(browser, size) {
  const page = await open(browser, "/matrix/", size);
  await page.waitForSelector("#loading-screen.hidden", { state: "attached" });
  await pass(page, 4000);
  return page;
}

async function run(page, command) {
  await page.fill("#command-input", command);
  await page.press("#command-input", "Enter");
  await pass(page, 1500);
}

const shoot = (page, options) => page.screenshot({ animations: "disabled", ...options });

const PICTURES = {
  async "docs/images/home.png"(browser, path) {
    const page = await home(browser, { width: 1440, height: 870, scale: 1.5 }); // down to the footer, which has a date
    await pass(page, 6000);
    await shoot(page, { path });
  },

  async "docs/images/terminal.jpg"(browser, path) {
    const page = await terminal(browser, { width: 1440, height: 900 });
    await run(page, "skilltree se");
    await shoot(page, { path, quality: 88 });
  },

  async "docs/images/rain.png"(browser, path) {
    const page = await terminal(browser, { width: 1400, height: 787 });
    await run(page, "wallpaper 1400x787 #rain");
    const [file] = await Promise.all([page.waitForEvent("download"), page.click('[data-do="save"]')]);
    await file.saveAs(path);
  },

  // The next two are what a chat shows for a shared link.
  async "public/og.png"(browser, path) {
    const page = await home(browser, { width: 1200, height: 630 });
    await page.addStyleTag({ content: CARD }); // the field gets wider, so the name is drawn again
    await pass(page, 6000);
    await shoot(page, { path });
  },

  async "public/favicon/matrix-preview.jpg"(browser, path) {
    await shoot(await terminal(browser, { width: 1200, height: 630 }), { path, quality: 88 });
  },
};

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: "warn" });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  args: ["--mute-audio", "--disable-features=BraveFarbling"], // Brave blurs canvases a little, against tracking
});
try {
  await Promise.all(Object.entries(PICTURES).map(([path, take]) => take(browser, path)));
  process.stdout.write(`${Object.keys(PICTURES).join("\n")}\n`);
} finally {
  await browser.close();
  await server.close();
}
