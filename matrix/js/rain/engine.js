// @ts-check
/**
 * @file matrix/js/rain/engine.js
 * The rain on screen: the canvas, the loop, presets, colours and the torch.
 * The falling itself is in field.js, the drawing in draw.js.
 */

import { getCurrentThemeColors } from "../themeColors.js";
import { own } from "../utils.js";
import { Bloom } from "./bloom.js";
import { RainClock } from "./clock.js";
import { drawField } from "./draw.js";
import { RainField } from "./field.js";
import { rainPalette } from "./palette.js";
import { Reaction, somewhere } from "./reaction.js";
import { RainSound } from "./sound/player.js";
import { GlyphSprites } from "./sprites.js";
import { Torch } from "./torch.js";
import { composeWallpaper } from "./wallpaper.js";

/** How long the rain stays brighter after a new theme. */
const SWELL_MS = 850;

/** A slow or missing font delays the rain by this much at most. */
const FONT_WAIT_MS = 1500;

export default class RainEngine {
  constructor(rainConfig, sentientPhrases = []) {
    // dataLoader gives {} when rain.json didn't load. main.js catches this, and the terminal opens without rain.
    if (
      !rainConfig ||
      typeof rainConfig.defaultConfig !== "object" ||
      rainConfig.defaultConfig === null
    ) {
      throw new Error(
        "RainEngine: rain.json is missing or invalid (no defaultConfig).",
      );
    }
    this.canvas = /** @type {HTMLCanvasElement} */ (
      document.getElementById("matrix-canvas")
    );
    this.ctx = this.canvas?.getContext("2d");
    this.defaultConfig = { ...rainConfig.defaultConfig };
    this.presets = rainConfig.presets || {};
    this.validationRules = rainConfig.validationRules || {};
    this.activeConfig = { ...this.defaultConfig };
    this.activePresetName = "default";
    this.fontSets = rainConfig.fontSets || {};

    this._validateConfig();

    this._useFontSet("classic");
    /** The rain itself. Null until setup(). @type {RainField | null} */
    this.field = null;
    this.animationId = null;
    // start() waits for a font. Each call takes a number and gives up if a newer one came, so two loops never run.
    this._startGen = 0;
    this.sentientPhrases = sentientPhrases;
    this.dpr = window.devicePixelRatio || 1;
    this.clock = new RainClock();
    this.sprites = new GlyphSprites();
    this.bloom = new Bloom();
    this.sound = new RainSound();

    /** Kept by refreshColors(), because reading them from the stylesheet is slow. Null until then. */
    this.themeColors = null;
    this.colorLUT = null;

    this._swell = { start: -Infinity, ms: SWELL_MS, tint: "" };

    /** What the visitor turned on. @type {Set<"themefall" | "focus" | "ripple">} */
    this.extras = new Set();
    /** The last theme's glyphs, until the rain lit in them has faded. @type {GlyphSprites | null} */
    this.before = null;
    this.reaction = new Reaction();

    // The canvas takes no pointer events, so the torch listens on `window`.
    this.light = new Torch();
    this.torch = false;
    this.torchRadius = 160;
    this.torchRadiusUser = null; // in px; null fits it to the window
    this.pointerX = window.innerWidth / 2;
    this.pointerY = window.innerHeight / 2;
    this.pointerInside = true;
    this._onPointer = (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.pointerInside = true;
      this._repaintIfStill();
    };
    // No relatedTarget: it left the window, not just an element. A lifted finger leaves too, but its light stays.
    this._onPointerLeave = (e) => {
      if (!e.relatedTarget && e.pointerType !== "touch") this._onBlur();
    };
    this._onBlur = () => {
      this.pointerInside = false;
      this._repaintIfStill();
    };
    window.addEventListener("pointermove", this._onPointer, { passive: true });
    window.addEventListener("pointerdown", this._onPointer, { passive: true });
    window.addEventListener("pointerout", this._onPointerLeave, {
      passive: true,
    });
    window.addEventListener("blur", this._onBlur);

    this._resizeTimeout = null;
    this._handleResize = this._handleResize.bind(this);
    window.addEventListener("resize", this._handleResize, { passive: true });
    this._watchPixelRatio();

    // The loop rests while the tab is hidden. Rain that stood still before stays still after.
    this._pausedByVisibility = false;
    this._onVisibility = () => {
      this.sound.pause(document.hidden);
      if (document.hidden) {
        if (this.animationId) {
          this.stop();
          this._pausedByVisibility = true;
        }
      } else if (this._pausedByVisibility) {
        this._pausedByVisibility = false;
        this._run();
      }
    };
    document.addEventListener("visibilitychange", this._onVisibility);
    // A phone can come back without saying so.
    setInterval(() => this._pausedByVisibility && this._onVisibility(), 1000);

    /** Whether the rain falls, once the visitor has said so. Null leaves it to the device. @type {boolean | null} */
    this.motion = null;
    this._calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    this._calm.addEventListener("change", () => this._followMotion());
  }

