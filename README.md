# Kokonut — Home base

A quiet personal start page. Everything on it is typed in, character by
character, by three cursor agents the first time it enters the viewport — then
taken apart again if you scroll back up.

## Run it

No build step, no dependencies, no images. Open `index.html`, or:

```bash
python3 -m http.server 8000
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: greeting, clock, search, six quick links, footer. Elements marked `data-build="type"` get typed; everything else is framed and revealed. |
| `styles.css` | Paper & ink editorial system: warm paper, oversized serif, hairline rules, film grain, midnight theme, and the depth field the page scrolls through. |
| `script.js` | The construction engine: cursor agents, measurement frames, character-by-character typing, scroll-linked deconstruction, progress HUD. |

## The page

- Greeting that follows the hour, live clock, city and date.
- Search across Google, DuckDuckGo, GitHub and YouTube.
- Six pinned links.
- `/` focus search, `Esc` clear, `r` rebuild, `Alt` + `S` skip to finished.
- Theme toggle in the header (paper / midnight); the choice is remembered.
- `prefers-reduced-motion` shows the finished page immediately.

## The build

The page starts as a blank sheet. Nothing is pre-rendered, ghosted or hinted at:
each element is at `opacity: 0` (text is split per character, also at zero)
until an agent has framed it and written it. The only things alive at load are
the rule at the top and the progress line in the corner.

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
