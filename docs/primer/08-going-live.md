# 8. Going live

Someone changes a line on a laptop. A few minutes later everyone can see it at rvs23.dev. What if the change is wrong?

**The short answer:** it has to pass a row of checks first, and then a person says yes.

```mermaid
flowchart LR
    change["a change"] --> pr["<b>pull request</b><br/>a proposal"]
    pr --> checks["<b>checks</b><br/>by GitHub"]
    pr --> preview["<b>preview</b><br/>a copy of the site"]
    checks --> merge["<b>merge</b><br/>a person says yes"]
    preview --> merge
    merge --> live["<b>live</b>"]
```

The code is kept on GitHub, a site that stores every version of it. The version that is live is called `main`.

A **pull request** is a proposal: "I would like to change these lines of `main`". Saying yes to it is called a **merge**. But first, two things happen by themselves. GitHub runs the checks. Cloudflare builds a copy of the site with the change in it, at its own address, so you can look at it.

If a check fails, the change can't go in. That is also true for the owner of the site.

## Four checks

1. **Is it clean?** A program reads the code without running it. It finds a name that is never used, for example.
2. **Do the pieces fit?** In the files that are marked for it, it finds a function that needs a number and gets a text.
3. **Does it still do what it did?** These are the tests.
4. **Can it be built?** The site is built, and a program walks through the finished folder. Does every link lead somewhere? Can you get to every page?

The last one is there because good code can still make a bad site.

## What a good test looks like

The most useful tests here compare two things that must agree:

```js
// tests/contract.test.js
  it("every visible command appears in help (aliases exempt)", () => {
```

Sooner or later someone adds a command and forgets to add it to `help`. This test tells them.

This book has such a test too. It takes every piece of code you have read here and looks for it in the real files. If the code changes and the book doesn't, the test fails.

## What the tests missed

One day the rain stood still on an iPhone, with very large letters. All tests had passed.

You know the cause from chapter 5: the program draws each letter once at 20 steps of brightness and keeps the pictures. With the largest set of letters at a large size, those pictures needed 585 megabytes. An iPhone gives a page about 384 megabytes for all its canvases. After that it gives no more, and it doesn't say why.

Now the program works out the size first, and draws smaller pictures if they need more than 150 megabytes. There is a test for that today. There was none before, because nobody knew about the limit.

So some things are still looked at by a person. There is a [list for that](../manual-tests.md), and a [list of what went wrong before](../gotchas.md).

## After the yes

Cloudflare builds the site again and shows the new folder to everyone.

<details><summary>Closer look: how your browser notices a new file</summary>

To be fast, a browser keeps files it has loaded. So how does it learn that something has changed?

The page itself keeps its name, so the browser asks for it again. The styles, scripts and fonts are different. The build puts a fingerprint of the contents into their names, like `paper-DH0zlDVm.css`. When the contents change, the name changes, and the new page asks for a file that your browser has never seen. A file with the same fingerprint is always the same, so your browser may keep it for a year.

</details>

<details><summary>Closer look: which programs may run</summary>

With every page, Cloudflare also sends a list of what the browser may allow:

```
# public/_headers
script-src 'self' https://static.cloudflareinsights.com;
```

Programs may come from this site and from Cloudflare's visitor counter, and from nowhere else. Chapter 4 showed how the terminal makes a stranger's text harmless. If that ever fails, the browser still refuses to run it.

</details>

That is the whole site. Text files go in, and a folder comes out. How much of it stayed with you? There is a [quiz](quiz.md).
