/**
 * @file matrix/js/commands/0_index.js
 * Every command by its name, with the hidden ones and the older names.
 */

import { EGGS } from "../eggs.js";
import aboutCommand from "./about.js";
import askCommand from "./ask.js";
import bluepillCommand from "./bluepill.js";
import clearCommand from "./clear.js";
import contactCommand from "./contact.js";
import decodeCommand from "./decode.js";
import downloadCvCommand from "./download.js";
import eeCommand from "./ee.js";
import helpCommand from "./help.js";
import hideCommand from "./hide.js";
import hobbiesCommand from "./hobbies.js";
import nospoonCommand from "./nospoon.js";
import notesCommand from "./notes.js";
import rainCommand from "./rain.js";
import redpillCommand from "./redpill.js";
import resetCommand from "./reset.js";
import wallpaperCommand from "./wallpaper.js";
import shareCommand from "./share.js";
import skillsCommand from "./skills.js";
import skillTreeCommand from "./skilltree.js";
import sudoCommand from "./sudo.js";
import termCommand from "./term.js";
import themeCommand from "./theme.js";
import wakeCommand from "./wake.js";
import whoamiCommand from "./whoami.js";

/** They run when typed in full. Lists, Tab and "Did you mean" must leave them out. */
export const HIDDEN_COMMANDS = new Set(["ee", ...EGGS.map((egg) => egg.id).filter((id) => id !== "konami")]);

/** Older names that still work. Only the new ones are offered. */
export const ALIASES = {
  man: "help",
  search: "ask",
  screenshot: "wallpaper",
  toggleterm: "hide",
};

/** @returns {Record<string, (args: string[], context: any) => any>} The older names too. */
export function getAllCommands() {
  const commands = {
    // Portfolio
    whoami: whoamiCommand,
    skills: skillsCommand,
    skilltree: skillTreeCommand,
    hobbies: hobbiesCommand,
    contact: contactCommand,
    about: aboutCommand,
    notes: notesCommand,

    // Utility
    help: helpCommand,
    clear: clearCommand,
    ask: askCommand,
    download: downloadCvCommand,
    wallpaper: wallpaperCommand,
    share: shareCommand,
    reset: resetCommand,

    // Customization
    theme: themeCommand,
    rain: rainCommand,
    term: termCommand,
    hide: hideCommand,

    // Hidden
    ee: eeCommand,
    decode: decodeCommand,
    sudo: sudoCommand,
    wake: wakeCommand,
    redpill: redpillCommand,
    bluepill: bluepillCommand,
    nospoon: nospoonCommand,
  };
  for (const [alias, name] of Object.entries(ALIASES)) commands[alias] = commands[name];
  return commands;
}
