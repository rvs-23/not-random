# 2. The page

This is the terminal, just after someone typed `skilltree se`.

![The terminal: a glass window with a tree of skills in green, over a screen full of falling characters](../images/terminal.webp)

The file behind it is [`matrix/index.html`](../../matrix/index.html). It has about 140 lines. Search it for "Python" and you find nothing, although Python is on the screen. How can that be?

**The short answer:** the file describes an empty page. The browser turns it into a tree in memory, and programs keep adding to that tree.

## Text with labels

HTML is text in which the pieces have labels. This is the `$` in front of the line where you type:

```html
<!-- matrix/index.html -->
<span class="prompt-arrow">$</span>
```

`<span>` says that a piece of text starts, and `</span>` says that it ends. `prompt-arrow` is a name, so that other files can refer to it. Other labels mark a button, a link or a heading. That is most of HTML.

## A living tree

Labels can sit inside labels, so the file has the shape of a tree. The browser reads the file once and builds that tree in memory. It is called the **DOM**. For the terminal it looks like this:

```mermaid
flowchart TD
    body --> loader["loading-screen<br/>what you see first"]
    body --> canvas["matrix-canvas<br/>the rain"]
    body --> window["contentContainer<br/>the terminal window"]
    body --> nav["minimal-nav<br/>the icons at the bottom"]
    window --> output["terminal-output<br/>the answers"]
    window --> prompt["prompt-line<br/>where you type"]
```

What you see on the screen is this tree. If a program changes the tree, the screen changes with it. The file on the disk stays the same.

Here is the place for the answers:

```html
<!-- matrix/index.html -->
<pre id="terminal-output" role="log" aria-live="polite" aria-label="Terminal output" tabindex="0"></pre>
```

There is nothing between the two labels. When you type a command, a program makes a new branch with the answer and hangs it here. That is why "Python" is on the screen and not in the file.

<details><summary>Closer look: what are role and aria-live for?</summary>

They are for people who can't see the screen. A screen reader is a program that reads a page out loud. `aria-live="polite"` tells it to read new answers as they appear, once it has finished its sentence.

</details>

## One branch is different

`matrix-canvas` is a **canvas**, a rectangle that programs paint on. The rain goes here.

The browser knows what a button is, and which word you are pointing at. For a canvas it only knows the colour of each dot. It has no idea that there are letters in the rain. Remember this. It comes back in chapters 3, 5 and 7.

## Letting the programs in

Near the end of the file, this line starts the first program:

```html
<!-- matrix/index.html -->
<script type="module" src="/matrix/js/main.js"></script>
```

`main.js` loads the settings of the rain, starts the rain behind the loading screen, and gets the prompt ready. Then it removes the loading screen. So the first rain you see is already falling.

<details><summary>Closer look: the part of the file you never see</summary>

At the top there is a **head**. Nothing in it is drawn. It is for other programs:

```html
<!-- matrix/index.html -->
<meta property="og:title" content="Rv's Matrix Terminal Portfolio" />
```

When you paste a link into a chat and a card with a title appears, the chat has read lines like this one.

Another line is there because of the Japanese characters on the loading screen. Browsers saw them and offered to translate the page. The file asks them not to, and it asks twice, because Firefox listens to the first line and Chrome to the second:

```html
<!-- matrix/index.html -->
<html lang="en" translate="no">
<meta name="google" content="notranslate" />
```

</details>

Next: [The skin](03-the-skin.md)
