# Kokonut — Home base

A personal start page that is **drawn, not rendered**. Three cursor agents
measure every element, draw its frame, type its words and ink it in as it
enters the viewport — then take it apart again when you scroll back up.

## Run it

No build step, no dependencies, no images. Open `index.html`, or:

```bash
python3 -m http.server 8000
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page. Elements marked `data-build="type"` get typed, everything else gets framed and revealed. |
| `styles.css` | Paper & ink editorial system: warm paper, oversized serif, hairline rules, film grain, midnight theme. |
| `script.js` | The construction engine: cursor agents, measurement frames, character-by-character typing, scroll-linked deconstruction, progress HUD. |

## The build

The page starts as a blank sheet. Nothing is pre-rendered, ghosted or hinted at:
each element is `opacity: 0` (text is split per character, also at zero) until
an agent has framed it and written it. The only things alive at load are the
rule at the top and the progress line in the corner.

- Agents fly in from off-screen, frame the element with an SVG stroke, then
  either type its text character by character (with a live caret) or ink it in.
- Tasks unlock top-down as they touch the viewport, three at a time.
- Scrolling **up** re-arms the agents: work just below the fold is framed and
  erased again, so the page is never more finished than what you can see.
- A jump down the page speeds up the backlog automatically, then settles back to
  a walking pace once the reader is caught up.
- When everything is built the cursors fade out and the console hides itself.

### Human, not mechanical

- Agents travel on curved paths with a lane offset, overshoot their target and
  correct by a couple of pixels, hesitate mid-flight, and take a detour straight
  through a colleague. They tremble very slightly while idle.
- Typing has a wandering rhythm: 7% of keystrokes hold a beat, long text stalls
  now and then, and the caret lags the character it just placed.
- About half of longer strings get a **typo**: the wrong character lands in the
  accent colour, the agent notices, fixes it, and sometimes says `typo.`
- Agents bump into each other (small spring knock-back, a spark, sometimes a
  remark) and bicker in short speech bubbles: *"you're on my pixel." —
  "calm down."* Two voices at most, never a chorus.

## Controls

- `/` focus search, `Esc` clear
- `R` rebuild the page
- `Alt` + `S` skip to finished
- Theme toggle in the header (paper / midnight), speed control in the console
- `prefers-reduced-motion` shows the finished page immediately

## Credit

The effect is inspired by [cursor-swarm.js](https://github.com/ZhengLinLei/cursor-swarm.js)
by ZhengLinLei (MIT). This is an original implementation written for this page.
Type: Instrument Serif, Inter Tight and JetBrains Mono (Google Fonts).
