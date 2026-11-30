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
| `styles.css` | Paper & ink editorial system: warm paper, oversized serif, hairline rules, film grain, midnight theme. |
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

### Typing you can follow

- One keystroke per character. Display lines are struck slowly (~70 ms), body
  copy settles into a quicker rhythm (~30 ms), and every beat is jittered, so
  nothing lands on a metronome.
- About 5% of keystrokes hold for a moment, long text stalls now and then, and
  the caret lags one character behind the ink.
- About half of longer strings get a **typo**: the wrong character lands in the
  accent colour, the agent notices, fixes it, and sometimes says `typo.`
- Idle agents park on the page as dimmed, tag-less cursors while work waits
  below the fold. They bump into each other (spring knock-back, a spark, the odd
  remark) and bicker in short speech bubbles, two voices at most.

## Credit

The effect is inspired by [cursor-swarm.js](https://github.com/ZhengLinLei/cursor-swarm.js)
by ZhengLinLei (MIT). This is an original implementation written for this page.
Type: Instrument Serif, Inter Tight and JetBrains Mono (Google Fonts).
