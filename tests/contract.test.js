/**
 * @file tests/contract.test.js
 * What has to agree across files: commands, help, manual pages, presets, themes
 * and Tab. It reads the real files, without a page.
 */

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ALIASES, getAllCommands, HIDDEN_COMMANDS } from "../matrix/js/commands/0_index.js";
import { matchAskRoute } from "../matrix/js/commands/ask.js";
import downloadCommand from "../matrix/js/commands/download.js";
import helpCommand from "../matrix/js/commands/help.js";
import { listedManPages } from "../matrix/js/commands/man.js";
import rainCommand, {
  GRAVITY_LEVELS,
  RAIN_SUBCOMMANDS,
} from "../matrix/js/commands/rain.js";
import wallpaperCommand from "../matrix/js/commands/wallpaper.js";
import * as config from "../matrix/js/config/index.js";
import { help, themes } from "../matrix/js/config/index.js";
import { resolveTerminalFontSize } from "../matrix/js/commands/term.js";
import * as terminalController from "../matrix/js/controller/terminalController.js";
import RainEngine from "../matrix/js/rain/engine.js";
import { own } from "../matrix/js/utils.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const rainJson = JSON.parse(read("../public/config/rain.json"));
const manPages = JSON.parse(read("../public/config/content/manPages.json"));
const themesCss = read("../matrix/css/themes.css");

const { getArgumentSuggestions } = terminalController;

const commands = getAllCommands();
const commandNames = Object.keys(commands);
const visibleCommands = commandNames.filter((c) => !HIDDEN_COMMANDS.has(c));

describe("command registry ↔ man pages", () => {
  it("every visible command has a man page (directly or via alias)", () => {
    const missing = visibleCommands.filter(
      (cmd) => !(cmd in manPages) && !(ALIASES[cmd] in manPages),
    );
    expect(missing).toEqual([]);
  });

  it("every man alias points at a registered command with a man page", () => {
    for (const [alias, target] of Object.entries(ALIASES)) {
      expect(commandNames).toContain(alias);
      expect(manPages).toHaveProperty(target);
    }
  });

  it("every man page documents a registered command", () => {
    const orphans = Object.keys(manPages).filter((page) => !(page in commands));
    expect(orphans).toEqual([]);
  });
});

describe("commands ↔ what they call", () => {
  // An optional call to something that is gone stays silent, so read the calls instead of making them.
  const files = [
    "main.js",
    "controller/terminalController.js",
    "effects/scene.js",
    ...readdirSync(new URL("../matrix/js/commands/", import.meta.url)).map((file) => `commands/${file}`),
  ];
  const engineSource = read("../matrix/js/rain/engine.js");
  const calls = (names) =>
    files.flatMap((file) =>
      [...read(`../matrix/js/${file}`).matchAll(new RegExp(`\\b(?:${names})\\??\\.(?!js(?:on)?\\b)(\\w+)`, "g"))].map(([, name]) => [name, file]),
    );

  it("the engine has everything that is used of it", () => {
    const has = (name) => name in RainEngine.prototype || new RegExp(`this\\.${name} =`).test(engineSource);
    expect(calls("rainEngine|rain").length).toBeGreaterThan(50);
    expect(calls("rainEngine|rain").filter(([name]) => !has(name))).toEqual([]);
  });

  it("so does the terminal controller", () => {
    expect(calls("terminalController").length).toBeGreaterThan(10);
    expect(calls("terminalController").filter(([name]) => !(name in terminalController))).toEqual([]);
  });
});

describe("command registry ↔ help", () => {
  const listed = help.groups.flatMap((group) => group.commands);
  // What a tap runs, and what the visitor reads: "help reset" shows as "reset".
  const helpBaseCmds = listed.flatMap(({ command, label = command }) =>
    [command, label].map((text) => text.split(" ")[0]),
  );

  it("every help entry maps to a registered command", () => {
    const unknown = helpBaseCmds.filter((cmd) => !(cmd in commands));
    expect(unknown).toEqual([]);
  });

  it("every visible command appears in help (aliases exempt)", () => {
    const aliasKeys = Object.keys(ALIASES);
    const missing = visibleCommands.filter(
      (cmd) => !helpBaseCmds.includes(cmd) && !aliasKeys.includes(cmd),
    );
    expect(missing).toEqual([]);
  });

  it("no hidden command leaks into help", () => {
    const leaked = helpBaseCmds.filter((cmd) => HIDDEN_COMMANDS.has(cmd));
    expect(leaked).toEqual([]);
  });

  it("every hidden command actually exists in the registry", () => {
    // A typo'd name in HIDDEN_COMMANDS would silently exclude nothing.
    const phantom = [...HIDDEN_COMMANDS].filter((cmd) => !(cmd in commands));
    expect(phantom).toEqual([]);
  });
});

