# 1. Opening the site

You type `rvs23.dev` and press Enter. A moment later you see a name, and below it a list of jobs, degrees and projects. Where did that come from?

**The short answer:** your browser asked for a file, and a computer sent it. The file was finished before you asked.

![The home page: a name spelled in a field of small characters, and work, study and projects listed by chapter](../images/home.png)

## Only files

First your browser looks up which computer answers to the name `rvs23.dev`, as you would in a phone book. It finds one that belongs to Cloudflare, a company that keeps a folder with the finished site. Your browser asks for `/`, the front page, and gets a file called `index.html`. (HTML is the language that web pages are written in. The next chapter shows some.)

No program ran there to put your page together. You can check this. Open the home page and choose **View Page Source** in your browser. Every word of the page is in the file.

Why build a site like this? Think of what can go wrong at three in the morning. A program can crash. A database can fill up. A folder of files can do neither, so nobody has to get up.

The price is that the page can't know who you are, and can't keep anything for you. For a page about a person, that is fine.

## Two pages that work in opposite ways

The site also has a terminal, at [`/matrix/`](https://rvs23.dev/matrix/), with green code raining behind it. It is made of files too, but look at what is in them. (JavaScript, in the third line, is the programming language that browsers can run.)

| | Home page | Terminal |
|---|---|---|
| Its HTML file holds | every word you read | an almost empty page |
| The work is done | before you come | in your browser, while you watch |
| Without JavaScript | you can still read it | it can't work, and says so |
| Its code is in | `portfolio/` | `matrix/` |

Each way fits its page. A page about someone should open everywhere, so the words are simply there. A terminal has nothing to show until you type.

## Who made the files?

If nothing puts the page together when you ask, something did it earlier. That is a program on the developer's side, and running it is called the **build**.

```mermaid
flowchart LR
    content["<b>content/</b><br/>text files"] --> portfolio["<b>portfolio/</b><br/>writes the pages"]
    content --> matrix["<b>matrix/</b><br/>the terminal"]
    portfolio --> vite["<b>Vite</b><br/>packs it all"]
    matrix --> vite
    vite --> dist["<b>dist/</b><br/>the finished folder"]
    dist --> cf["<b>Cloudflare</b><br/>sends it to you"]
```

Read it from left to right. The words are in text files. `portfolio/` turns them into pages. The terminal takes its words from there too, so a link is written down only once. Vite is a ready-made tool that packs everything into one folder, and Cloudflare sends that folder out.

The rest of the book opens these boxes: the terminal in chapters 2 to 5, the home page in 6 and 7, and the way to Cloudflare in 8.

Next: [The page](02-the-page.md)