  /** Throws if rain.json can't be drawn. The browser may hold an older copy than the one the tests saw. */
  _validateConfig() {
    const fail = (msg) => {
      throw new Error(`RainEngine config invalid: ${msg}`);
    };

    if (typeof this.defaultConfig.font !== "number" || this.defaultConfig.font <= 0) {
      fail(`defaultConfig.font must be a positive number, got ${this.defaultConfig.font}`);
    }

    if (!this.fontSets.classic) fail("fontSets has no 'classic'");
    for (const [name, set] of Object.entries(this.fontSets)) {
      if (typeof set.glyphs !== "string" || set.glyphs.length === 0) {
        fail(`fontSet '${name}' has empty or missing glyphs`);
      }
      if (typeof set.fontFamily !== "string" || set.fontFamily.length === 0) {
        fail(`fontSet '${name}' has empty or missing fontFamily`);
      }
    }

    // These come from the theme and the font set. In a preset they would undo the visitor's choice.
    const engineOwned = ["headCol", "fontFamily"];
    const knownKeys = new Set([...Object.keys(this.defaultConfig), "gravityAccel"]);
    // A preset inherits nothing, so a missing key would reach the drawing as NaN.
    const tunableKeys = Object.keys(this.defaultConfig).filter(
      (key) => !engineOwned.includes(key),
    );
    for (const [name, preset] of Object.entries(this.presets)) {
      if (preset.isReset) continue;
      const cfg = preset.config;
      if (!cfg || typeof cfg !== "object") fail(`preset '${name}' has no config`);
      for (const key of Object.keys(cfg)) {
        if (!knownKeys.has(key)) fail(`preset '${name}' has unknown key '${key}'`);
      }
      for (const key of tunableKeys) {
        if (!(key in cfg)) fail(`preset '${name}' is missing key '${key}'`);
      }
      for (const key of engineOwned) {
        if (key in cfg) fail(`preset '${name}' must not set engine-owned key '${key}'`);
      }
      if (typeof cfg.layers === "number" && Array.isArray(cfg.layerOp) && cfg.layerOp.length !== cfg.layers) {
        fail(`preset '${name}': layerOp has ${cfg.layerOp.length} entries but layers is ${cfg.layers}`);
      }
    }
  }

  _handleResize() {
    clearTimeout(this._resizeTimeout);
    this._resizeTimeout = setTimeout(() => this.resize(), 120);
  }

  /** Moving the window to a sharper or duller screen fires no resize event. */
  _watchPixelRatio() {
    window
      .matchMedia?.(`(resolution: ${window.devicePixelRatio}dppx)`)
      .addEventListener?.(
        "change",
        () => {
          this._handleResize();
          this._watchPixelRatio();
        },
        { once: true },
      );
  }

  /** Fit the window again. Rain that is still on screen carries on falling. */
  resize() {
    if (!this.field || !this.ctx) return;
    this._measure();
    this._repaint(); // resizing a canvas clears it
  }

