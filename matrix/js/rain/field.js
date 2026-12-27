// @ts-check
/**
 * @file matrix/js/rain/field.js
 * The rain without a screen: characters that never move, and streams that light
 * them as they fall. The engine shows one live; a wallpaper makes its own.
 */

/** The light fades in steps this far apart, 30 a second. */
const DECAY_INTERVAL_MS = 33;

/** On an empty screen the first stream has this much of its fall to itself. */
const ALONE = 0.25;

/** A light falling down one column. It lights the cells it passes, or wipes them. */
class Stream {
  constructor(colIndex, rows, config, glyphs, sentientPhrases, random) {
    this.random = random;
    this.col = colIndex;
    this.rows = rows;
    this.glyphs = glyphs;
    this.sentientPhrases = sentientPhrases;
    this.isExtra = false;
    this.era = 0;
    this.reset(config);
  }

  randInt(n) {
    return Math.floor(this.random() * n);
  }

  randChar() {
    return this.glyphs.charAt(this.randInt(this.glyphs.length));
  }

  /** The brightness of its head. A phrase is dimmer than the rest. */
  get peak() {
    return this.isSentient ? this.opacity * 0.6 : this.opacity;
  }

  /** Go back above the top, as a new stream with traits of its own. */
  reset(CFG) {
    // Depth is opacity alone: every layer has the same font size.
    this.layer = CFG.layers > 0 ? this.randInt(CFG.layers) : 0;
    this.opacity = CFG.layerOp?.[this.layer] ?? 1;

    // Wipes cells instead of lighting them.
    this.del = this.random() < CFG.delChance;

    // Its head stammers.
    this.hasHighlight =
      !this.del && this.random() < (CFG.highlightChance ?? 0.2);

    this.len = Math.round(
      CFG.minTrail + this.random() * (CFG.maxTrail - CFG.minTrail),
    );
    this.headGlow = CFG.headGlowMin + this.randInt(CFG.headGlowMax - CFG.headGlowMin + 1);

    // A short wait, so no column stays dark for long. Second streams keep their distance.
    const delayBase = this.randInt(Math.max(1, Math.floor(this.rows * 0.12)));
    const extraDelay = this.isExtra ? (CFG.minStreamGap ?? 12) : 0;
    this.head = -(delayBase + extraDelay);

    this.headFlickerInterval = CFG.headFlickerInterval ?? 3;
    this.headChar = this.randChar();

    // Milliseconds per row, within half of `speed` either way.
    const speedVar = 0.5;
    this.baseSpeed =
      CFG.speed * (1 + (this.random() * speedVar * 2 - speedVar));
    // Where it starts in the wobble of step(), so streams drift apart.
    this.speedPhase = this.random() * Math.PI * 2;
    this.lastUpdate = 0;

    // Now and then a stream spells a phrase.
    if (this.random() < (CFG.sentientChance ?? 0.069) && this.sentientPhrases.length) {
      this.isSentient = true;
      this.sentientText =
        this.sentientPhrases[this.randInt(this.sentientPhrases.length)];
      this.sentientIndex = 0;
      this.len = Math.max(this.len, this.sentientText.length + 5);
      this.hasHighlight = false; // no pause inside a phrase
    } else {
      this.isSentient = false;
      this.sentientText = null;
      this.sentientIndex = 0;
    }
  }

  /** Move the head down a row, if its time has come, and light the cell it reaches. */
  step(CFG, grid, timestamp, isStammerFrame) {
    // The speed swings by 20% either way, once every 4.4 seconds.
    const wobble =
      1 +
      0.2 * Math.sin(Math.SQRT2 * timestamp * 0.001 + this.speedPhase);

    // Less than 1 is fewer milliseconds per row, so faster toward the bottom.
    const gravity = CFG.gravityAccel ?? 0;
    const gravityMult = gravity > 0 && this.head > 0 && this.rows > 0
      ? 1 / (1 + gravity * (this.head / this.rows))
      : 1;

    if (timestamp - this.lastUpdate < this.baseSpeed * wobble * gravityMult) return;
    this.lastUpdate = timestamp;

    // A stammering head waits until its next turn.
    if (isStammerFrame && this.hasHighlight) return;

    const prevHead = this.head;
    this.head++;

    this.justLanded = prevHead < this.rows && this.head >= this.rows;

    if (this.head >= 0 && this.head < this.rows) {
      const cell = grid[this.col][this.head];

      if (this.del) {
        if (this.random() < 0.5) {
          cell.brightness = 0;
          cell.sentient = false;
        }
      } else {
        if (this.isSentient && this.sentientIndex < this.sentientText.length) {
          cell.char = this.sentientText[this.sentientIndex++];
          cell.sentient = true;
        } else {
          this.headChar = this.randChar();
          cell.char = this.headChar;
          cell.sentient = false;
        }
        cell.brightness = this.peak;
      }
    }

    // The trail has to leave the screen too.
    if (this.head - this.len >= this.rows) {
      this.reset(CFG);
    }
  }

