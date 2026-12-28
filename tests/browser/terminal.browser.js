/**
 * @file tests/browser/terminal.browser.js
 * The terminal: its rain, a few commands, a wallpaper, and a phone.
 */

import { readFileSync } from "node:fs";
import { devices } from "@playwright/test";
import { expect, test } from "./page.js";

const output = (page) => page.locator("#terminal-output");

async function open(page) {
  await page.goto("/matrix/");
  await expect(page.locator("#loading-screen")).toHaveClass(/hidden/);
}

async function type(page, command) {
  await page.locator("#command-input").fill(command);
  await page.locator("#command-input").press("Enter");
}

/** The rain as a small picture, to compare with another. */
const rain = (page) => page.locator("#matrix-canvas").evaluate((canvas) => canvas.toDataURL("image/jpeg", 0.3));

/** How bright the rain is in a square around `x`, `y`, 0 to 255. */
const light = (page, x, y) =>
  page.locator("#matrix-canvas").evaluate(
    (canvas, [x, y]) => {
      const small = document.createElement("canvas");
      small.width = small.height = 40;
      const ctx = small.getContext("2d");
      const dpr = canvas.width / canvas.clientWidth;
      ctx.drawImage(canvas, (x - 80) * dpr, (y - 80) * dpr, 160 * dpr, 160 * dpr, 0, 0, 40, 40);
      const { data } = ctx.getImageData(0, 0, 40, 40);
      return data.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0) / (40 * 40 * 3);
    },
    [x, y],
  );

test("`rain startempty` starts the next visit with one drop, and fills the screen", async ({ page }) => {
  await open(page);
  await type(page, "rain startempty on");
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.reload();
  await expect(page.locator("#loading-screen")).toHaveClass(/hidden/);
  const brightness = () =>
    page.locator("#matrix-canvas").evaluate((canvas) => {
      const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      let sum = 0;
      for (let i = 1; i < data.length; i += 4) sum += data[i];
      return sum / (data.length / 4);
    });
  await page.clock.runFor(700);
  const early = await brightness();
  await page.clock.runFor(7500);
  expect(await brightness()).toBeGreaterThan(early * 10);
});

test("the rain waits for a slow stylesheet", async ({ page }) => {
  await page.route("**/*.css", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  const look = () => page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).visibility]);
  await page.goto("/matrix/?theme=inferno", { waitUntil: "commit" });
  await page.waitForSelector("#contentContainer", { state: "attached" });
  expect(await look(), "a black page until then").toEqual(["rgb(0, 0, 0)", "hidden"]);
  await expect(page.locator("#loading-screen")).toHaveClass(/hidden/);
  expect(await look(), "then the theme's background").toEqual(["rgba(0, 0, 0, 0)", "visible"]);
  const { red, green } = await page.locator("#matrix-canvas").evaluate((canvas) => {
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    const sum = { red: 0, green: 0 };
    for (let i = 0; i < data.length; i += 4) {
      sum.red += data[i];
      sum.green += data[i + 1];
    }
    return sum;
  });
  expect(red, "else the script ran first, and the rain is green").toBeGreaterThan(green);
});

test("the terminal still starts if the stylesheet fails", async ({ browser }) => {
  const page = await browser.newPage(); // the usual one takes the failed file for an error
  await page.addInitScript(() => delete window.AudioContext);
  await page.route("**/*.css", (route) => route.abort());
  await open(page);
  await type(page, "whoami");
  await expect(output(page)).toContainText("whoami");
  await expect(page.locator("#terminal-output")).toBeVisible();
  await page.close();
});

test("nothing is fixed to the screen, or Safari's bars keep the old theme's colour", async ({ page }) => {
  await open(page);
  const fixed = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("body, body *")]
        .filter((el) => [null, "::before", "::after"].some((part) => getComputedStyle(el, part).position === "fixed"))
        .map((el) => el.id || el.className),
    );
  expect(await fixed()).toEqual([]);
  await page.evaluate(() => document.body.classList.add("crt-mode", "redpill-flash"));
  expect(await fixed()).toEqual([]);
});

test("a screen reader finds the heading, the terminal and the input", async ({ page }) => {
  await open(page);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(main.getByRole("log", { name: "Terminal output" })).toBeVisible();
  await expect(main.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();
});

test("the rain falls, and a command answers", async ({ page }) => {
  await open(page);
  const before = await rain(page);
  await expect.poll(() => rain(page)).not.toBe(before);
  await type(page, "help");
  await expect(output(page)).toContainText("whoami");
});

test("the rain carries on when the page comes back, announced or not", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const still = await rain(page);
  await page.waitForTimeout(1200);
  expect(await rain(page)).toBe(still);
  await page.evaluate(() => delete document.hidden);
  await expect.poll(() => rain(page)).not.toBe(still);
});

