# Kokonut — Home base

A quiet personal start page: search, six places (one of them a folder), and a
note that stays in your browser. Reload it and the whole page is built in front of you — drawn, typed and
inked by three cursor agents — then taken apart again if you scroll back up.

## Run it

No build step, no dependencies, no images. Open `index.html`, or:

```bash
python3 -m http.server 8000
```

The stylesheet and script are linked with a version query (`styles.css?v=…`,
`script.js?v=…`). Bump it whenever either file changes: browsers hold on to a
cached CSS file against a freshly fetched page, which shows up as new markup
with no styles at all.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: search, six places, scratch note, colophon. Every visible element carries `data-build="type"` (written), `"reveal"` (framed and inked) or `"panel"` (framed as a block) — nothing is printed ahead of the animation. |
| `styles.css` | Paper & ink editorial system: warm paper, oversized serif, hairline rules, film grain, midnight theme, and the depth field the page scrolls through. |
| `script.js` | The construction engine (cursor agents, measurement frames, typed text, scroll-linked deconstruction), plus the keyboard model, search, pins and scratch note. |

## The page

One screen holds the things you actually open a tab to do:

- **Search** — the hero. Four engines (Google, DuckDuckGo, GitHub, YouTube); your
  pick is remembered. The field is live from the first frame, even before the
  agents have drawn it: type anywhere and it is there, cursor in place.
- **Six places** — one bordered grid, one key each: press `1`–`6` to go, or
  click. They navigate in place, the way a speed dial should; `⌘`/`ctrl`-click
  still opens a new tab. GitHub, YouTube, Google, ManageBac, ChatGPT, Arena.
- **A folder** — the Google pin does not load a page, it slides a shelf in from
  the right: Gmail first, then Docs, Sheets, Slides, Forms, Drive, Calendar,
  Meet, Keep. `3` opens it, `esc` closes it, the rest of the grid stays put.
- **A clock** — top right, the only place the time appears.
- **Scratch** — one note that lives in `localStorage` and survives the tab
  closing. No account, no sync, nothing leaves the browser.
- **Colophon** — how the page is made, the keyboard map, the source link.

### Keys

| Key | Does |
| --- | --- |
| any letter | starts a search — the page is a start page, so the first thing you type is the first thing it does |
| `/` | focus search (needed before a query that starts with a digit) |
| `1`–`6` | open that place (`3` opens the Google folder) |
| `esc` | close the folder, or clear and let go of the field |
| `alt`+`r` | rebuild the page |
| `alt`+`s` | skip the build |
| theme toggle | paper / midnight, remembered |

## The margins

The column is capped at 1600px, so the paper either side of it on a wide screen
is not empty by accident: it is a printed page's margin. When the build
finishes, the margins are ruled — a hairline down each side with a piece
missing, a running head set vertically, a folio in each bottom corner, crop
marks at the four corners.

Two cursors live out there, and they have nothing left to build:

- They chase each other around one margin for a while.
- One of them tears the missing piece out of the margin rule and runs with it.
  The hole in the hairline stays exactly where it was.
- The other catches up and bonks it — a spark, a hop, `mine` / `ow` — and the
  piece drops to the floor of the margin.
- The loser traipses across, picks it up, carries it back to the notch and
  sulks. Then they swap roles, and the next loop happens in the other margin.

It only runs where there is a margin to run in (1820px and wider), it is
`aria-hidden`, it rides the `requestAnimationFrame` the page already runs, and
`prefers-reduced-motion` leaves the margins ruled and the cursors at home.

## The build

A reload is a blank sheet. Nothing is printed ahead of the animation: the page
starts empty, and every visible thing — the wordmark, the clock, the theme
toggle, the search field and its label, the engine pills, the shortcut keys, all
six places with their numbers and captions, the scratch note, the colophon and
the footer — is drawn, typed or inked by the agents as they go.

- Every element is a task. `data-build="type"` is written character by
  character, `"reveal"` is framed and inked in, `"panel"` is framed as a block
  (the topbar, the hero, the place grid, the note). Tasks stay hidden until
  their frame closes, so the page is never text typed over pre-printed
  furniture — there is no furniture to begin with.
- Agents fly in from off-screen, frame the element with an SVG stroke, then
  either type its text (with a live caret) or ink it in. Three at a time, in
  reading order.
- The queue runs past the fold too, so a reload always ends with a finished
  page rather than half-drawn chrome waiting for a scroll.
- Scrolling **up** re-arms the agents: work just below the fold is framed and
  erased again, so the page is never more finished than what you can see.
- A jump down the page speeds up the backlog automatically, then settles back to
  a walking pace once the reader is caught up.
- The build never stands between you and the field: typing anywhere lands in the
  search, and touching it finishes that part of the build on the spot. `alt`+`s`
  prints the whole page at once; `alt`+`r` tears it down and starts over.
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
  never owns the search: the input is live from the first frame, typing anywhere
  lands in it, `1`–`6` work while the page is still half-drawn, and touching the
  field finishes that part of the build immediately. Everything you can see is
  built — chrome included — but nothing you want is ever behind the animation.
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
- The paper behind it is one flat colour — warm cream, or midnight's near
  black — with nothing drifting across it but the grain. The only shading is a
  vignette that comes up while you are flying, so the depth is the scroll's,
  not the wallpaper's.
- All of it is a `requestAnimationFrame` loop reading `scrollY`: no libraries,
  no scroll listeners doing layout work, and `prefers-reduced-motion` turns the
  whole thing off (planes stay flat, nothing blurs, the paper never moves).

## Credit

The effect is inspired by [cursor-swarm.js](https://github.com/ZhengLinLei/cursor-swarm.js)
by ZhengLinLei (MIT). This is an original implementation written for this page.
Type: Instrument Serif, Inter Tight and JetBrains Mono (Google Fonts).
