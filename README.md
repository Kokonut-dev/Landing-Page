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

- Agents fly in from off-screen, frame the element with an SVG stroke, then
  either type its text character by character (with a live caret) or fade it in.
- Tasks unlock top-down as they touch the viewport, three at a time.
- Scrolling **up** re-arms the agents: the last thing built is framed and erased
  again, so the page is never more finished than what you can see.
- Pending work below the fold is shown as a faint pencil ghost, never as a
  finished layout.
- Typing and flight speed adapt when there is a backlog, so a jump to the footer
  does not leave you waiting.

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
