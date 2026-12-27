# 6. From a text file to a page

The home page arrives with every word in it. Who wrote that file?

**The short answer:** a program did. It reads text files, checks them, and fills them into HTML.

## What a person writes

Each job, degree, project and article is one text file. This is the top of one:

```yaml
# content/entries/swiss-re/nebula.md
title: Nebula, a retrieval assistant
kind: project
start: 2024-02
end: 2025
label: Swiss Re
logo: swissre.svg
skills: [Python, TypeScript, RAG, Semantic search, Palantir AIP]
```

These lines are facts. Below them there can be a longer text, in ordinary sentences.

## Check first

People make mistakes, so the program checks every file before it writes anything. I put three mistakes into the file above, and got this:

```
entries/swiss-re/nebula.md:
  - unknown skill
  - kind must be one of work, study, project, writing
  - start must be YYYY or YYYY-MM
```

The first line means: there is a field called `skill`, and I don't know it. I had written `skill:` instead of `skills:`. The other two are `projects` instead of `project`, and `Feb 2024` instead of `2024-02`.

The first mistake is the dangerous one. Without the check, nothing would break. The skills would just be missing from the page, and who notices something that isn't there?

If there is any mistake, no page is written. The program lists all of them at once, so you don't fix one only to meet the next.

## Fill it in

Now the facts must become HTML. The program does that with text that has holes in it:

```js
// portfolio/parts.js
  if (e.logo) return `<img class="logo" src="/content/logos/${esc(e.logo)}" alt="" width="28" height="28" decoding="async" />`;
```

`${...}` is a hole. This one takes the name of the logo, and the result is the label for a small picture. Another function makes a line of the list, with the logo in it. Another puts the lines under a heading. The last one returns one very long text, and that is `index.html`.

`esc` does the same job as `escapeHtml` in chapter 4.

## Headings that nobody wrote

The home page is divided into chapters: Ontologize, Swiss Re, University of Delhi. Those headings are not written down in any list. The program works them out from the dates:

1. Every place with a job or a degree is a chapter. The latest comes first.
2. A project made for that place goes there.
3. Any other project is a pet project. It goes to the latest chapter that had begun by then.

So a new job is only a new file. The page finds the right place for it.

<details><summary>Closer look: a job inside a degree</summary>

A chapter that lies completely inside another one, like a job during a degree, gets no pet projects. They go to the longer chapter around it.

</details>

<details><summary>Closer look: the longer text</summary>

If a file has a longer text, that becomes a page of its own, like [the one about Nebula](https://rvs23.dev/nebula/). It is written in Markdown, where `## The problem` is a heading.

The program doesn't search for `##` and replace it, because `##` can also stand in the middle of a sentence. It reads the text into a tree first, as the browser does in chapter 2. Then it can check every branch: is this link allowed, and does that picture exist? At the end it writes the tree out as HTML.

</details>

## The same words in the terminal

The terminal also shows skills, hobbies and links. It could ask for them when it opens, but such a request can fail. So the build puts the words inside the terminal's program:

```js
// portfolio/vite-plugin.js
    resolveId: (id) => (id === WORDS ? WORDS_ID : undefined),
    load: (id) => (id === WORDS_ID ? `export default ${JSON.stringify(result.words)};` : undefined),
```

The program asks for a file called `virtual:content`. No such file exists. The build makes it up at that moment, from the words it has just checked. If the terminal arrives, its words have arrived too.

Next: [The name](07-the-name.md)
