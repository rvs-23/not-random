# Manual tests

What to look at and listen to before a release, or after a change you can see. `npm test` covers the logic; this list covers what only a person can judge.

Go through it once on a computer and once on a phone. Nothing should flicker, jump, overlap or be cut off, and no page should scroll sideways.

## Home, `/`

| Do this | You should see |
|---|---|
| Load the page | The name, spelled by a field of characters, with light falling through them. The text below stays where it is while the page loads |
| Click an entry | Its row turns black, the field spells its name, and its words show under the field |
| Click **Close** | The name and the introduction come back |
| Tick **Timeline** | Entries along a line, with a light falling down it. Each year shuffles its digits once, as the light first passes. Untick it: the lists come back |
| Click **Pause**, at the bottom | The field and the light stand still, also after a reload |
| Click each link at the top | The right page or app opens |

## Walkthroughs, such as `/nebula/`

| Do this | You should see |
|---|---|
| Scroll to a drawing | Its lines draw themselves once, and no label is cut off |
| On a phone, swipe a drawing sideways | It fades out where there is more, and the fade goes at the end |
| Print the page (Cmd+P) | No site header, every drawing complete, no drawing split over two pages |
| Open an address that doesn't exist | "Nothing here", with a link back |

## Terminal, `/matrix/`

| Do this | You should see |
|---|---|
| Load the page | The loading screen fades into rain that is already falling. The browser doesn't offer to translate |
| Type `help`, then click a few underlined names | Each one runs, and its answer starts in view |
| Type `them` | A faint `e` right after it, on the same line. Tab or → takes it |
| Type `tell me about your projects` | The answer of `about`, not of `whoami` |
| Try every colour in `theme` | A short brightening, then rain, text and buttons all in the new colour, and easy to read |
| Click the three dots, one by one | The terminal hides; turns see-through; goes back to its usual size |
| Press Ctrl+\ twice | The terminal goes, and comes back |
| Drag the window smaller and larger | The rain always fills the screen and keeps falling |

## Rain

| Do this | You should see |
|---|---|
| Watch for a minute | Bright heads, trails that fade evenly, now and then a phrase. The characters stay in place: only the light moves |
| Try every name in `rain preset` | Eight clearly different kinds of rain, from almost still (`frozen`) to very fast (`storm`) |
| Try every name in `rain font` | Different characters, sharp, with no empty boxes |
| `rain size 40`, then reload | Large characters, still falling |
| `rain torch`, then move the pointer | Darkness, with a warm light that trails behind the pointer |
| `rain ripple`, then press Enter a few times | A soft round wave from a new place each time, never behind the terminal |
| `rain focus`, then type | The rain dims around the terminal, and comes back when you stop |
| `rain themefall`, then pick a theme | The new colour comes down with the rain |
| `rain startempty on`, then reload | One drop falls down the middle of an empty screen. Then the rain picks up, and the screen is full after about six seconds |
| `rain sound on`, then try each preset | Soft notes that follow the falling streams, different for each preset. Silence in another tab |
| `rain reset` | The usual rain. Every extra is off, and the sound too |

## Wallpaper

| Do this | You should see |
|---|---|
| `wallpaper`, then **Another** | A new picture each time, in the current theme and preset |
| **Save PNG** on a computer, then open the file at full size | A sharp picture with no smudges, 3840 × 2160 |
| `theme amber`, `rain preset storm`, `share`, then open the link in another browser | The same rain, in amber. After that the plain address shows the other browser's own rain again |

## Only on a phone

| Do this | You should see |
|---|---|
| Tap the text in the terminal | The keyboard stays closed |
| Type `th`, then tap the faint letters | `theme`, and the keyboard stays open |
| `theme inferno`, then `theme green` | The strips behind the clock and the address bar change with the page |
| Tap the input line | The keyboard opens, and you can see what you type |
| Drag a finger with `rain torch` on | The light follows it |
| `wallpaper phone`, then **Save PNG** | The share sheet. The saved picture fills the lock screen |
| Lock the phone with `rain sound on` | The sound stops |
| Lock the phone, wait a moment, and unlock it | The rain falls again within a second |
| Turn the phone sideways and back | Everything fits again, and the rain goes on |

## With less motion

Turn on Reduce Motion in the system settings, then reload.

| Do this | You should see |
|---|---|
| Open `/` | The name in the field, standing still |
| Open `/matrix/` | Still rain, with a line that says why and a **Start the rain** button |
| Press **Start the rain** | The rain falls, also after a reload |
| Type `reset` | Everything is back to the defaults, and the rain keeps falling |

## Fretboard, `/fretboard/`

| Do this | You should see |
|---|---|
| Load the page | A guitar neck on a wide screen, an upright one on a phone. Lights run along the strings, never more than two at once |
| Click **Sound is off**, then press a note and hold | Before you let go: the string swings, you hear its note, and the entry's words show |
| Pick one note after another, quickly | Each answers at once, and only the last one keeps a ring |
| Click **Pause** | The lights go and the strings stand still, also after a reload. The home page is paused too |
| Press Tab a few times | A dark ring around each note in turn |

## Shared links

| Do this | You should see |
|---|---|
| Paste `rvs23.dev` in a chat | The name in characters, with the title and one line of text |
| Paste `rvs23.dev/matrix/` in a chat | A picture of the terminal |
| Open `www.rvs23.dev` | The site, at `rvs23.dev` |
