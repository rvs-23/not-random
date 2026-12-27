# 7. The name

At the top of the home page there is a name in large letters. Go closer and the large letters are gone. There are only small characters, Japanese ones and digits, and each was picked at random. How can they spell a name?

**The short answer:** some are dark and some are pale. You read the dark ones as a shape. The characters themselves say nothing.

## Which ones are dark?

There is a grid again, as in the rain. For each cell the program must know one thing: is it part of the name?

You could draw the name by hand on squared paper. But then you would need a new drawing for every text and every size of screen.

The browser can already draw letters. So the program writes the name on a hidden canvas, in an ordinary font. Then it lays the grid over it and measures how much ink is in each cell. `sum` is all the ink in one cell, and the division makes it an average:

```js
// portfolio/client/signal.js
cells[r * cols + k] = sum / ((to - from) * S) > 110 ? 1 : 0;
```

Ink goes from 0 to 255. More than 110 on average means that the cell is part of the name. This is the real result for "Rishav", on a small grid:

```
..#######.......####.............####..................................
..###########....####.............####..................................
..####...#####....................####..................................
..####....####....###....#######..####..####......######....###.....###.
..####....####...####...########..###########...#########...###....###..
..###########....####..####.......#####..####...#.....####..####...###..
..##########.....####...######....####....###......######....###..###...
..####..####.....####....#######..####....###...#########....########...
..####...####....####.......####..####....###..####...###.....######....
..####....#####..####..#########..####....###...###########...######....
..####.....####..####..#######....####....###....####..###.....####.....
```

Put a random character in every place, dark for `#` and pale for a dot. That is the top of the home page. On a window 1440 pixels wide it has 6,156 characters.

Any text works. Point at a line in the list, and the field spells that one.

## How the name appears

When the page opens, light falls down the columns, and the name stays behind. How?

Each cell knows how dark it is, and how dark it should be. When the light reaches a cell, it makes it fully dark. From then on, 30 times a second, the cell goes 13% of the way back to where it should be. `goal` says if the cell is part of the name, and `noise` is the pale tone:

```js
// portfolio/client/signal.js
tone[i] += ((goal[i] ? 1 : noise) - tone[i]) * 0.13;
```

A cell outside the name should be pale, so it fades. A cell inside the name should be dark, so it stays. When everything else has faded, you see the name.

<details><summary>Closer look: changing the name</summary>

When the field gets a new text, the new shape is kept aside. The light writes it into each cell as it passes. So the old text turns into the new one from top to bottom.

</details>

<details><summary>Closer look: how it stays fast</summary>

There are only 55 different characters and 12 steps of darkness. Each is drawn once and then copied, like the letters of the rain.

Most cells also look the same as a moment ago, so the program skips them:

```js
// portfolio/client/signal.js
      if (look === painted[i]) continue;
```

And when you scroll the name out of sight, it stops.

</details>

## The real name is still there

A canvas is only coloured dots. A search engine finds no name in it, and a screen reader has nothing to read.

So the page has an ordinary heading, and the canvas lies over it:

```js
// portfolio/home.js
      <div class="field"><h1>${esc(site.name)}</h1></div>
```

The large plain letters are hidden only when the picture is ready. If the program never starts, you see a name in large letters, and the page still works.

The project is called `not-random`. This is why.

Next: [Going live](08-going-live.md)