  /** Keep the head and a few cells behind it lit against the fading, and let its character flicker. */
  updateHead(grid, tick) {
    if (this.head < 0 || this.head >= this.rows || this.del) return;

    grid[this.col][this.head].era = this.era;

    // The square root keeps most of the glow near full brightness, as in the film.
    for (let i = 0; i <= this.headGlow; i++) {
      const r = this.head - i;
      if (r < 0 || r >= this.rows) continue;
      const t = i / (this.headGlow + 1);
      const brightness = this.peak * Math.sqrt(1 - t);
      grid[this.col][r].brightness = Math.max(
        grid[this.col][r].brightness,
        brightness,
      );
    }

    if (!this.isSentient) {
      if (tick % this.headFlickerInterval === 0) {
        this.headChar = this.randChar();
      }
      grid[this.col][this.head].char = this.headChar;
    }
  }
}

/** A grid of cells and the streams that light them. It moves only when `tick` is called. */
export class RainField {
  /**
   * @param {{ config: any, glyphs: string, phrases?: string[], random?: () => number, empty?: boolean }} options
   *   `config` is read live, so `rain gravity` acts at once. The same `random` makes the same rain.
   *   An `empty` field starts dark, with one stream in the middle, and then fills up.
   */
  constructor({ config, glyphs, phrases = [], random = Math.random, empty = false }) {
    this.config = config;
    this.glyphs = glyphs;
    this.phrases = phrases;
    this.random = random;
    this.empty = empty;
    this.cols = 0;
    this.rows = 0;
    this.time = 0;
    /** Goes up when a new theme falls in. A cell keeps the era it was lit in, and its colours. */
    this.era = 0;
    /** @type {{ char: string, prevChar: string | null, brightness: number, sentient: boolean, era: number }[][]} */
    this.grid = [];
    /** @type {Stream[]} */
    this.streams = [];
    /** Streams that just reached the bottom, for the glow they leave there. */
    /** @type {{ col: number, birth: number }[]} */
    this.landings = [];
    /** Hears about each row a lit stream reaches. @type {((stream: Stream) => void) | null} */
    this.onFall = null;
    this.ticks = 0;
    this.lastDecay = 0;
    this.sinceStammer = 0;
  }

