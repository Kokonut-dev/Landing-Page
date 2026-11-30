# Kokonut — Home base

A quiet personal start page: search, six places, and a note that stays in your
browser. The copy is typed in, character by character, by three cursor agents
the first time it enters the viewport — then taken apart again if you scroll
back up.

## Run it

No build step, no dependencies, no images. Open `index.html`, or:

```bash
python3 -m http.server 8000
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: search, six places, scratch note, colophon. Elements marked `data-build="type"` get typed, `"reveal"` gets framed, `"panel"` gets framed as a block; anything inside `data-static` is printed immediately. |
| `styles.css` | Paper & ink editorial system: warm paper, oversized serif, hairline rules, film grain, midnight theme, and the depth field the page scrolls through. |
| `script.js` | The construction engine (cursor agents, measurement frames, typed text, scroll-linked deconstruction), plus the keyboard model, search, pins and scratch note. |

## The page

One screen holds the things you actually open a tab to do:

- **Search** — the hero. Four engines (Google, DuckDuckGo, GitHub, YouTube); your
  pick is remembered. The field is live from the first frame, before anything
  has finished being drawn.
- **Six places** — one bordered grid, one key each: press `1`–`6` to go, or
  click. They navigate in place, the way a speed dial should; `⌘`/`ctrl`-click
  still opens a new tab.
- **A clock** — top right, the only place the time appears.
- **Scratch** — one note that lives in `localStorage` and survives the tab
  closing. No account, no sync, nothing leaves the browser.
- **Colophon** — how the page is made, the keyboard map, the source link.

### Keys

| Key | Does |
| --- | --- |
| any letter | starts a search — the page is a start page, so the first thing you type is the first thing it does |
| `/` | focus search (needed before a query that starts with a digit) |
| `1`–`6` | open that place |
| `esc` | clear and let go of the field |
| `alt`+`r` | rebuild the page |
| `alt`+`s` | skip the build |
| theme toggle | paper / midnight, remembered |

## The build

The content starts as a blank sheet: the hero line and the six place names are
split per character and sit at zero until an agent has framed them and written
them. The chrome — wordmark, clock, theme toggle, the shortcut hints, each pin's
number and description — is printed immediately, so the page is usable at 0 ms
and only the things worth watching are drawn.

- Agents fly in from off-screen, frame the element with an SVG stroke, then
  either type its text character by character (with a live caret) or ink it in.
- Tasks unlock top-down as they touch the viewport, three at a time.
- Scrolling **up** re-arms the agents: work just below the fold is framed and
  erased again, so the page is never more finished than what you can see.
- A jump down the page speeds up the backlog automatically, then settles back to
  a walking pace once the reader is caught up.
- When everything is built the cursors fade out and the progress line hides.

### Cursors that do the work

- **Boxes are drawn by the cursor.** The frame is a path that starts at the
  corner nearest the hand; the pointer sits on the head of the stroke and pulls
  it around the box, corner ticks popping as it turns.
- **Text is written by the cursor.** The pointer sits at the writing position,
  one character behind the ink, and moves along the line with the caret. Long
  hops across a row snap, the way a hand flicks a mouse to the next column.
- One keystroke per character. Display lines are struck slowly (~70 ms), body
  copy settles into a quicker rhythm (~30 ms), and every beat is jittered, so
  nothing lands on a metronome.
- About 5% of keystrokes hold for a moment, long strings stall now and then, and
  about half of them get a **typo**: the wrong character lands in the accent
  colour, the agent notices, fixes it, and sometimes says `typo.`
- **Extra hands.** If the visible queue stays backed up for a second and a half,
  an anonymous cursor walks in from the right edge to help — up to three of them.
  They leave again once there is nothing waiting in view, so the page settles
  back to the three named cursors.
- Idle agents park as dimmed, tag-less cursors while work waits below the fold.
  They bump into each other (spring knock-back, a spark, the odd remark) and
  bicker in short speech bubbles, two voices at most.

## Why it looks like this

A start page lives or dies on the first three seconds, so the layout was rebuilt
around what people actually do on one — and around what the popular dashboards
get wrong.

- **The task moved above the fold.** Research on landing pages keeps finding
  that attention collapses at the fold (~57% above it, ~74% in the first two
  screens, NN/g). This page used to open with a poster: a two-line display
  greeting, a paragraph about itself, and a spec-sheet of Now/Where/Date — the
  search box sat below all of it. Now the search *is* the display type, first
  thing under the chrome, with the six places immediately beneath it.
- **Nothing blocks the first action.** New-tab dashboards get criticised for
  exactly this — extensions where focus lands on the wrong thing, pages that
  take a beat to become usable. The build animation here is the identity, but it
  never owns the search: the input is live at 0 ms, typing anywhere lands in it,
  `1`–`6` work while the page is still half-drawn, and the chrome and the
  speed-dial labels are printed instantly. Only the hero line and the six names
  are typed, and the first screen builds at 1.75× pace before settling.
- **One clear thing per screen.** iGoogle died of widget bloat, and today's
  dashboard extensions get the same note in reviews ("dense grid you configure
  before it looks like anything", "make turning off everything easier"). So
  there is no widget grid: search, six places, one clock. Everything else is on
  the second screen and quieter.
- **Speed dials are only fast if they are reachable.** Vivaldi and Opera users
  ask for number-key access to their dials for a reason — a chunk of pixels you
  have to aim at is slower than a key. Each pin carries its key.
- **Say it once.** The time used to appear three times and the city twice. Now
  each fact has one home.
- **Keep the exit cheap.** Pins navigate in place instead of opening a new tab,
  so a start page never leaves orphans behind.

What stayed: paper and ink, display serif against mono caps, hairline rules, and
text that is typed by a hand rather than faded in.

## The scroll

The page is not one flat sheet: the hero, the list and the footer sit on three
depth planes, and the wheel is the camera.

- Each plane rides its own camera ray from the middle of the screen, so a panel
  below the fold arrives small and off in the distance and grows into place,
  while the panel you just read tilts up, swells past the camera and burns off.
- The tilt is small and the curve is flat in the middle band, so a panel you are
  reading stays square and the text you are typing never drifts.
- While the wheel is actually moving everything surges toward the camera, picks
  up a little depth-of-field blur and dims at the edges, then settles flat again
  the moment you stop — the 3D is something the scroll does, not a state the
  page sits in.
- Behind it all, a fixed field of warm and teal haze drifts at two different
  rates, plus a vignette that comes up only while you are flying.
- All of it is a `requestAnimationFrame` loop reading `scrollY`: no libraries,
  no scroll listeners doing layout work, and `prefers-reduced-motion` turns the
  whole thing off (planes stay flat, the haze is not rendered).

## Credit

The effect is inspired by [cursor-swarm.js](https://github.com/ZhengLinLei/cursor-swarm.js)
by ZhengLinLei (MIT). This is an original implementation written for this page.
Type: Instrument Serif, Inter Tight and JetBrains Mono (Google Fonts).
