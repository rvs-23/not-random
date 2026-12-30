# Gotchas

What went wrong while building this site, why, and what the code does about it. Read the part you are about to change. How things work is in [timeline.md](timeline.md) and [matrix.md](matrix.md).

## Contents

- [Phones](#phones)
- [The rain](#the-rain)
- [The terminal](#the-terminal)
- [The portfolio](#the-portfolio)
- [Build and hosting](#build-and-hosting)
- [Tests](#tests)

## Phones

**The rain froze on an iPhone with large characters.** Each character is kept as a picture, and `rain font combined` with `rain size 40` needed 585 MB of them. An iPhone gives all canvases together roughly 384 MB, then answers `getContext()` with `null`. The pictures now stay under 150 MB ([`sprites.js`](../matrix/js/rain/sprites.js)). A canvas that is no longer needed gets `width = 0`, because Safari is slow to give the memory back by itself.

**The rain stood still, and it looked broken.** The phone had Reduce Motion on. The still picture was meant for that, but nothing said so. Now the terminal says why and offers **Start the rain**. `reset` used to stop the rain again, which looked just as broken, so it leaves that one choice alone.

**The keyboard opened by itself.** Any `input.focus()` opens it. Use `focusInput()` from the controller, which does nothing on a phone. Only a tap on the input line opens the keyboard.

**The rain could stay frozen after a pause.** It pauses while the page is hidden, and an iPhone doesn't always announce that the page is back. Seen in a test, never on a phone. While paused, the rain now also looks for itself, once a second.

**The bottom of the page was cut off.** `100vh` also counts what the address bar covers. The layout uses `100dvh`, with `100vh` above it for older browsers. Neither knows about the on-screen keyboard, which slides over the page.

**Older iPhones never got past the loading screen.** Vite translates new syntax, not new functions. `Object.hasOwn` and `.at()` need iOS 15.4, `AbortSignal.timeout` needs iOS 16. Check a function's age before using it.

**Safari's bars kept the old theme's colour.** On an iPhone, Safari colours the strips behind the clock and the address bar. It goes by elements that are `position: fixed` at the edge, and looks at them once. The terminal never scrolls, so everything there is `absolute`, and Safari follows the page's background instead. A browser test makes sure it stays that way.

**A tap on the faint letters closed the keyboard, and the word stayed as it was.** After `touchend`, an iPhone moves the focus to what was tapped, and the click gets lost. The word is now finished at `touchend`, which also cancels the rest.

**Every command began with a capital letter.** An input needs `autocapitalize="none"`, or an iPhone treats it as a sentence.

**A canvas can't be as tall as the timeline.** Phones limit its size. The one with the falling light is only as tall as the light's trail, and moves along ([`line.js`](../portfolio/client/line.js)).

**Enter sent a command that wasn't finished.** With a Chinese or Japanese keyboard, Enter picks a character first. The terminal ignores keys while `isComposing` is true, or `keyCode` is 229, which is how Safari says it. Not on phones: some keyboards there compose every word.

## The rain

**One failed frame stopped it for good.** The loop asked for the next frame at its end, so an error before that line was the last thing it did. It now asks first.

**It fell twice as fast on a 120 Hz screen.** The browser calls once per screen refresh. The rain counts its own time, 60 ticks a second ([`clock.js`](../matrix/js/rain/clock.js)).

**It ran at 19 frames a second on a 4K screen.** A canvas glow (`shadowBlur`) is slow, and a screen has thousands of characters. Each one is drawn once with its glow and then copied. Anything that changes the colours or the size throws those pictures away, so never do that every frame.

**Safari had no soft light.** Its canvas ignores `filter: blur()`. [`bloom.js`](../matrix/js/rain/bloom.js) blurs by shrinking the picture and enlarging it again.

**The first characters came in the wrong font.** A canvas doesn't load fonts. The rain asks for its font with `document.fonts.load()` and waits 1.5 seconds at most.

**On a slow connection the rain was green, whatever the theme.** Safari runs a module script without waiting for the stylesheet, so there were no colours to read yet, and no rain font either. `main.js` now waits for it.

**The page was bare and white while the stylesheet was on its way.** Safari shows what it has. A few lines of style inside [`index.html`](../matrix/index.html) keep it black and hidden until the real ones arrive.

**Two rains fell at once.** `start()` waits for a font, so a second call can overtake the first. Each call takes a number and gives up when a newer one exists. Always `await` it, or mark it with `void`; lint checks this.

**Changing the theme twice in a row stopped it.** With `rain themefall`, the old colours are copied from the last theme's pictures. If nothing had been drawn yet, that copied from an empty canvas, which throws.

**Turning the sound on dropped frames.** All notes were made at once. Each is now made the first time it plays.

**Wallpapers had smudges.** Some characters were caught halfway into another one. `field.settle()` finishes every change before a picture is taken.

**Wallpapers had odd sizes in Brave.** Brave tells every site a made-up screen size. `wallpaper` doesn't ask: it has a list of sizes, and takes any you type.


## The terminal

**Output is HTML.** `appendToTerminal` uses `innerHTML`, so whatever a visitor typed goes through `escapeHtml` first.

**Typing `constructor` ran something.** Every object has names like that built in. Look up typed words with `own()` from `utils.js`, never with plain `obj[key]`.

**The browser offered to translate the page.** The loading screen fills with katakana, and that is what the browser reads. `/matrix/` says no twice: Chrome only looks at `<meta name="google" content="notranslate">`, Firefox at `translate="no"` on `<html>`.

**Taps on the rain did nothing.** The canvas has `pointer-events: none`, so clicks reach the terminal. Listen on `document` instead.

**An effect disappeared without an error.** Code called `rainEngine?.pulse?.()` after `pulse` had been removed, and an optional call to nothing is silent. Before you remove something, search for its name on its own, not for `.name(`. A test in [`contract.test.js`](../tests/contract.test.js) reads the commands and fails if they call something that is gone.

**Tab completion got stuck on one word.** Setting `input.value` from code doesn't fire `input`, so the completed word was read as newly typed. The controller remembers what it filled in.

**Long answers opened at their end.** The output scrolls so that the command stays in view.

**100% opacity could come back as 1%.** The saved value is a share, 0 to 1. A visitor types a percentage, so `1` means 1%. Read each its own way.

**Hidden commands gave themselves away** in Tab completion, in "did you mean" and in the manuals. They are listed once, in `EGGS`, and whatever suggests a command leaves those out.

**The page without JavaScript still showed the terminal.** The build moves the stylesheet below the `<noscript>` styles, so those need `!important`.

## The portfolio

**`.generated/` is wiped on every run.** Edit `content/` or `portfolio/`, never the files in it.

**A misspelt key stops the build.** That is on purpose: `draf: true` would ship a draft as finished. A new field must be added to `KEYS` in [`content.js`](../portfolio/content.js).

**"Nested mappings are not allowed" in an entry.** A sentence with a colon stands on a plain line of its facts, and YAML reads the colon as a new field. Put `>-` after the field's name and the sentence below it, indented.

**A `:::` block without its closing `:::`** used to swallow the rest of the page. It stops the build.

**An entry sits lower than expected.** A bare year sorts as January, so `2023` comes below `2023-03`.

**The newest year is 2027 until 2028 begins,** then the year of the build. Anything still `present` sits there. It is set in [`timeview.js`](../portfolio/timeview.js).

**A year on the timeline shows the wrong digits.** They shuffle for a moment, the first time the light passes. That is the design.

**A new symbol looks different from the rest.** The fonts are cut down to the characters the site uses, so the browser borrows it from another font. Add it to the font file. If the font never had it, as with the arrows in Jost, put it in a small file of its own with a `unicode-range` ([`fretboard.css`](../portfolio/fretboard.css)).

**The text jumped while its font loaded.** The font shown first was wider, so lines broke elsewhere. A stand-in with `size-adjust` has nearly the same width ([`paper.css`](../portfolio/paper.css)). Its bold needs `local("Arial-BoldMT")` as well as `local("Arial Bold")`: browsers know it by different names.

**The Close button did nothing.** The name stands behind the drawn field, invisible. In a wider font it took two lines, hung over the words below and caught the clicks. Its size in [`home.css`](../portfolio/home.css) has to keep it on one line, so check it again with every new font.

**The focus ring was there, but invisible.** An outline without a colour takes the text's colour, which is white on the black notes. Name the colour.

**Text on a walkthrough page sits in the wrong place.** The page has three columns: the date, the text and the margin. Text goes in the middle one, margin notes in the last.

**Drawings looked cut off on a phone.** They scroll sideways, because shrinking them would make the labels too small to read, but nothing said so. The side with more now fades out ([`scroll.js`](../portfolio/client/scroll.js)). The fade is a mask, and a mask also hides the focus ring, so it goes while the drawing has the keyboard.

**The fretboard felt slow to click.** A click only counts when the mouse is let go, about 90 ms after the press. Notes now answer `pointerdown`, for a mouse only: a finger that goes down may be about to scroll. The browser focuses the pressed link after that event, so moving the focus elsewhere has to wait for a `setTimeout`.

## Build and hosting

**Unknown addresses showed the home page.** Cloudflare Pages does that when there is no `404.html`, so the build writes one. Before that, even a missing JSON file came back as a page with status 200.

**A dead link reached the live site.** Cloudflare only runs the build, not the tests. What must never ship is checked in [`check-dist.mjs`](../tests/check-dist.mjs), which is part of the build.

**The browser console shows one blocked script on every page.** Cloudflare adds its bot check to each page, and the security policy in [`_headers`](../public/_headers) allows no inline scripts. It is harmless.

**Pressing a link left a 503 in the console.** Cloudflare's Speed Brain asked the browser to fetch the next page early, then refused, because the page wasn't in its cache. The page itself still opened. Speed Brain is turned off in Cloudflare's dashboard.

**A script or picture from another site doesn't load.** The security policy blocks it. Keep files on this site, or add the address to `_headers`.

**`_headers` and `_redirects` do nothing on your own computer.** Only Cloudflare reads them. Test them on a pull request's preview.

**The live site isn't quite the preview.** On the real address Cloudflare also adds its analytics and that bot check, and it would rewrite the email links.

**The email link needed JavaScript.** Cloudflare hides addresses from robots by scrambling them, and a script of its own puts them back. Every page now starts with the comment `<!--email_off-->`, which Cloudflare takes as a no ([`templates.js`](../portfolio/templates.js)).

**`www.rvs23.dev` is a redirect rule in Cloudflare's dashboard,** not in this repo.

**Small files end up inside the page or its CSS.** Vite turns most pictures and fonts under 4 KB into `data:` addresses, which is why the policy allows those.

## Tests

**A browser test must be silent.** Replace `AudioContext`, or start the browser muted. The fretboard plays when a note is clicked.

**A check on the live site sees Cloudflare's scripts too.** Ignore the blocked bot check, and only that.

**What a test can't see** is in [manual-tests.md](manual-tests.md).