  /** Canvas fonts don't load by themselves: nothing in the page uses them. */
  async _loadFont() {
    const font = `${this.activeConfig.font}px ${this.activeConfig.fontFamily}`;
    // If it arrives late, draw the glyphs again in the right font.
    const loaded = document.fonts?.load(font, this.glyphs).then(
      () => {
        this.sprites.clear();
        if (!this.animationId) this._repaint();
      },
      () => {},
    );
    await Promise.race([
      loaded,
      new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
    ]);
  }

  /** Size the canvas and the grid to the window. Clears the canvas. */
  _measure() {
    const { innerWidth, innerHeight } = window;
    const CFG = this.activeConfig;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, innerWidth * this.dpr);
    this.canvas.height = Math.max(1, innerHeight * this.dpr);
    this.canvas.style.width = `${innerWidth}px`;
    this.canvas.style.height = `${innerHeight}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // The widest glyph, but no less than the font size, and a gap of 10%.
    this.ctx.font = `${CFG.font}px ${CFG.fontFamily}`;
    const widths = [...this.glyphs.slice(0, 30)].map((g) => this.ctx.measureText(g).width);
    CFG.colW = Math.max(CFG.font, ...widths) * 1.1;

    this.field.resize(
      Math.max(1, Math.floor(innerWidth / CFG.colW)),
      Math.max(1, Math.ceil(innerHeight / (CFG.font * CFG.lineH))),
    );

    this.torchRadius =
      this.torchRadiusUser ?? Math.max(90, Math.min(innerWidth, innerHeight) * 0.15);
  }

  /** Load the font and make a new field. @param {number} gen - The number of the start() that asked. */
  async setup(gen) {
    if (!this.canvas || !this.ctx) return;
    await this._loadFont();
    if (gen !== this._startGen) return;
    this.field = new RainField({
      config: this.activeConfig,
      glyphs: this.glyphs,
      phrases: this.sentientPhrases,
    });
    this.field.time = this.clock.time;
    this.field.onFall = (stream) => this.sound.fall(stream, this.field);
    this._measure();
  }

  /** Paint the rain, then the torch over all of it, so that no glow shines through the dark. */
  renderFrame(themeColors) {
    const { dpr } = this;
    const { font, lineH, colW } = this.activeConfig;
    if (!this.colorLUT) this.colorLUT = rainPalette(themeColors);
    const still = !this.falling;
    const fading = drawField(this.ctx, this.field, {
      sprites: this.sprites,
      bloom: this.bloom,
      lut: this.colorLUT,
      colors: themeColors,
      cell: { width: colW * dpr, height: font * lineH * dpr },
      scale: dpr,
      live: !still,
      swell: still ? null : this._swellNow(),
      before: this.before,
      answer: still ? null : this.reaction.now(this.clock.time),
    });
    if (!fading) this._dropBefore();
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.torch) return;
    this.light.draw(this.ctx, {
      pointer: this.pointerInside ? { x: this.pointerX, y: this.pointerY } : null,
      radius: this.torchRadius,
      time: this.clock.time,
      still,
      background: themeColors.background,
      scale: dpr,
    });
  }

  setExtra(name, on) {
    if (on) this.extras.add(name);
    else this.extras.delete(name);
  }

  /** Someone is typing in `terminal`. */
  hush(/** @type {HTMLElement} */ terminal) {
    if (this.extras.has("focus")) this.reaction.hush(terminal.getBoundingClientRect(), this.clock.time);
  }

  /** Someone ran a command in `terminal`. */
  ripple(/** @type {HTMLElement} */ terminal) {
    if (!this.extras.has("ripple")) return;
    const screen = { width: window.innerWidth, height: window.innerHeight };
    this.reaction.ripple(somewhere(terminal.getBoundingClientRect(), screen), this.clock.time);
  }

  setTorch(on) {
    this.torch = !!on;
    if (!this.animationId) this._repaint();
    return this.torch;
  }

  /** Draw the current state once, outside the loop. */
  _repaint() {
    if (!this.field || !this.ctx) return;
    this.renderFrame(this.themeColors || getCurrentThemeColors());
  }

  /** While the rain stands still there is no loop, so the torch repaints as it moves. */
  _repaintIfStill() {
    if (this.torch && !this.animationId && !document.hidden) this._repaint();
  }

  /** In CSS px. It stays when the window changes size. */
  setTorchRadius(px) {
    this.torchRadiusUser = px;
    this.torchRadius = px;
    if (!this.animationId) this._repaint();
  }

  /**
   * A fresh picture of this rain, `width` by `height` device pixels, with
   * `scale` of them to a CSS pixel. The rain on screen doesn't notice.
   */
  wallpaper({ width, height, scale, seed }) {
    return composeWallpaper({
      width,
      height,
      scale,
      seed,
      config: this.activeConfig,
      glyphs: this.glyphs,
      phrases: this.sentientPhrases,
      colors: getCurrentThemeColors(),
    });
  }

  /** Start the loop, or carry on after a pause. Never two at once. */
  _run() {
    this.stop();
    const now = performance.now();
    this.clock.resume(now);
    this.loop(now);
  }

  loop = (now) => {
    // First, so that no failed frame can be the last one.
    this.animationId = requestAnimationFrame(this.loop);
    const ticks = this.clock.due(now);
    for (let i = 0; i < ticks; i++) {
      this.field.tick(this.clock.tick());
      this.reaction.tick(this.clock.time);
    }
    if (ticks) this.renderFrame(this.themeColors || getCurrentThemeColors());
  };

  /** Make new rain and let it fall, or draw one picture if it stands still. Never throws; false if it failed. */
  async start() {
    this.stop();
    // Else coming back to the tab while the font loads would start the old rain.
    this._pausedByVisibility = false;
    try {
      const gen = ++this._startGen;
      this.refreshColors({ repaint: false });
      await this.setup(gen);
      if (gen !== this._startGen) return true;

      if (!this.falling) {
        this.renderFrame(this.themeColors || getCurrentThemeColors());
        return true;
      }
      // Opened in a background tab: it falls once the tab is shown.
      if (document.hidden) {
        this._pausedByVisibility = true;
        return true;
      }
      this._run();
      return true;
    } catch (err) {
      // Most callers don't wait, so nobody would hear of an error thrown here.
      console.error("RainEngine start failed:", err);
      this.stop();
      return false;
    }
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /** Everything back as it came, except that rain someone started keeps falling. */
  resetToDefaults() {
    this.activeConfig = { ...this.defaultConfig };
    this.activePresetName = "default";
    this.sound.follow("default");
    this.torch = false;
    this.torchRadiusUser = null;
    this.extras.clear();
    this.motion ||= null;
    this._useFontSet("classic");
    void this.start();
    return { success: true, message: "Rain reset to defaults." };
  }

  /** Swap the whole config for the preset's, and start again. The font set, the extras and the motion stay. */
  applyPreset(presetName) {
    const preset = own(this.presets, presetName);
    if (!preset)
      return { success: false, message: `Unknown preset: '${presetName}'.` };

    const config = preset.isReset ? this.defaultConfig : preset.config;
    if (config) {
      this.activeConfig = { ...config };
      this._useFontSet(this.activeFontSet);
      this.activePresetName = presetName;
      this.sound.follow(presetName);

      void this.start();

      return {
        success: true,
        message: `Preset '${presetName}' applied successfully.`,
      };
    }
    return {
      success: false,
      message: `Preset '${presetName}' is misconfigured.`,
    };
  }

  /** The device asks for less motion. */
  get calm() {
    return this._calm.matches;
  }

  /** False when the rain stands still. */
  get falling() {
    return this.motion ?? !this.calm;
  }

  /** Let the rain fall, or hold it still. Null does what the device asks. */
  setMotion(/** @type {boolean | null} */ on) {
    this.motion = on;
    this._followMotion();
  }

  /** The same rain carries on, or stops where it is. */
  _followMotion() {
    if (!this.field) return; // start() will look
    if (!this.falling) {
      this._pausedByVisibility = false;
      this.stop();
      this.sound.stop();
      this.field.settle();
      this._repaint();
    } else if (document.hidden) {
      this._pausedByVisibility = true;
    } else if (!this.animationId) {
      this._run();
    }
  }

  /** The preset in use as it comes, before any `rain size` or `rain gravity`. */
  get presetConfig() {
    const preset = own(this.presets, this.activePresetName);
    return !preset || preset.isReset ? this.defaultConfig : preset.config;
  }

  /** Set one key, checked against `validationRules`. Some keys show only after start(). Returns whether it was valid. */
  updateParameter(param, value) {
    const rule = this.validationRules[param];
    if (!rule) return false;

    let parsedValue = value;
    if (rule.type === "int") parsedValue = parseInt(value, 10);
    if (rule.type === "float") parsedValue = parseFloat(value);
    if (rule.type === "bool") parsedValue = value === true || value === "true";

    if (
      Number.isNaN(parsedValue) ||
      (rule.min !== undefined && parsedValue < rule.min) ||
      (rule.max !== undefined && parsedValue > rule.max)
    ) {
      console.warn(`Invalid value for ${param}: ${value}`);
      return false;
    }
    this.activeConfig[param] = parsedValue;
    return true;
  }

  /** The rain brightens for a moment, as it does for a new theme, and may lean toward a colour. */
  swell({ ms = SWELL_MS, tint = "" } = {}) {
    this._swell = { start: this.clock.time, ms, tint };
  }

  /** How high the swell is now: up quickly, then slowly down. */
  _swellNow() {
    const { start, ms, tint } = this._swell;
    const age = (this.clock.time - start) / ms;
    if (age >= 1) return null;
    return { height: age < 0.12 ? age / 0.12 : (1 - age) / 0.88, tint };
  }

  /** Call after every change of theme. @param {{ repaint?: boolean }} [opts] - start() is about to draw anyway. */
  refreshColors({ repaint = true } = {}) {
    const themeColors = getCurrentThemeColors();
    if (repaint && this.animationId && this.extras.has("themefall")) this._keepBefore();
    else this._dropBefore();
    this.themeColors = themeColors;
    this.activeConfig.headCol = themeColors.glow;
    this.colorLUT = rainPalette(themeColors);
    if (repaint && !this.animationId) this._repaint();
  }

  /** For `rain themefall`: what is lit now keeps its colours until it fades. */
  _keepBefore() {
    // Changed again before a frame was drawn: the screen still shows the one before.
    if (this.sprites.unused) return;
    this._dropBefore();
    this.before = this.sprites;
    this.sprites = new GlyphSprites();
    this.field.era++;
  }

  _dropBefore() {
    this.before?.clear();
    this.before = null;
  }

  /** The glyphs and their font, which only fit together. Call it whenever `activeConfig` is replaced. */
  _useFontSet(name) {
    const { glyphs, fontFamily } = this.fontSets[name];
    this.glyphs = glyphs;
    this.activeConfig.fontFamily = fontFamily;
    this.activeFontSet = name;
  }

  /**
   * Switch the glyphs and their font, and start again.
   * @param {string} name - A key of `fontSets` in rain.json.
   * @returns {{ success: boolean, message: string }}
   */
  setFontSet(name) {
    const fontSet = own(this.fontSets, name);
    if (!fontSet) {
      return {
        success: false,
        message: `Unknown font set: '${name}'.`,
      };
    }

    this._useFontSet(name);
    void this.start();

    return {
      success: true,
      message: `Font set '${name}' applied. ${fontSet.description}`,
    };
  }
}