describe("rain.json shape", () => {
  const { defaultConfig, presets, fontSets, validationRules } = rainJson;
  const check = (parts) => RainEngine.prototype._validateConfig.call({ defaultConfig, fontSets, presets, ...parts });

  it("the engine accepts the real file", () => {
    expect(() => check({})).not.toThrow();
  });

  const storm = (change) => ({ presets: { ...presets, storm: { config: { ...presets.storm.config, ...change } } } });
  const { speed: _dropped, ...slow } = presets.storm.config;
  it.each([
    ["a preset without a key", { presets: { ...presets, storm: { config: slow } } }, /missing key 'speed'/],
    ["a preset with a key it doesn't know", storm({ sped: 30 }), /unknown key 'sped'/],
    ["a preset that sets the theme's colour", storm({ headCol: "#fff" }), /'headCol'/],
    ["a preset that sets the font", storm({ fontFamily: "Arial" }), /'fontFamily'/],
    ["a preset with fewer opacities than layers", storm({ layerOp: [1] }), /layerOp has 1 entries/],
    ["a preset with nothing in it", { presets: { storm: {} } }, /'storm' has no config/],
    ["a font without glyphs", { fontSets: { ...fontSets, combined: { glyphs: "", fontFamily: "x" } } }, /'combined' has empty/],
    ["a file without the classic font", { fontSets: { combined: fontSets.combined } }, /no 'classic'/],
    ["a default without a size", { defaultConfig: { ...defaultConfig, font: undefined } }, /font must be/],
  ])("the engine refuses %s", (_what, parts, message) => {
    expect(() => check(parts)).toThrow(message);
  });

  it("every value is inside the range its rule allows", () => {
    const configs = { defaultConfig, ...Object.fromEntries(Object.entries(presets).map(([name, p]) => [name, p.config])) };
    const outside = Object.entries(configs).flatMap(([name, cfg]) =>
      Object.entries(validationRules)
        .filter(([key, { min, max }]) => cfg && typeof cfg[key] === "number" && (cfg[key] < min || cfg[key] > max))
        .map(([key]) => `${name}.${key}`),
    );
    expect(outside).toEqual([]);
  });

  it("every tunable defaultConfig key has a validation rule", () => {
    const tunable = Object.keys(defaultConfig).filter((k) => k !== "headCol"); // the theme sets that one
    const uncovered = tunable.filter((k) => !(k in validationRules));
    expect(uncovered).toEqual([]);
  });

  it("the font sets the code references exist", () => {
    // The engine starts with classic. The manual names the other two.
    for (const name of ["classic", "combined", "resurrections"]) {
      expect(fontSets).toHaveProperty(name);
    }
  });
});

