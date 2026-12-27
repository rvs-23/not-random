# 5. The rain

![Green characters in columns, bright at the lower end of each streak and fading upwards](../images/rain.png)

How would you program this? Most people would take a column of letters and move it down a little, sixty times a second.

That looks wrong. The letters slide down like a blind. Look at one letter in the real rain and you see something else. It stays where it is. It lights up, and slowly goes dark.

**The short answer:** the letters never move. Only the light does.

## A grid in the dark

The program fills the screen with a grid and puts a letter in every cell. They are all there from the start, but black on black. Each cell remembers its letter and its brightness, a number from 0 to 1.

Then something comes down each column. The code calls it a **stream**, but it is little more than a number: the row it has reached. The cell in that row gets a new letter and full light.

Here is one column from a real run, with digits so that it is easy to read. On the right are the same cells, three rows later:

```
row   letter light      letter light
 8      9    0.59         9    0.51
 9      2    0.61         2    0.54
10      3    0.64         3    0.58
11      6    0.67         6    0.61
12      7    0.69         7    0.64
13      1    0.72  <--    1    0.67
14      3    0.00         1    0.69
15      9    0.00         6    0.72
16      8    0.00         8    0.72  <--
17      3    0.00         3    0.00
18      6    0.00         6    0.00
```

The arrow is the stream. Look at row 11: it was a 6, and it is still a 6. It only got darker. The arrow is the one thing that moved, and your eye makes falling letters out of it.

## Going dark

Behind the arrow the light must fade. This is all of it:

```js
// matrix/js/rain/field.js
cell.brightness *= decay;
```

`decay` is 0.96, and this runs 30 times a second. Each time, a cell keeps 96% of its light. After one second it has 29% left.

Why multiply, and not take away a fixed amount? A bright cell then loses a lot and a dim one loses little. The light drops fast and then lingers, as it does when glowing metal cools.

<details><summary>Closer look: the ragged ends</summary>

A cell at 5% is only a grey smear. So below 12%, every step has a 15% chance to switch the cell off. Neighbours go out at different moments, and the end of a trail looks ragged.

</details>

<details><summary>Closer look: from brightness to colour</summary>

A theme gives a few colours, and the program mixes the rest:

```js
// matrix/js/rain/palette.js
    { at: 0.08, c: parseColorRGB(themeColors.primary, { r: 0, g: 255, b: 0 }) },
    { at: 0.5, c: parseColorRGB(themeColors.glow, { r: 159, g: 255, b: 159 }) },
    { at: 0.85, c: { r: 255, g: 255, b: 255 } },
```

From 0.85 up, a letter is white. Around 0.5 it has the glow colour of the theme. Further down it is plain green, and then black.

Only the brighter streams reach white. The one in the table above starts at 0.72, so it stays a little behind the others. That is how the rain gets its depth: all letters have the same size, but some streams are dimmer.

</details>

<details><summary>Closer look: words in the rain</summary>

About 7 in 100 streams don't pick random letters. They take a phrase from [`content/terminal.yaml`](../../content/terminal.yaml) and light it up letter by letter, from top to bottom.

</details>

## The same speed everywhere

The browser offers to call a program just before it draws the screen again. The rain says yes, every time:

```js
// matrix/js/rain/engine.js
  loop = (now) => {
    // First, so that no failed frame can be the last one.
    this.animationId = requestAnimationFrame(this.loop);
```

How often is that? On most screens 60 times a second, but on newer ones 120. If the rain moved one step per call, it would fall twice as fast there.

So the rain has its own clock, with 60 steps a second. At each call it asks how many steps are due:

```js
// matrix/js/rain/engine.js
    const ticks = this.clock.due(now);
    for (let i = 0; i < ticks; i++) {
```

On a fast screen the answer is often 0. On a slow computer it is sometimes 2. The rain falls equally fast on both.

<details><summary>Closer look: why the loop asks for the next call first</summary>

Suppose something breaks while drawing. The rest of the function is skipped. If asking for the next call came last, it would be skipped too, and the rain would stop forever. Because the rain asks first, it only loses one picture.

</details>

## Drawing thousands of letters

Each lit letter has a glow, and drawing a glow is slow. Doing it thousands of times, 60 times a second, is far too much.

But how many *different* pictures are there? There are only so many letters, and nobody sees the difference between a brightness of 0.61 and 0.62. So the program draws each letter once at each of 20 steps of brightness and keeps the pictures. After that it only copies them, and copying is fast.

<details><summary>Closer look: a blur without a blur tool</summary>

Around everything bright there is a soft light. It is a blurred copy of the picture, laid on top. Safari has no blur tool for a canvas. But what happens to a small photo when you make it large? It gets blurry. So the program shrinks the picture, makes it large again, and lays that on top.

</details>

## Eight kinds of rain

Type `rain preset storm`, then `rain preset frozen`. They look like two programs, but they are two lists of numbers in [`rain.json`](../../public/config/rain.json): how fast, how many, how long a trail, how quickly it fades. The program that draws them is the same.

A ninth kind of rain is one more list, and a few lines about how it sounds.

<details><summary>Closer look: the same rain twice</summary>

Under every wallpaper that the terminal makes there is a short code, like `#k3f9q2`. Type `wallpaper #k3f9q2` and you get the same picture, as long as the size, theme, preset and font are the same. How can that be, if the rain is random?

A computer's random numbers come from a calculation that starts with one number, the **seed**. The same seed gives the same row of numbers, and so the same rain. The code is the seed.

</details>

## You can hear it too

Type `rain sound on`. The program picks a few streams as they enter at the top, and each plays a note every few rows until it lands. A stream on the left sounds from the left.

There are no sound files. The program calculates every note. The rain stays silent until you ask for the sound, on every visit.

Next: [From a text file to a page](06-from-a-text-file-to-a-page.md)
