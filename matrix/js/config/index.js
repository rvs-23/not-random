// @ts-check
/**
 * @file matrix/js/config/index.js
 * What the terminal offers and how it is laid out: commands, themes, sizes and
 * limits. What it says about Rv comes from content/.
 */

import words from "virtual:content"; // Rv's words, from content/ in the repo

export const { skills, hobbies, notes, phrases, welcome } = words;

export const user = {
  name: words.name,
  title: words.title,
  bio: words.bio,
  focus: words.focus,
  links: words.links,
  cvLink: words.links.find(({ icon }) => icon === "cv")?.href,
};

export const terminal = {
  initialOpacity: 0.55,
  konamiCodeSequence: [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "b",
    "a",
  ],
  fontSizes: {
    small: "10.5px",
    default: "12.5px",
    large: "15px",
    minPx: 7,
    maxPx: 28,
  },
};

export const loader = {
  messages: words.loading,
  matrixChars:
    "アァカサタナハマヤャラワガザダバパイィキシチニヒミリヰギジヂビピウゥクスツヌフムユュルグズブヅプエェケセテネヘメレヱゲゼデベペオォコソトノホモヨョロヲゴゾドボポヴッンFUKZVRC0123456789!?@#$%^&*()[]{};:'\"<>,./\\|",
};

export const contact = {
  title: "CONTACT CHANNELS",
};

export const download = {
  cv: {
    userConfigKey: "cvLink",
    placeholder: "path/to/your/resume.pdf",
    filenameTemplate: "{{userName}}_CV.pdf",
    gDriveRegex: "https://drive\\.google\\.com/file/d/([a-zA-Z0-9_-]+)/",
  },
  messages: {
    not_configured: "CV link not configured or is a placeholder.",
    preparing: "Attempting to prepare CV for viewing/download...",
    gdrive_format: "Using Google Drive direct download link format.",
    direct_link: "Using provided link directly. Behavior depends on link type.",
    popup_blocked:
      "If your browser blocked the pop-up or download didn't start, check your browser settings. You can also use the CV link in the navigation bar.",
    usage: "Usage: download cv",
  },
};

export const matrixQuotes = words.quotes;

// Their colours are in matrix/css/themes.css, as `body.theme-<name>`.
export const themes = [
  "amber",
  "crimson",
  "ember",
  "ghost",
  "green",
  "inferno",
  "midnight",
  "neuralstorm",
  "phantom",
  "reloaded",
  "sakura",
];

// `command` runs on a tap; `label` is what shows, if not the same.
export const help = {
  groups: [
    {
      title: "Me",
      commands: [
        { command: "whoami" },
        { command: "skills" },
        { command: "skilltree" },
        { command: "hobbies" },
        { command: "contact" },
        { command: "download cv" },
        { command: "about" },
        { command: "notes" },
      ],
    },
    {
      title: "Rain",
      commands: [
        { command: "rain", note: "presets, glyphs, size, sound, extras" },
        { command: "theme", note: `${Object.keys(themes).length} colours` },
        { command: "wallpaper", note: "the rain as a 4K picture" },
        { command: "share", note: "a link to your rain" },
      ],
    },
    {
      title: "Terminal",
      commands: [
        { command: "term", note: "opacity, text size, window size" },
        { command: "hide", note: "leave only the rain" },
        { command: "clear", note: "empty the screen" },
        // A stray tap must not wipe someone's settings, so this one explains first.
        { command: "help reset", label: "reset", note: "forget every setting" },
      ],
    },
    {
      title: "Ask",
      commands: [{ command: "ask", note: "or just type a question" }],
    },
  ],
};

export const whoami = {
  sections: [
    {
      title: "OPERATOR IDENTIFICATION",
      icon: "fa-id-card",
      fields: [
        { label: "Identity", userKey: "name", fallback: "Operator Unit 734" },
        { label: "Designation", userKey: "title", fallback: "System Analyst" },
      ],
    },
    {
      title: "PROFILE BRIEF",
      icon: "fa-dna",
      isBlock: true,
      userKey: "bio",
    },
    {
      title: "PRIMARY DIRECTIVES",
      icon: "fa-bullseye",
      isBlock: true,
      userKey: "focus",
    },
    {
      title: "NETWORK ACCESS",
      icon: "fa-link",
      useContact: true,
    },
  ],
};

// In pixels. 4k is the default, phone on a phone.
export const wallpaper = {
  sizes: {
    phone: { width: 1440, height: 3200 },
    fhd: { width: 1920, height: 1080 },
    "2k": { width: 2560, height: 1440 },
    ultrawide: { width: 3440, height: 1440 },
    "4k": { width: 3840, height: 2160 },
  },
  minSide: 320,
  maxSide: 7680,
};

// The words `ask` listens for, and the command each leads to.
export const ask = {
  routes: [
    { keywords: ["who", "yourself", "name", "rishav"], command: "whoami" },
    { keywords: ["skill", "tech", "stack", "python", "ml", "language", "tool", "framework"], command: "skills" },
    { keywords: ["project", "built", "build", "made", "work", "experience", "done"], command: "about" },
    { keywords: ["contact", "reach", "email", "touch", "connect", "linkedin"], command: "contact" },
    { keywords: ["hobby", "hobbies", "interest", "fun", "music", "guitar"], command: "hobbies" },
    { keywords: ["resume", "cv", "download"], command: "download cv" },
    { keywords: ["blog", "note", "notes", "writing", "article", "post", "primer"], command: "notes" },
    { keywords: ["wallpaper", "screenshot", "picture"], command: "wallpaper" },
    { keywords: ["rain", "matrix", "animation", "background"], command: "rain" },
    { keywords: ["theme", "color", "colour", "dark", "look"], command: "theme" },
  ],
  examples: ["what have you built", "how do I reach you", "python"],
};
