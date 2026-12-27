# Quiz

46 questions about [the book](README.md), in the order of its chapters. The answer is folded away under each question. Questions that begin with "Closer look" are about the folded parts of a chapter.

- [Opening the site](#opening-the-site)
- [The page](#the-page)
- [The skin](#the-skin)
- [From a key to an answer](#from-a-key-to-an-answer)
- [The rain](#the-rain)
- [From a text file to a page](#from-a-text-file-to-a-page)
- [The name](#the-name)
- [Going live](#going-live)

## Opening the site

**1. Which program puts the home page together at the moment you ask for it?**

<details><summary>Answer</summary>

None. Cloudflare sends a file that was finished earlier.

</details>

**2. Nothing has to run for this site. What does it gain, and what does it give up?**

<details><summary>Answer</summary>

Nothing can crash at night. In return the page can't know who you are or keep anything for you.

</details>

**3. Why is every word in the home page's file, but hardly any in the terminal's?**

<details><summary>Answer</summary>

The home page should be readable everywhere, also without JavaScript. The terminal has nothing to show until you type.

</details>

**4. What is the build?**

<details><summary>Answer</summary>

The program that turns text files into finished pages and packs them into one folder. It runs at every change, before you visit.

</details>

## The page

**5. You type `skills` and read the answer. Why isn't it in `matrix/index.html`?**

<details><summary>Answer</summary>

The file only describes an empty page. A program adds the answer to the tree when you ask for it.

</details>

**6. What is the DOM?**

<details><summary>Answer</summary>

The tree that the browser builds in memory from the HTML file. When a program changes it, the screen changes.

</details>

**7. What does the browser know about the letters in the rain?**

<details><summary>Answer</summary>

Nothing. They are paint on a canvas, and there the browser only knows the colour of each dot.

</details>

**8. Why is the loading screen removed last?**

<details><summary>Answer</summary>

So that the first rain you see is already falling.

</details>

**9. Closer look: you paste a link into a chat and a card with a title appears. Where does the title come from?**

<details><summary>Answer</summary>

From the head of the HTML file, the part that is never drawn.

</details>

## The skin

**10. Why not write one full style file for each theme?**

<details><summary>Answer</summary>

Every correction would have to be made eleven times. Only a few colours differ, so only those are listed for each theme.

</details>

**11. What does `var(--primary-color)` mean?**

<details><summary>Answer</summary>

The colour that this name stands for now.

</details>

**12. What does the `theme` command change on the page?**

<details><summary>Answer</summary>

One name on the body. The browser then looks up every colour again.

</details>

**13. Why does `theme` have to tell the rain about the new colours?**

<details><summary>Answer</summary>

The rain is paint on a canvas, and CSS can't change paint. Its program has to paint with the new colours.

</details>

**14. Closer look: why is the height written twice, first `100vh` and then `100dvh`?**

<details><summary>Answer</summary>

`dvh` counts only what you can see on a phone. An old browser skips the line it doesn't know and keeps the first.

</details>

## From a key to an answer

**15. How does the terminal learn that a key was pressed?**

<details><summary>Answer</summary>

It has asked the browser to call a function when that happens. Such a moment is called an event.

</details>

**16. Why are the commands in one table?**

<details><summary>Answer</summary>

Running a command, the Tab key and the hint after a typing mistake all need the same list. With one table they can't disagree.

</details>

**17. You type `<b>hello</b>`. What do you see, and why?**

<details><summary>Answer</summary>

Exactly what you typed. `escapeHtml` turns `<` into `&lt;`, so the browser shows the sign and doesn't read it as a label.

</details>

**18. Why would it be dangerous without that?**

<details><summary>Answer</summary>

A label can carry a program, and it would run on the page.

</details>

**19. How does `ask` understand `how do I reach you`?**

<details><summary>Answer</summary>

It doesn't understand it. It counts which topic has the most of its words in the question, and `reach` belongs to `contact`.

</details>

**20. Closer look: what could go wrong if someone types `constructor`?**

<details><summary>Answer</summary>

Every JavaScript object has some names that nobody put there, and that is one of them. `own` makes sure that only real commands are found.

</details>

## The rain

**21. What moves in the rain?**

<details><summary>Answer</summary>

Only the light. Each letter stays in its cell.

</details>

**22. What is a stream?**

<details><summary>Answer</summary>

Little more than the row it has reached. The cell in that row gets a new letter and full light.

</details>

**23. Each step leaves a cell 96% of its light. Why not take away a fixed amount?**

<details><summary>Answer</summary>

With 96%, a bright cell drops fast and a dim one lingers. That is how glowing things cool.

</details>

**24. On a screen that draws 120 times a second, how fast does the rain fall?**

<details><summary>Answer</summary>

As fast as anywhere. It has its own clock with 60 steps a second, so every other call has nothing to do.

</details>

**25. How can thousands of glowing letters be drawn 60 times a second?**

<details><summary>Answer</summary>

Each letter is drawn once at 20 steps of brightness. After that the pictures are only copied.

</details>

**26. What is the difference between `storm` and `frozen`?**

<details><summary>Answer</summary>

A list of numbers. The same program draws both.

</details>

**27. Closer look: why are the ends of the trails ragged?**

<details><summary>Answer</summary>

Below 12%, each cell has a 15% chance at every step to go out. Neighbours go out at different moments.

</details>

**28. Closer look: why does the loop ask for the next call before it draws?**

<details><summary>Answer</summary>

If drawing fails, the next call is already on its way, and the rain goes on.

</details>

**29. Closer look: how do you blur a picture without a blur tool?**

<details><summary>Answer</summary>

Make it small, then large again.

</details>

**30. Closer look: the rain is random. How can the same wallpaper be drawn twice?**

<details><summary>Answer</summary>

A computer's random numbers follow from a seed. The code under the wallpaper is that seed.

</details>

## From a text file to a page

**31. Someone writes `skill:` instead of `skills:`. Why does the build stop?**

<details><summary>Answer</summary>

Otherwise the skills would be missing from the page, and nobody notices something that isn't there.

</details>

**32. One file has a mistake. What happens to the other pages?**

<details><summary>Answer</summary>

No page is written until it is fixed.

</details>

**33. Where in the code are the headings of the home page written down?**

<details><summary>Answer</summary>

Nowhere. The program works them out from the jobs and degrees and their dates.

</details>

**34. A new job starts. What has to change on the site?**

<details><summary>Answer</summary>

There is one new text file. The page finds the right place for it.

</details>

**35. Where does `virtual:content` come from?**

<details><summary>Answer</summary>

The build makes it up, from the words it has just checked. It becomes part of the terminal's program.

</details>

**36. Closer look: why is Markdown read into a tree first?**

<details><summary>Answer</summary>

`##` can also stand in the middle of a sentence. In a tree it is clear what is a heading, and every link and picture can be checked.

</details>

## The name

**37. Which characters in the field spell the name?**

<details><summary>Answer</summary>

None. Some are dark and some are pale, and you see the dark ones as a shape.

</details>

**38. How does the program know which cells are part of the name?**

<details><summary>Answer</summary>

It writes the name on a hidden canvas and measures how much ink is in each cell.

</details>

**39. The light makes every cell dark. Why does only the name stay?**

<details><summary>Answer</summary>

Each cell goes back to how dark it should be. For a cell in the name that is dark, for the others it is pale.

</details>

**40. What do you see if the program never starts?**

<details><summary>Answer</summary>

The name as an ordinary heading. It was in the page all along.

</details>

**41. Closer look: how does the field stay fast?**

<details><summary>Answer</summary>

Each character is drawn once per tone and then copied, and cells that look the same as before are skipped.

</details>

## Going live

**42. A check fails, but the owner of the site is in a hurry. What can they do?**

<details><summary>Answer</summary>

Fix it. The change can't go in before the checks pass, whoever made it.

</details>

**43. The code passes every test. Why is the finished folder checked too?**

<details><summary>Answer</summary>

Good code can still make a bad site, for example with a link that leads nowhere.

</details>

**44. What do the most useful tests here do?**

<details><summary>Answer</summary>

They compare two things that must agree, such as the commands and the list in `help`.

</details>

**45. Why did no test find the rain that stood still on an iPhone?**

<details><summary>Answer</summary>

Nobody knew that a phone limits the memory of its canvases, so nobody had written a test for it.

</details>

**46. Closer look: a style file may stay in your browser for a year. How do you get a new one?**

<details><summary>Answer</summary>

Its name holds a fingerprint of its contents. New contents make a new name, and the new page asks for that.

</details>