test("a link can run a harmless command, and nothing else", async ({ page }) => {
  const last = output(page).locator("> :last-child");
  await page.goto("/?cmd=skills"); // the old address, still shared
  await expect(page).toHaveURL("/matrix/?cmd=skills");
  await expect(output(page)).toContainText("Software Engineering");
  for (const refused of ["reset", "hide", "toggleterm", "constructor", "<img src=x>"]) {
    await page.goto(`/matrix/?cmd=${encodeURIComponent(refused)}`);
    await expect(page.locator("#loading-screen")).toHaveClass(/hidden/);
    await page.waitForTimeout(700); // a command would have run by now
    await expect(last, refused).toContainText("Type 'help' for commands.");
    await expect(page.locator(".content-container"), refused).toBeVisible();
  }
});

test("a shared link shows its rain, and leaves the visitor's own alone", async ({ page }) => {
  await open(page);
  await type(page, "theme crimson");
  await page.goto("/matrix/?theme=amber&preset=storm");
  await expect(page.locator("#loading-screen")).toHaveClass(/hidden/);
  await expect(page.locator("body")).toHaveClass(/theme-amber/);
  await expect(output(page)).toContainText("Someone shared this rain with you.");
  await type(page, "share");
  await expect(output(page).locator("a").last()).toHaveAttribute("href", /\/matrix\/\?theme=amber&preset=storm$/);
  await open(page);
  await expect(page.locator("body")).toHaveClass(/theme-crimson/);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page says so, and shows no empty terminal", async ({ page }) => {
    await page.goto("/matrix/");
    await expect(page.locator(".noscript-fallback")).toBeVisible();
    for (const part of ["#loading-screen", "#contentContainer", ".minimal-nav"]) await expect(page.locator(part), part).toBeHidden();
  });
});

test("text can be selected and copied", async ({ page }) => {
  await open(page);
  await type(page, "whoami");
  await output(page).getByText("Identity").first().click({ clickCount: 3 });
  expect(await page.evaluate(() => String(window.getSelection()))).toContain("Identity");
});

test("the torch lights the rain around the pointer only", async ({ page }) => {
  await open(page);
  await type(page, "rain torch");
  const { height } = page.viewportSize();
  await page.mouse.move(100, height / 2, { steps: 5 });
  await expect.poll(() => light(page, 100, height / 2)).toBeGreaterThan(5);
  await page.mouse.move(page.viewportSize().width - 100, height / 2, { steps: 5 });
  await expect.poll(() => light(page, 100, height / 2)).toBeLessThan(2);
});

test("a wallpaper is saved at the size that was asked for", async ({ page }) => {
  await open(page);
  await type(page, "wallpaper 1280x720");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save PNG" }).click();
  const png = readFileSync(await (await download).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1280, 720]);
});

test("a wallpaper can be made while a new font is still loading", async ({ page }) => {
  await page.route("**/matrix-resurrection*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue().catch(() => {}); // the test may be over by then
  });
  await open(page);
  for (const line of ["rain font combined", "rain preset comet", "wallpaper 1280x720"]) await type(page, line);
  const brightest = await page.locator(".wallpaper canvas").evaluate((canvas) =>
    canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.reduce((most, value, i) => (i % 4 === 1 ? Math.max(most, value) : most), 0),
  );
  expect(brightest).toBeGreaterThan(100);
});

test("with less motion the rain stands still, until asked", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const still = await rain(page);
  await page.waitForTimeout(500);
  expect(await rain(page)).toBe(still);
  await page.getByRole("button", { name: "Start the rain" }).click();
  await expect.poll(() => rain(page)).not.toBe(still);
  await type(page, "reset"); // must not stop it again
  await expect(output(page).locator("> :last-child")).toHaveText("Everything is back to the defaults.");
  const falling = await rain(page);
  await expect.poll(() => rain(page)).not.toBe(falling);
  await open(page);
  await expect(output(page)).not.toContainText("standing still");
});

test.describe("on a phone", () => {
  const { viewport, userAgent, hasTouch, deviceScaleFactor } = devices["iPhone SE"];
  test.use({ viewport, userAgent, hasTouch, deviceScaleFactor });

  test("a tap on the faint letters finishes the word", async ({ page }) => {
    await open(page);
    await page.locator("#command-input").tap();
    await page.keyboard.type("hob");
    await page.locator("#command-ghost").tap();
    await expect(page.locator("#command-input")).toBeFocused();
    await page.keyboard.type("!");
    await expect(page.locator("#command-input")).toHaveValue("hobbies!");
    await expect(page.locator("#command-ghost")).toBeHidden();
  });

  test("the terminal fits, and the keyboard stays closed", async ({ page }) => {
    await open(page);
    const box = await page.locator(".content-container").boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    await page.locator("#command-chips .command-chip").first().tap();
    await expect(page.locator("#command-input")).not.toBeFocused();
    await page.locator("#command-input").tap();
    await expect(page.locator("#command-input")).toBeFocused();
  });
});
