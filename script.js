/* ─────────────────────────────────────────────────────────────
   Kokonut — Home base
   A small construction engine: three cursor agents measure each
   element, draw its frame, type its words and ink it in — then
   take it apart again when you scroll back up.
   ───────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const jitter = (min, max) => min + Math.random() * (max - min);

  let pace = 1;
  let paceAt = 0;

  const store = {
    get(key, fallback) {
      try {
        return localStorage.getItem(key) || fallback;
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch (err) {
        /* private mode: ignore */
      }
    }
  };

  const state = {
    speed: Number(store.get("kokonut-speed", "1")) || 1,
    started: false,
    skipped: false
  };

  // Safety net: if the engine never boots, show the page plainly.
  window.setTimeout(function () {
    if (state.started || state.skipped) return;
    root.classList.add("is-reduced");
    $$("[data-build]").forEach((el) => el.classList.remove("is-hidden-build"));
    $$(".ch").forEach((el) => el.classList.add("on"));
    $$(".swarm-layer, .build-hud, .progress-rail").forEach((el) => el.remove());
  }, 6000);

  /* ── clock, greeting, timezone ───────────────────────────────── */

  const TZ = "Europe/Amsterdam";
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const dateFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "short"
  });
  const hourFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    hourCycle: "h23"
  });

  const clockEl = $("#clock");
  const heroTime = $("#hero-time");
  const footerTime = $("#footer-time");
  const greetingEl = $("#greeting");

  function greetingFor(hour) {
    if (hour < 5) return "Still up.";
    if (hour < 12) return "Good morning.";
    if (hour < 18) return "Good afternoon.";
    return "Good evening.";
  }

  function paintClock() {
    const now = new Date();
    const time = timeFmt.format(now);
    const date = dateFmt.format(now);
    const hour = Number(hourFmt.format(now));

    if (clockEl) clockEl.textContent = time;
    if (heroTime) heroTime.textContent = time;
    if (footerTime) footerTime.textContent = time + " · " + date;

    // Only touch the greeting before its characters are split.
    if (greetingEl && !greetingEl.dataset.split) {
      greetingEl.textContent = greetingFor(hour);
    }
  }

  paintClock();
  window.setInterval(paintClock, 20000);

  /* ── theme ───────────────────────────────────────────────────── */

  const themeBtn = $("#theme-toggle");
  const themeLabel = $("#theme-label");

  function paintThemeButton(theme) {
    if (!themeLabel || !themeBtn) return;
    themeLabel.textContent = theme === "midnight" ? "Paper" : "Midnight";
    themeBtn.setAttribute("aria-pressed", theme === "midnight" ? "true" : "false");
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "midnight" ? "#121310" : "#f1ece3");
  }

  let theme = store.get("kokonut-theme", "paper");
  root.setAttribute("data-theme", theme);
  paintThemeButton(theme);

  /* ── search ──────────────────────────────────────────────────── */

  const ENGINES = {
    google: "https://www.google.com/search?q=",
    duckduckgo: "https://duckduckgo.com/?q=",
    github: "https://github.com/search?q=",
    youtube: "https://www.youtube.com/results?search_query="
  };

  const searchForm = $("#search-form");
  const searchInput = $("#search-input");
  const enginePills = $$(".engine-pill");
  let engine = store.get("kokonut-engine", "google");

  enginePills.forEach((pill) => {
    pill.classList.toggle("is-active", pill.dataset.engine === engine);
    pill.addEventListener("click", () => {
      engine = pill.dataset.engine;
      store.set("kokonut-engine", engine);
      enginePills.forEach((p) => p.classList.toggle("is-active", p === pill));
      if (searchInput) searchInput.focus();
    });
  });

  if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = searchInput.value.trim();
      if (!query) {
        searchInput.focus();
        return;
      }
      window.location.href = (ENGINES[engine] || ENGINES.google) + encodeURIComponent(query);
    });
  }

  /* ── text splitting ──────────────────────────────────────────── */

  function splitChars(el) {
    const chars = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node = walker.nextNode();
    while (node) {
      textNodes.push(node);
      node = walker.nextNode();
    }

    textNodes.forEach((textNode) => {
      const value = textNode.nodeValue;
      if (!value) return;
      const frag = document.createDocumentFragment();
      Array.from(value).forEach((character) => {
        if (/\s/.test(character)) {
          frag.appendChild(document.createTextNode(character));
          return;
        }
        const span = document.createElement("span");
        span.className = "ch";
        span.textContent = character;
        frag.appendChild(span);
        chars.push(span);
      });
      if (textNode.parentNode) textNode.parentNode.replaceChild(frag, textNode);
    });

    return chars;
  }

  /* ── tasks ───────────────────────────────────────────────────── */

  const tasks = $$("[data-build]").map((el, index) => ({
    el: el,
    index: index,
    kind: el.dataset.build || "reveal",
    built: false,
    busy: false,
    chars: null
  }));

  tasks.forEach((task) => {
    if (task.kind === "type") {
      task.chars = splitChars(task.el);
      task.el.dataset.split = "1";
    } else {
      task.el.classList.add("is-hidden-build");
    }
  });

  const hud = $("#build-hud");
  const hudStatus = $("#hud-status");
  const hudFill = $("#hud-fill");
  const hudPercent = $("#hud-percent");
  const progressFill = $("#progress-fill");
  const consoleNote = $("#console-note");

  function builtCount() {
    let count = 0;
    tasks.forEach((task) => {
      if (task.built) count += 1;
    });
    return count;
  }

  function currentPace() {
    const now = performance.now();
    if (now - paceAt > 220) {
      paceAt = now;
      let backlog = 0;
      for (let i = 0; i < tasks.length; i += 1) {
        const task = tasks[i];
        if (task.built) continue;
        if (task.el.getBoundingClientRect().top < window.innerHeight * 1.2) backlog += 1;
        else break;
      }
      pace = backlog > 3 ? Math.min(3, 1 + (backlog - 3) * 0.22) : 1;
    }
    return pace * (state.speed || 1);
  }

  function updateProgress() {
    const count = builtCount();
    const ratio = tasks.length ? count / tasks.length : 0;
    const percent = Math.round(ratio * 100);

    if (hudFill) hudFill.style.transform = "scaleX(" + ratio + ")";
    if (progressFill) progressFill.style.transform = "scaleX(" + ratio + ")";
    if (hudPercent) hudPercent.textContent = percent + "%";
    if (consoleNote) consoleNote.textContent = count + " / " + tasks.length + " moves";
    root.classList.toggle("is-complete", percent === 100);
    if (hud && percent < 100) hud.classList.remove("is-hidden");
  }

  updateProgress();

  /* ── agents ──────────────────────────────────────────────────── */

  const guideSvg = $("#swarm-guides");
  const cursorLayer = $("#swarm-cursors");
  const caretLayer = $("#swarm-carets");

  const PALETTES = {
    paper: [
      { name: "layout", color: "#e04e2a", ink: "#fff6ef" },
      { name: "type", color: "#1f6f5c", ink: "#eff7f2" },
      { name: "ink", color: "#1b1914", ink: "#f2ede3" }
    ],
    midnight: [
      { name: "layout", color: "#ff6b3d", ink: "#1a0f0a" },
      { name: "type", color: "#8fe0c0", ink: "#0a1712" },
      { name: "ink", color: "#f0ece2", ink: "#121310" }
    ]
  };

  const guideH = makeGuideLine();
  const guideV = makeGuideLine();
  const agents = [];

  function makeGuideLine() {
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", "0");
    line.setAttribute("y1", "0");
    line.setAttribute("x2", "0");
    line.setAttribute("y2", "0");
    line.style.display = "none";
    guideSvg.appendChild(line);
    return line;
  }

  class Agent {
    constructor(def, index) {
      this.name = def.name;
      this.color = def.color;
      this.ink = def.ink;
      this.index = index;

      this.x = -170 - index * 46;
      this.y = 150 + index * 92;
      this.rx = this.x;
      this.ry = this.y;

      this.busy = false;
      this.anim = null;

      this.el = document.createElement("div");
      this.el.className = "cursor";
      cursorLayer.appendChild(this.el);

      this.caret = document.createElement("span");
      this.caret.className = "caret";
      this.caret.style.display = "none";
      caretLayer.appendChild(this.caret);

      this.paint(def);
      this.el.style.transform = "translate3d(" + this.rx + "px," + this.ry + "px,0)";
    }

    paint(def) {
      this.color = def.color;
      this.ink = def.ink;
      this.el.innerHTML =
        '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
        '<path d="M5.2 2.2 20 12.3l-7.4 1.1 3.5 7.1-2.9 1.4-3.4-7.1-4.6 4.2z" ' +
        'fill="' + def.color + '" stroke="' + def.ink + '" stroke-width="1.1" stroke-linejoin="round"/></svg>' +
        '<span class="cursor-tag" style="background:' + def.color + ";color:" + def.ink + '">' +
        def.name +
        "</span>";
      this.caret.style.background = def.color;
    }

    moveTo(x, y, options) {
      const opts = options || {};
      const distance = Math.hypot(x - this.x, y - this.y);
      if (distance < 1.5) return Promise.resolve();

      const duration = Math.max(
        110,
        (opts.duration || 170 + distance * 0.46) / currentPace()
      );
      const midX = (this.x + x) / 2;
      const midY = (this.y + y) / 2;
      const nx = -(y - this.y);
      const ny = x - this.x;
      const length = Math.hypot(nx, ny) || 1;
      const bow = Math.min(110, distance * 0.16) * (this.index % 2 === 0 ? 1 : -1);
      const cx = midX + (nx / length) * bow;
      const cy = midY + (ny / length) * bow;

      const agent = this;
      return new Promise((resolve) => {
        agent.anim = {
          t0: performance.now(),
          duration: duration,
          sx: agent.x,
          sy: agent.y,
          cx: cx,
          cy: cy,
          x: x,
          y: y,
          resolve: resolve
        };
      });
    }

    animate(now) {
      if (this.anim) {
        const a = this.anim;
        const p = Math.min(1, (now - a.t0) / a.duration);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const rest = 1 - eased;
        this.x = rest * rest * a.sx + 2 * rest * eased * a.cx + eased * eased * a.x;
        this.y = rest * rest * a.sy + 2 * rest * eased * a.cy + eased * eased * a.y;
        if (p >= 1) {
          const done = a.resolve;
          this.anim = null;
          done();
        }
      }

      this.rx += (this.x - this.rx) * 0.34;
      this.ry += (this.y - this.ry) * 0.34;

      let ox = 0;
      let oy = 0;
      if (!this.busy) {
        const t = now / 1000;
        ox = Math.sin(t * 0.9 + this.index * 2.1) * 1.5 + this.index * 27;
        oy = Math.cos(t * 1.15 + this.index * 1.7) * 1.5 + this.index * 23;
      }

      this.el.classList.toggle("is-resting", !this.busy);
      this.el.style.transform =
        "translate3d(" + (this.rx + ox).toFixed(2) + "px," + (this.ry + oy).toFixed(2) + "px,0)";
    }

    placeCaret(rect) {
      const height = Math.max(10, rect.height * 0.92);
      this.caret.style.display = "block";
      this.caret.style.height = height + "px";
      this.caret.style.transform =
        "translate3d(" +
        (rect.right + 1) +
        "px," +
        (rect.top + (rect.height - height) / 2) +
        "px,0)";
    }

    hideCaret() {
      this.caret.style.display = "none";
    }

    stop() {
      if (this.anim) {
        const done = this.anim.resolve;
        this.anim = null;
        done();
      }
      this.hideCaret();
    }

    show() {
      this.el.getAnimations().forEach((animation) => animation.cancel());
      this.el.style.opacity = "";
      this.caret.style.display = "none";
    }

    fade() {
      this.hideCaret();
      this.el.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 420,
        easing: "ease",
        fill: "forwards"
      });
    }
  }

  function buildAgents() {
    const defs = PALETTES[root.getAttribute("data-theme") === "midnight" ? "midnight" : "paper"];
    if (!agents.length) {
      defs.forEach((def, index) => agents.push(new Agent(def, index)));
    } else {
      agents.forEach((agent, index) => agent.paint(defs[index % defs.length]));
    }
  }

  buildAgents();

  /* ── drawing helpers ─────────────────────────────────────────── */

  function textBounds(el) {
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = range.getClientRects();
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (let i = 0; i < rects.length; i += 1) {
        const rect = rects[i];
        if (!rect || rect.width < 1) continue;
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      if (!isFinite(left)) return el.getBoundingClientRect();
      return { left: left, top: top, width: right - left, height: bottom - top, right: right, bottom: bottom };
    } catch (err) {
      return el.getBoundingClientRect();
    }
  }

  function drawFrame(rect, color, duration) {
    const pad = 7;
    const x = Math.round(rect.left - pad);
    const y = Math.round(rect.top - pad);
    const width = Math.round(rect.width + pad * 2);
    const height = Math.round(rect.height + pad * 2);
    const perimeter = Math.max(1, 2 * (width + height));

    const shape = document.createElementNS(SVG_NS, "rect");
    shape.setAttribute("x", x);
    shape.setAttribute("y", y);
    shape.setAttribute("width", width);
    shape.setAttribute("height", height);
    shape.setAttribute("rx", "3");
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", color);
    shape.setAttribute("stroke-width", "1.25");
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("stroke-dasharray", String(perimeter));
    shape.setAttribute("stroke-dashoffset", String(perimeter));
    guideSvg.appendChild(shape);

    const animation = shape.animate(
      [{ strokeDashoffset: perimeter }, { strokeDashoffset: 0 }],
      {
        duration: Math.max(150, (duration || 420) / currentPace()),
        easing: "cubic-bezier(.2,.75,.25,1)",
        fill: "forwards"
      }
    );

    return { shape: shape, animation: animation };
  }

  function markCorners(rect, color) {
    const pad = 7;
    const x = rect.left - pad;
    const y = rect.top - pad;
    const w = rect.width + pad * 2;
    const h = rect.height + pad * 2;
    const tick = Math.min(14, Math.max(8, Math.min(w, h) * 0.18));
    const corners = [
      [x, y, 1, 1],
      [x + w, y, -1, 1],
      [x, y + h, 1, -1],
      [x + w, y + h, -1, -1]
    ];

    corners.forEach((corner, index) => {
      const [cx, cy, dx, dy] = corner;
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("stroke", color);
      group.setAttribute("stroke-width", "2");
      group.setAttribute("stroke-linecap", "square");
      group.setAttribute("opacity", "0");

      [["0", "0", String(tick * dx), "0"], ["0", "0", "0", String(tick * dy)]].forEach((line) => {
        const node = document.createElementNS(SVG_NS, "line");
        node.setAttribute("x1", cx);
        node.setAttribute("y1", cy);
        node.setAttribute("x2", cx + Number(line[2]));
        node.setAttribute("y2", cy + Number(line[3]));
        group.appendChild(node);
      });

      guideSvg.appendChild(group);
      group
        .animate(
          [
            { opacity: 0 },
            { opacity: 1, offset: 0.3 },
            { opacity: 0, offset: 1 }
          ],
          { duration: 620, delay: index * 40, easing: "ease-out", fill: "forwards" }
        )
        .finished.then(() => group.remove())
        .catch(() => group.remove());
    });
  }

  function fadeFrame(frame) {
    if (!frame) return;
    try {
      if (frame.animation) frame.animation.cancel();
    } catch (err) {
      /* ignore */
    }
    frame.shape
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" })
      .finished.then(() => frame.shape.remove())
      .catch(() => frame.shape.remove());
  }

  function clearFrames() {
    $$("rect", guideSvg).forEach((shape) => shape.remove());
    [guideH, guideV].forEach((line) => (line.style.display = "none"));
  }

  /* ── typing ──────────────────────────────────────────────────── */

  async function typeTask(task, agent) {
    const chars = task.chars;
    if (!chars || !chars.length) return;

    

    for (let i = 0; i < chars.length; i++) {
      if (state.skipped) break;
      const character = chars[i];
      character.classList.add("on");

      if (i % 2 === 0) {
        const rect = character.getBoundingClientRect();
        agent.placeCaret(rect);
        if (i % 9 === 0) {
          agent.x = rect.right + 6;
          agent.y = rect.top + rect.height * 0.55;
        }
        await wait((13 / currentPace()) * jitter(0.55, 1.25));
      }
    }

    if (state.skipped) chars.forEach((character) => character.classList.add("on"));
    agent.hideCaret();
  }

  function revealTask(task) {
    if (task.kind === "type" && task.chars) {
      task.chars.forEach((character) => character.classList.add("on"));
    } else {
      task.el.classList.remove("is-hidden-build");
    }
  }

  /* ── build / unbuild ─────────────────────────────────────────── */

  async function buildTask(task, agent) {
    if (task.busy || task.built) return;
    task.busy = true;
    agent.busy = true;

    try {
      let rect = task.el.getBoundingClientRect();
      const targetX = clamp(rect.left + Math.min(rect.width * 0.3, 150), 18, window.innerWidth - 40);
      const targetY = clamp(rect.top + Math.min(rect.height * 0.45, 26), 86, window.innerHeight - 48);

      await agent.moveTo(targetX, targetY);

      if (state.skipped) {
        revealTask(task);
        task.built = true;
        return;
      }

      await wait(70 / currentPace());

      rect = task.kind === "type" ? textBounds(task.el) : task.el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        revealTask(task);
        task.built = true;
        return;
      }

      const frame = drawFrame(rect, agent.color, 430);
      await wait(420 / currentPace());
      markCorners(rect, agent.color);

      if (state.skipped) {
        revealTask(task);
        task.built = true;
        fadeFrame(frame);
        return;
      }

      if (task.kind === "type" && task.chars && task.chars.length) {
        fadeFrame(frame);
        await typeTask(task, agent);
      } else {
        task.el.classList.remove("is-hidden-build");
        await wait(280 / currentPace());
        fadeFrame(frame);
      }
      task.built = true;
    } catch (err) {
      // Never leave content hidden because of a runtime hiccup.
      revealTask(task);
      task.built = true;
    } finally {
      task.busy = false;
      agent.busy = false;
      agent.hideCaret();
      updateProgress();
    }
  }

  async function unbuildTask(task, agent) {
    if (task.busy || !task.built) return;
    task.busy = true;
    agent.busy = true;

    try {
      const rect = task.kind === "type" ? textBounds(task.el) : task.el.getBoundingClientRect();
      await agent.moveTo(
        clamp(rect.left + Math.min(rect.width * 0.25, 120), 18, window.innerWidth - 40),
        clamp(rect.top + Math.min(rect.height * 0.4, 24), 84, window.innerHeight - 40),
        { duration: 420 }
      );

      if (state.skipped) return;

      const frame = drawFrame(rect, agent.color, 320);
      await wait(300 / currentPace());

      if (task.kind === "type" && task.chars) {
        for (let i = task.chars.length - 1; i >= 0; i -= 1) {
          task.chars[i].classList.remove("on");
          if (i % 4 === 0) await wait(9 / currentPace());
        }
      } else {
        task.el.classList.add("is-hidden-build");
      }

      fadeFrame(frame);
      task.built = false;
    } catch (err) {
      task.built = false;
    } finally {
      task.busy = false;
      agent.busy = false;
      agent.hideCaret();
      updateProgress();
    }
  }

  /* ── scheduling ──────────────────────────────────────────────── */

  let dir = 0;
  let lastScrollY = window.scrollY;
  let lastUnbuildAt = 0;
  let completeAt = 0;
  let retired = false;

  function trackScroll() {
    const y = window.scrollY;
    if (y > lastScrollY + 1) {
      dir = 1;
      lastScrollY = y;
    } else if (y < lastScrollY - 1) {
      dir = -1;
      lastScrollY = y;
    }
  }

  function scheduleBuild() {
    if (!state.started || state.skipped || dir === -1) return;
    const free = agents.filter((agent) => !agent.busy);
    if (!free.length) return;

    for (let i = 0; i < tasks.length; i += 1) {
      const task = tasks[i];
      if (task.built || task.busy) continue;
      if (task.el.getBoundingClientRect().top > window.innerHeight) break;

      const agent = free.shift();
      if (!agent) break;
      buildTask(task, agent);
    }
  }

  function scheduleUnbuild(now) {
    if (!state.started || state.skipped || dir !== -1) return;
    if (now - lastUnbuildAt < 380) return;

    for (let i = tasks.length - 1; i >= 0; i -= 1) {
      const task = tasks[i];
      if (!task.built) continue;

      const rect = task.el.getBoundingClientRect();
      const visible = rect.top > window.innerHeight * 0.5 && rect.top < window.innerHeight + 260;
      if (visible) {
        const agent = agents.find((candidate) => !candidate.busy);
        if (agent) {
          lastUnbuildAt = now;
          unbuildTask(task, agent);
        }
      }
      break;
    }
  }

  function updateGuides() {
    const active = agents.find((agent) => agent.busy);
    if (!active || state.skipped || !active.el.isConnected) {
      guideH.style.display = "none";
      guideV.style.display = "none";
      return;
    }

    const x = active.rx + 3;
    const y = active.ry + 3;

    guideH.style.display = "block";
    guideV.style.display = "block";
    guideH.setAttribute("x1", "0");
    guideH.setAttribute("y1", y);
    guideH.setAttribute("x2", window.innerWidth);
    guideH.setAttribute("y2", y);
    guideV.setAttribute("x1", x);
    guideV.setAttribute("y1", "0");
    guideV.setAttribute("x2", x);
    guideV.setAttribute("y2", window.innerHeight);
  }

  let hudLabel = "";

  function updateHudLabel() {
    if (!hudStatus) return;
    const done = tasks.every((task) => task.built);
    const busy = agents.some((agent) => agent.busy);
    const waitingForScroll = !tasks.some(
      (task) => !task.built && task.el.getBoundingClientRect().top < window.innerHeight
    );

    let label = "waiting";
    if (done) label = "built";
    else if (busy) label = "building";
    else if (waitingForScroll) label = "scroll to build";

    if (label !== hudLabel) {
      hudLabel = label;
      hudStatus.textContent = label;
      if (hud) hud.classList.toggle("is-idle", label === "scroll" || label === "waiting");
    }
  }

  function maybeRetire(now) {
    const done = tasks.every((task) => task.built);

    if (!done) {
      completeAt = 0;
      if (retired) {
        retired = false;
        agents.forEach((agent) => agent.show());
      }
      return;
    }

    if (!completeAt) completeAt = now;
    const busy = agents.some((agent) => agent.busy);

    if (!retired && !busy && now - completeAt > 1100) {
      retired = true;
      agents.forEach((agent) => agent.fade());
      guideH.style.display = "none";
      guideV.style.display = "none";
      if (hud) hud.classList.add("is-hidden");
    }
  }

  function tick(now) {
    agents.forEach((agent) => agent.animate(now));
    trackScroll();
    scheduleBuild();
    scheduleUnbuild(now);
    updateGuides();
    updateHudLabel();
    maybeRetire(now);
    window.requestAnimationFrame(tick);
  }

  /* ── controls ────────────────────────────────────────────────── */

  function revealEverything() {
    tasks.forEach((task) => {
      revealTask(task);
      task.built = true;
    });
    clearFrames();
    updateProgress();
  }

  function skipAll() {
    state.skipped = true;
    state.started = true;
    revealEverything();
    agents.forEach((agent) => {
      agent.busy = false;
      agent.stop();
      agent.fade();
    });
    guideH.style.display = "none";
    guideV.style.display = "none";
    clearFrames();
  }

  function replay() {
    state.skipped = false;
    state.started = false;

    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;

    dir = 0;
    lastScrollY = 0;
    lastUnbuildAt = 0;
    completeAt = 0;
    retired = false;

    tasks.forEach((task) => {
      task.built = false;
      task.busy = false;
      if (task.kind === "type" && task.chars) {
        task.chars.forEach((character) => character.classList.remove("on"));
      } else {
        task.el.classList.add("is-hidden-build");
      }
    });

    clearFrames();
    if (hud) hud.classList.remove("is-hidden");
    updateProgress();

    agents.forEach((agent) => {
      agent.busy = false;
      agent.stop();
      agent.show();
      agent.x = -170 - agent.index * 46;
      agent.y = 150 + agent.index * 92;
      agent.rx = agent.x;
      agent.ry = agent.y;
    });

    // Let the reset paint before the swarm flies back in.
    window.requestAnimationFrame(() => {
      state.started = true;
    });
  }

  const speedButtons = $$(".seg-btn");
  speedButtons.forEach((button) => {
    button.classList.toggle("is-active", Number(button.dataset.speed) === state.speed);
    button.addEventListener("click", () => {
      state.speed = Number(button.dataset.speed) || 1;
      store.set("kokonut-speed", String(state.speed));
      speedButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    });
  });

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      theme = theme === "midnight" ? "paper" : "midnight";
      root.setAttribute("data-theme", theme);
      store.set("kokonut-theme", theme);
      paintThemeButton(theme);
      buildAgents();
    });
  }

  const replayButtons = [$("#replay-btn"), $("#footer-replay")];
  replayButtons.forEach((button) => {
    if (button) button.addEventListener("click", replay);
  });

  const skipButtons = [$("#skip-btn"), $("#hud-skip")];
  skipButtons.forEach((button) => {
    if (button) button.addEventListener("click", skipAll);
  });

  /* ── keyboard ────────────────────────────────────────────────── */

  document.addEventListener("keydown", (event) => {
    const tag = (event.target && event.target.tagName) || "";
    const typing = tag === "INPUT" || tag === "TEXTAREA" || (event.target && event.target.isContentEditable);

    if (event.key === "/" && !typing) {
      event.preventDefault();
      if (searchInput) searchInput.focus();
      return;
    }

    if (event.key === "Escape" && searchInput && document.activeElement === searchInput) {
      searchInput.value = "";
      searchInput.blur();
      return;
    }

    if ((event.key === "r" || event.key === "R") && !typing) {
      event.preventDefault();
      replay();
      return;
    }

    if ((event.key === "s" || event.key === "S") && !typing && event.altKey) {
      skipAll();
    }
  });

  /* ── wobble the layout when things move ──────────────────────── */

  window.addEventListener(
    "resize",
    () => {
      clearFrames();
      agents.forEach((agent) => agent.hideCaret());
    },
    { passive: true }
  );

  window.addEventListener(
    "scroll",
    () => {
      agents.forEach((agent) => agent.hideCaret());
      clearFrames();
    },
    { passive: true }
  );

  /* ── go ──────────────────────────────────────────────────────── */

  window.requestAnimationFrame(tick);

  if (reduceMotion) {
    root.classList.add("is-reduced");
    skipAll();
  } else {
    const begin = () => {
      if (state.started) return;
      state.started = true;
    };

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(() => window.setTimeout(begin, 160));
      window.setTimeout(begin, 1400);
    } else {
      window.setTimeout(begin, 200);
    }
  }
})();