describe("icons.css", () => {
  it("has every icon the terminal shows, and no other", () => {
    const code = ["matrix/index.html", ...readdirSync("matrix/js", { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `matrix/js/${f}`)]
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const shown = new Set(code.match(/\bfa-[a-z]+(?:-[a-z]+)*\b/g));
    const drawn = [...read("../matrix/css/icons.css").matchAll(/\.(fa-[a-z-]+)::before/g)].map(([, icon]) => icon);
    expect(drawn.length).toBeGreaterThan(10);
    expect(drawn.sort()).toEqual([...shown].sort());
  });
});

describe("old browsers", () => {
  it("are asked for nothing that came after iOS 14", () => {
    const files = ["matrix/js", "portfolio/client"].flatMap((dir) =>
      readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `${dir}/${f}`),
    );
    const tooNew = /\.at\(|\.(?:findLast|toSorted|toReversed|toSpliced)\w*\(|Object\.(?:hasOwn|groupBy)\b|AbortSignal\.(?:timeout|any)|structuredClone|\(\?<[=!]/;
    const found = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => tooNew.test(line.replace(/\/\/.*/, "")))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(files.length).toBeGreaterThan(40);
    expect(found).toEqual([]);
  });
});

describe("theme registry ↔ themes.css", () => {
  it("every registered theme has a body.theme-<name> selector", () => {
    const missing = themes.filter(
      (name) => !themesCss.includes(`body.theme-${name}`),
    );
    expect(missing).toEqual([]);
  });

  const valueIn = (name, property) =>
    [...themesCss.matchAll(/body\.theme-([\w-]+) \{([^}]+)\}/g)]
      .filter(([, theme]) => theme === name)
      .map(([, , block]) => new RegExp(`--${property}: ([^;]+);`).exec(block)?.[1])
      .find(Boolean);
  const channels = (hex) => {
    const digits = hex.length === 4 ? hex.replace(/\w/g, "$&$&") : hex;
    return digits.match(/\w\w/g).map((pair) => parseInt(pair, 16));
  };
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it.each(themes)("%s has the same main colour in both notations", (name) => {
    expect(valueIn(name, "primary-color-rgb")).toBe(channels(valueIn(name, "primary-color")).join(", "));
  });

  it.each(themes)("%s is readable: a contrast of 4.5 or more", (name) => {
    const behind = luminance(["r", "g", "b"].map((c) => Number(valueIn(name, `terminal-base-${c}`))));
    for (const property of ["primary-color", "secondary-color"]) {
      const text = luminance(channels(valueIn(name, property)));
      expect((text + 0.05) / (behind + 0.05), property).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("tab-completion contracts", () => {
  const context = {
    config,
    rainEngine: { presets: rainJson.presets, fontSets: rainJson.fontSets },
    manPages,
  };

  it("'rain ' completes subcommands; 'rain preset ' completes preset names", () => {
    expect(getArgumentSuggestions("rain", context, "rain ")).toEqual(
      RAIN_SUBCOMMANDS,
    );
    expect(getArgumentSuggestions("rain", context, "rain preset ")).toEqual(
      Object.keys(rainJson.presets).sort(),
    );
  });

  it("gravity completion derives from GRAVITY_LEVELS", () => {
    expect(getArgumentSuggestions("rain", context, "rain gravity ")).toEqual([
      "off",
      ...Object.keys(GRAVITY_LEVELS),
    ]);
  });

  it("nothing is left to complete once every argument is there", () => {
    for (const input of ["theme green ", "help rain ", "download cv ", "rain preset storm ", "rain sound on ", "term fontsize large "]) {
      expect(getArgumentSuggestions(input.split(" ")[0], context, input), input).toEqual([]);
    }
  });

  it("an older name completes like the new one", () => {
    expect(getArgumentSuggestions("man", context, "man ")).toEqual(listedManPages(manPages));
    expect(getArgumentSuggestions("theme", context, "theme ")).toEqual([...themes].sort());
  });

  it("mid-word arg input still yields the full candidate list (filtering happens at apply)", () => {
    expect(getArgumentSuggestions("rain", context, "rain preset c")).toEqual(
      Object.keys(rainJson.presets).sort(),
    );
    expect(getArgumentSuggestions("download", context, "download c")).toEqual(["cv"]);
  });
});

describe("typed keys never resolve through the prototype chain", () => {
  const HOSTILE = ["constructor", "__proto__", "toString", "hasOwnProperty"];

  const run = (cmd, args, extra = {}) => {
    const out = [];
    const context = {
      appendToTerminal: (html) => out.push(html),
      config,
      userConfig: config.user,
      manPages,
      ...extra,
    };
    cmd(args, context);
    return out.join("\n");
  };

  it("own() misses inherited keys", () => {
    for (const key of HOSTILE) expect(own({ a: 1 }, key)).toBeUndefined();
    expect(own({ a: 1 }, "a")).toBe(1);
    expect(own(null, "a")).toBeUndefined();
  });

  it("commands report hostile keys as unknown instead of garbling", () => {
    const calls = [];
    const rainEngine = {
      presets: rainJson.presets,
      fontSets: rainJson.fontSets,
      activeConfig: { ...rainJson.defaultConfig },
      applyPreset: (n) => calls.push(`preset:${n}`),
      setFontSet: (n) => calls.push(`font:${n}`),
    };
    for (const key of HOSTILE) {
      const outputs = [
        run(helpCommand, [key]),
        run(rainCommand, ["font", key], { rainEngine }),
        run(rainCommand, ["preset", key], { rainEngine }),
        run(rainCommand, ["gravity", key], { rainEngine }),
        run(downloadCommand, [key]),
        run(wallpaperCommand, [key], { rainEngine }),
      ];
      for (const html of outputs) {
        expect(html, key).toMatch(/output-error/);
        expect(html, key).not.toMatch(/function|native code|undefined/);
      }
    }
    expect(calls).toEqual([]);
    expect(rainEngine.activeConfig.gravityAccel).toBe(
      rainJson.defaultConfig.gravityAccel,
    );
  });

  it("term fontsize rejects hostile keys", () => {
    for (const key of HOSTILE) {
      expect(resolveTerminalFontSize(key, config.terminal.fontSizes)).toHaveProperty(
        "error",
      );
    }
    expect(resolveTerminalFontSize("large", config.terminal.fontSizes)).toEqual({
      size: config.terminal.fontSizes.large,
    });
  });

  it("term fontsize keeps every unit within the readable range", () => {
    const { fontSizes } = config.terminal;
    for (const size of ["0px", "0em", "0.2rem", "29px", "50em"]) {
      expect(resolveTerminalFontSize(size, fontSizes), size).toHaveProperty("error");
    }
    for (const size of ["7px", "1.2em", "1rem", "28px"]) {
      expect(resolveTerminalFontSize(size, fontSizes)).toEqual({ size });
    }
  });

  it("engine setFontSet/applyPreset reject hostile keys", () => {
    const fake = { presets: rainJson.presets, fontSets: rainJson.fontSets };
    for (const key of HOSTILE) {
      expect(RainEngine.prototype.setFontSet.call(fake, key)).toBe(false);
      expect(RainEngine.prototype.applyPreset.call(fake, key)).toBe(false);
    }
  });
});

describe("man never advertises hidden eggs", () => {
  const hiddenWithPages = [...HIDDEN_COMMANDS].filter((c) => c in manPages);
  const run = (args) => {
    const out = [];
    helpCommand(args, { appendToTerminal: (h) => out.push(h), manPages, config });
    return out.join("\n");
  };
  const words = (html) => new Set(html.match(/[a-z]+/g));

  it("some hidden egg has a man page (else this suite tests nothing)", () => {
    expect(hiddenWithPages.length).toBeGreaterThan(0);
  });

  it("the no-arg listing, completion and did-you-mean exclude them", () => {
    const listing = words(run([]));
    const completion = getArgumentSuggestions("help", { manPages }, "help ");
    for (const egg of hiddenWithPages) {
      expect(listing.has(egg), `listing leaks ${egg}`).toBe(false);
      expect(completion, "completion").not.toContain(egg);
      // A partial name must not suggest the egg either.
      expect(run([egg.slice(0, -1)]), "did-you-mean").not.toContain(egg);
    }
    expect(listedManPages(manPages)).toEqual(completion);
  });

  it("an egg's man page still opens when typed in full", () => {
    for (const egg of hiddenWithPages) {
      expect(run([egg])).toMatch(/output-manpage-wrapper/);
    }
  });
});

describe("ask routing", () => {
  const route = (q) => matchAskRoute(q, config.ask.routes)?.command ?? null;

  it("matches whole words, not substrings", () => {
    expect(route("is this a function")).toBeNull(); // "fun"
    expect(route("do you write html")).toBeNull(); // "ml"
    expect(route("the whole thing")).toBeNull(); // "who"
  });

  it("still routes plain and plural keywords", () => {
    expect(route("who are you")).toBe("whoami");
    expect(route("what are your skills")).toBe("skills");
    expect(route("any hobbies")).toBe("hobbies");
  });
});
