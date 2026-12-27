/**
 * @file tests/browser/portfolio.browser.js
 * The portfolio: its pages, entries, timeline and fretboard.
 */

import { readFileSync } from "node:fs";
import { expect, test } from "./page.js";

const sitemap = readFileSync(new URL("../../dist/sitemap.xml", import.meta.url), "utf8");
const pages = [...sitemap.matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map(([, path]) => path);

test("every page opens, and fits a narrow phone", async ({ page }) => {
  expect(pages.length).toBeGreaterThan(3);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [...pages, "/fretboard/"]) {
    await page.goto(path);
    await expect(page.locator("h1").first(), path).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test("a drawing too wide for a phone fades out where there is more", async ({ page }) => {
  const drawing = page.locator(".fig-art").first();
  const fade = () => drawing.evaluate((el) => getComputedStyle(el).maskImage);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/nebula/");
  await expect(drawing).toHaveCSS("--before", "0px");
  expect(await fade()).toContain("gradient");
  await drawing.evaluate((el) => el.scrollTo(el.scrollWidth, 0));
  await expect(drawing).toHaveCSS("--after", "0px");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(fade).toBe("none");
});

test("an entry opens in place, and closes again", async ({ page }) => {
  await page.goto("/");
  await page.locator('.lists a[href="#nebula"]').click();
  await expect(page.locator(".detail h3")).toContainText("Nebula");
  await expect(page.locator(".hello")).toBeHidden();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".detail")).toHaveCount(0);
  await expect(page.locator(".hello")).toBeVisible();
});

test("a link to an entry opens the timeline there", async ({ page }) => {
  await page.goto("/#nebula");
  await expect(page.locator("#timeline #nebula")).toBeInViewport();
  await expect(page.locator(".swap input")).toBeChecked();
});

test("the checkbox swaps the lists for the timeline", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#timeline")).toBeHidden();
  await page.locator(".swap input").check();
  await expect(page.locator("#timeline")).toBeVisible();
  await expect(page.locator(".lists")).toBeHidden();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page has the name, the lists and the timeline", async ({ page }) => {
    await page.goto("/");
    for (const part of ["h1", ".lists", "#timeline", "#nebula"]) await expect(page.locator(part), part).toBeVisible();
    await expect(page.locator(".swap")).toBeHidden();
    await expect(page.locator("h1")).toHaveCSS("opacity", "1");
  });
});

test("a note on the fretboard answers the press, not the release", async ({ page }) => {
  await page.goto("/fretboard/");
  const [first, second] = [page.locator(".entry").nth(0), page.locator(".entry").nth(1)];
  const words = page.locator(".detail:visible");
  await first.locator(".note").hover();
  await page.mouse.down();
  await expect(words).toHaveCount(1);
  await page.mouse.up();
  await expect(words).toHaveCount(1); // the click that follows must not close it
  await expect(page.locator(".says")).toBeFocused();
  await second.press("Enter");
  await expect(second).toHaveAttribute("aria-current", "true");
  await expect(first).not.toHaveAttribute("aria-current");
  await second.locator(".note").click();
  await expect(words).toHaveCount(0);
});
