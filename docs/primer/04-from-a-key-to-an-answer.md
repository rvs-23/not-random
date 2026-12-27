# 4. From a key to an answer

You type `contact`, press Enter, and a few lines appear. What happened in between?

**The short answer:** the program looks up the word in a table, runs the function it finds there, and hangs the result on the page.

## Waiting for a key

The program doesn't keep checking the keyboard. It has asked the browser to call it:

```js
// matrix/js/controller/terminalController.js
state.elements.input.addEventListener("keydown", handleCommandInputKeydown);
```

This says: when a key goes down in this box, run that function. The browser calls such a moment an **event**.

For most keys the function does nothing, and the browser writes the letter. For Enter it takes the text, empties the box and passes the text on:

```js
// matrix/js/controller/terminalController.js
const fullCommandText = state.elements.input.value.trim();
setInput("");
submitCommand(fullCommandText);
```

## Finding the function

Now there is a word, `contact`. Somewhere there is a function that answers it. How do you get from one to the other?

The simple way is a row of questions. Is it `contact`? Do this. Is it `skills`? Do that. For three commands this is fine. But the Tab key also needs a list of all commands, to complete a word. So does the hint after a typing mistake. Now you have three lists, and one day they disagree.

So there is one table, with a function next to each name:

```js
// matrix/js/commands/0_index.js
  const commands = {
    // ...
    whoami: whoamiCommand,
    skills: skillsCommand,
    skilltree: skillTreeCommand,
    hobbies: hobbiesCommand,
    contact: contactCommand,
```

All three read this table. Finding the function is one line:

```js
// matrix/js/controller/terminalController.js
const command = own(state.commands, commandName);
```

`help` does keep a list of its own, because it sorts the commands into groups. A test checks that it agrees with the table. Chapter 8 comes back to that.

<details><summary>Closer look: why own(...) and not simply commands[commandName]?</summary>

In JavaScript every object has some names that nobody put there, such as `constructor`. If a visitor types `constructor`, a simple look-up finds something, and the program would try to run it. `own` only finds what was really put in the table.

</details>

## Writing the answer

This is a whole command, `about`:

```js
// matrix/js/commands/about.js
export default function aboutCommand(_args, { appendToTerminal }) {
  appendToTerminal('<div>The plain version of this site (work, things built, notes): <a href="/">rvs23.dev/</a></div>');
}
```

It gets the words you typed after its name, and the tools it may need. The most important tool is `appendToTerminal`, which makes a new branch and hangs it on the tree from chapter 2:

```js
// matrix/js/controller/terminalController.js
  const lineDiv = document.createElement("div");
  lineDiv.classList.add(type);
  lineDiv.innerHTML = htmlContent;
  // ...
  output.appendChild(lineDiv);
```

The tree has changed, so the screen changes, and you see the answer.

## The dangerous line

`innerHTML` means "read this text as HTML". That is how an answer can contain a link. It is also dangerous.

The terminal repeats what you type. Suppose you type `<b>hello</b>`. Read as HTML, that shows a bold **hello** and no labels. Bold is harmless, but a label can also carry a program. If a stranger could get such a label onto the page, their program would run there.

So all text from outside goes through this first:

```js
// matrix/js/utils.js
export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
```

`&lt;` means "show the sign <, and don't start a label". You see exactly what you typed, and nothing runs.

## When it isn't a command

Type `how do I reach you`. No command has that name, but you get the contact list. Is there an AI behind it?

No. The line goes to a command called `ask`, which has a few words for each topic:

```js
// matrix/js/config/index.js
    { keywords: ["contact", "reach", "email", "touch", "connect", "linkedin"], command: "contact" },
```

It counts how many of these words are in your question, and the topic with the most wins. `reach` is one, and no other topic has any. This is simple, it is instant, and you can always see why it gave its answer.

If no word fits, `ask` searches the skills and hobbies, then looks for a command with a similar name. If that fails too, it says that it doesn't know.

Next: [The rain](05-the-rain.md)
