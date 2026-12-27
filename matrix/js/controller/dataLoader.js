// @ts-check
/**
 * @file matrix/js/controller/dataLoader.js
 * Fetches the JSON files the terminal reads.
 */

import * as config from "../config/index.js";

/** The page opens without a file that takes longer than this. */
const TIMEOUT_MS = 5000;
const get = (/** @type {string} */ url) => {
  const abort = new AbortController(); // AbortSignal.timeout() needs iOS 16
  setTimeout(() => abort.abort(), TIMEOUT_MS);
  return fetch(url, { signal: abort.signal });
};

/** Null if the file can't be had. The page opens without it, so the reason only goes to the console. */
async function fetchJson(url, fileNameForError) {
  try {
    const response = await get(url);
    if (!response.ok) {
      if (fileNameForError.includes("rain.json")) {
        console.error(
          `CRITICAL ERROR: Failed to fetch ${fileNameForError}: ${response.status} ${response.statusText}. Rain presets and default rain configuration will be missing or incorrect. This will affect the 'rain' command and rain appearance.`,
        );
      } else {
        console.warn(
          `Warning: Failed to fetch ${fileNameForError}: ${response.status} ${response.statusText}. Some features might not work as expected.`,
        );
      }
      return null;
    }
    try {
      const jsonData = await response.json();
      return jsonData;
    } catch (e) {
      if (fileNameForError.includes("rain.json")) {
        console.error(
          `CRITICAL ERROR: Invalid JSON in ${fileNameForError}: ${e.message}. Rain presets and defaults will be affected.`,
        );
      } else {
        console.warn(
          `Warning: Invalid JSON in ${fileNameForError}: ${e.message}. Please check the file.`,
        );
      }
      return null;
    }
  } catch (error) {
    if (fileNameForError.includes("rain.json")) {
      console.error(
        `CRITICAL ERROR: Network error fetching ${fileNameForError}: ${error.message}. Rain presets and defaults will be affected.`,
      );
    } else {
      console.warn(
        `Warning: Error fetching ${fileNameForError}: ${error.message}.`,
      );
    }
    return null;
  }
}

/**
 * What the portfolio has to offer, or null. A missing file can come back as a page, so the type is checked.
 * @returns {Promise<{about: string, notes: {title: string, date: string, summary: string, url: string}[]} | null>}
 */
async function fetchPaperIndex(url) {
  try {
    const res = await get(url);
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return null;
    const data = await res.json();
    return typeof data?.about === "string" && Array.isArray(data.notes) ? data : null;
  } catch {
    return null;
  }
}

/** Never rejects: a file that failed is {}, and `paperIndex` is null. */
export async function loadAllData() {
  const baseUrl = import.meta.env.BASE_URL;
  const [rainConfig, skillsAsset, hobbiesAsset, manPagesAsset, paperIndex] =
    await Promise.all([
      fetchJson(`${baseUrl}config/rain.json`, "rain.json (public)"),
      fetchJson(`${baseUrl}config/content/skills.json`, "skills.json (public)"),
      fetchJson(
        `${baseUrl}config/content/hobbies.json`,
        "hobbies.json (public)",
      ),
      fetchJson(
        `${baseUrl}config/content/manPages.json`,
        "manPages.json (public)",
      ),
      fetchPaperIndex(`${baseUrl}config/content/paper.json`),
    ]);

  return {
    config,
    rainConfig: rainConfig || {},
    skillsData: skillsAsset || {},
    hobbiesData: hobbiesAsset || {},
    manPages: manPagesAsset || {},
    paperIndex,
  };
}
