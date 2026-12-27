# 3. The skin

Type `theme amber` in the terminal. The text turns amber, and so do the icons, the scrollbar and the rain. There are eleven themes like this. How much has to change on the page for that?

**The short answer:** one name. Every colour is looked up through it.

## Rules

HTML says what is on the page. **CSS** says how it looks. A CSS file is a list of rules, and each rule says which elements it is for and what to do with them:

```css
/* matrix/css/style.css */
.content-container {
  color: var(--primary-color);
  font-size: var(--terminal-font-size);
  border-radius: 12px;
}
```

The dot means "everything with this name". Here that is the terminal window, and it gets round corners of 12 pixels. The other two lines don't give a colour or a size. They say where to look one up.

## The simple way, and where it hurts

You want eleven themes. The simple way is eleven style files: a green one, an amber one, and so on.

The terminal's style file has more than a thousand lines. Now you have eleven copies, and they are nearly the same. When a button sits one pixel too low, you fix it eleven times.

What is really different between two themes? A handful of colours. So give each of those colours a name, use the names everywhere, and write down in one place what they stand for:

```css
/* matrix/css/themes.css */
body.theme-green {
  --primary-color: #0f0;
  --primary-color-rgb: 0, 255, 0;
  --secondary-color: #00ffff;
  --hover-color: #33ff33;
  --matrix-rain-glow-color: #9fff9f;
  --background-color: #000;
```

A name that starts with `--` is a **variable**. `var(--primary-color)` means "the colour that this name stands for now".

`body.theme-green` means "the body of the page, while it has the name `theme-green`". So to change the theme, a program takes that name off and puts another one on:

```js
// matrix/js/controller/terminalController.js
document.body.classList.add(`theme-${name}`);
```

The browser looks up every `var(...)` again, and the whole page has new colours.

## What CSS can't reach

One thing doesn't follow: the rain. It is paint on a canvas, and to the browser that is only coloured dots. No rule can change the colour of a letter there.

So `theme` does one more thing. It tells the rain to read the new colours and paint with them from now on. The rain reads the same variables as the page, and `--matrix-rain-glow-color` is there only for the rain.

## If you want more

<details><summary>Closer look: the glass</summary>

You can see the rain through the window, but blurred. That takes a background that lets some light through, and one line:

```css
/* matrix/css/style.css */
  backdrop-filter: blur(18px) saturate(1.4);
```

It blurs whatever is behind the window, before the window is drawn on top.

</details>

<details><summary>Closer look: phones</summary>

CSS can measure in hundredths of the screen: `90vw` is 90% of its width, and `100vh` is all of its height. A rule can also have a condition. This one is for screens up to 767 pixels wide:

```css
/* matrix/css/style.css */
@media (max-width: 767px) {
  .content-container {
    width: 90vw;
```

There the window takes 90% of the width. On a large screen it takes 69%.

The height was harder. On a phone, the address bar comes and goes, so the screen has two heights. `vh` always means the larger one, and then the bar hides part of the page. So the height is given twice:

```css
/* matrix/css/style.css */
  height: 100vh;
  /* 100vh also counts what a phone's address bar covers. */
  height: 100dvh;
```

`dvh` is newer and counts only what you can see. An old browser doesn't know that word, skips the line and keeps the first one.

</details>

<details><summary>Closer look: people who get dizzy</summary>

Moving things on a screen make some people feel ill. They can say so in the settings of their phone or computer, and a page can ask for that setting:

```css
/* matrix/css/style.css */
@media (prefers-reduced-motion: reduce) {
```

For them the prompt doesn't blink, and the rain is a still picture. `rain motion on` starts it anyway.

</details>

Next: [From a key to an answer](04-from-a-key-to-an-answer.md)