  #randInt(n) {
    return Math.floor(this.random() * n);
  }

  #newCell() {
    return {
      char: this.glyphs.charAt(this.#randInt(this.glyphs.length)),
      prevChar: null,
      brightness: 0,
      // Part of a phrase: #mutate leaves it alone, so the words stay readable.
      sentient: false,
      era: this.era,
    };
  }

  /** Take a new size. Rain that still fits carries on falling. */
  resize(cols, rows) {
    const before = Math.min(this.cols, cols);
    this.cols = cols;
    this.rows = rows;

    this.grid.length = before;
    for (const col of this.grid) {
      col.length = Math.min(col.length, rows);
      while (col.length < rows) col.push(this.#newCell());
    }
    this.streams = this.streams.filter((s) => s.col < cols);
    for (const s of this.streams) s.rows = rows;
    this.landings = this.landings.filter((l) => l.col < cols);
    this.#addColumns(before);
  }

  /** Fill the columns from `first` to the right edge, already mid-rain unless the field is still `empty`. */
  #addColumns(first) {
    const added = [];
    const newStream = (col) =>
      new Stream(col, this.rows, this.config, this.glyphs, this.phrases, this.random);

    for (let col = first; col < this.cols; col++) {
      this.grid.push(Array.from({ length: this.rows }, () => this.#newCell()));

      if (this.random() >= this.config.density) continue;
      added.push(newStream(col));

      // Some columns get a second stream, which waits longer between runs.
      if (this.random() < (this.config.multiStream ?? 0.2)) {
        const extra = newStream(col);
        extra.isExtra = true;
        added.push(extra);
      }
    }
    this.streams.push(...added);
    if (this.empty) {
      this.empty = false;
      this.#takeTurns(added);
      return;
    }

    // Heads spread out, trails already lit: the first picture is full of rain.
    const decayBase = this.config.decayBase;
    const minGap = this.config.minStreamGap ?? 12;
    for (const s of added) {
      s.head = -this.#randInt(this.rows) + this.#randInt(this.rows + s.len);
      if (s.isExtra) {
        s.head -= minGap + this.#randInt(minGap);
      }
      s.lastUpdate = this.time;

      if (!s.del) {
        for (let i = 0; i <= s.len; i++) {
          const r = s.head - i;
          if (r < 0 || r >= this.rows) continue;
          const brightness = Math.pow(decayBase, i) * s.peak;
          if (brightness > this.grid[s.col][r].brightness) {
            this.grid[s.col][r].brightness = brightness;
          }
        }
      }
    }
  }

  /** One bright stream falls down the middle. The others wait above the top, and follow no closer than in full rain. */
  #takeTurns(streams) {
    const { speed, minTrail, maxTrail, layerOp } = this.config;
    const fallMs = speed * (this.rows + (minTrail + maxTrail) / 2);
    const fromMiddle = (s) => Math.abs(s.col - this.cols / 2);
    const [first] = streams
      .filter((s) => !s.del && !s.isSentient)
      .sort((a, b) => fromMiddle(a) - fromMiddle(b));
    if (first) first.opacity = Math.max(...(layerOp ?? [1]));

    // Streams that wipe have nothing to wipe yet, so they come last.
    const others = streams
      .filter((s) => s !== first)
      .map((stream) => ({ stream, place: stream.del ? 1 : this.random() }))
      .sort((a, b) => a.place - b.place);
    for (const s of streams) {
      s.head = -1;
      s.lastUpdate = this.time;
    }
    others.forEach(({ stream }, i) => {
      const turn = i / others.length;
      stream.lastUpdate += fallMs * (ALONE + Math.sqrt(turn * (turn + 1)));
    });
  }

  /** Finish every change of character, for a picture: halfway is a smudge. */
  settle() {
    for (const col of this.grid) for (const cell of col) cell.prevChar = null;
  }

  /** Move the rain on by one tick, to `time`. */
  tick(time) {
    const CFG = this.config;
    this.time = time;
    this.ticks++;

    if (time - this.lastDecay >= DECAY_INTERVAL_MS) {
      this.lastDecay = time;
      this.#decay();
    }

    if (this.ticks % (CFG.glyphSyncInterval ?? 6) === 0) this.#mutate();

    // Now and then, stammering heads that were about to step wait for one more turn.
    this.sinceStammer++;
    const stammer = this.sinceStammer >= (CFG.stammerInterval ?? 90);
    if (stammer) this.sinceStammer = 0;

    for (const s of this.streams) {
      s.era = this.era;
      const before = s.head;
      s.step(CFG, this.grid, time, stammer);
      s.updateHead(this.grid, this.ticks);
      if (this.onFall && !s.del && s.head > before && s.head >= 0 && s.head <= s.rows) this.onFall(s);

      if (s.justLanded && !s.del && CFG.landingGlow > 0) {
        this.landings.push({ col: s.col, birth: time });
        s.justLanded = false;
        // Each glow costs three gradients a frame.
        if (this.landings.length > 30) this.landings.shift();
      }
    }
  }

  /** Fade every cell toward `dimFloor`: 0 is black, more leaves the characters faintly visible. */
  #decay() {
    const decay = this.config.decayBase;
    const floor = this.config.dimFloor ?? 0;
    const floorThreshold = floor + 0.005;
    for (let c = 0; c < this.cols; c++) {
      const col = this.grid[c];
      for (let r = 0; r < this.rows; r++) {
        const cell = col[r];
        if (cell.brightness > floorThreshold) {
          cell.brightness *= decay;
          // Dim cells go out at random, so a trail ends ragged.
          if (cell.brightness < 0.12 && cell.brightness > floorThreshold && this.random() < 0.15) {
            cell.brightness = floor;
            cell.sentient = false; // the phrase has faded
            continue;
          }
          if (cell.brightness < floorThreshold) {
            cell.brightness = floor;
            cell.sentient = false;
          }
        }
      }
    }
  }

  /** Change some characters, all on this tick. `prevChar` lets draw.js cross-fade. */
  #mutate() {
    const mutationChance = this.config.mutationChance ?? 0.03;
    for (let c = 0; c < this.cols; c++) {
      const col = this.grid[c];
      for (let r = 0; r < this.rows; r++) {
        const cell = col[r];
        if (cell.sentient) {
          cell.prevChar = null;
          continue;
        }
        if (this.random() < mutationChance) {
          cell.prevChar = cell.char;
          cell.char = this.glyphs.charAt(this.#randInt(this.glyphs.length));
        } else {
          cell.prevChar = null;
        }
      }
    }
  }
}
