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
  // The first screen is the page: build it briskly, then settle into the walk.
  let boost = 1.75;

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
  const topDate = $("#top-date");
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
    if (topDate) topDate.textContent = date.replace(",", "");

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

  const searchBar = $("#search-bar");

  // If you start using the search before the cursors have drawn it, it is built
  // on the spot — the page never makes you type into a box that is not there yet.
  function finishSearchArea() {
    if (typeof tasks === "undefined" || !searchForm) return;
    let node = searchForm.parentElement;
    while (node && node !== document.body) {
      if (node.classList && node.dataset && node.dataset.build) {
        node.classList.remove("is-hidden-build");
      }
      node = node.parentElement;
    }
    tasks.forEach((task) => {
      if (task.built || task.busy) return;
      if (searchForm.contains(task.el)) {
        task.el.classList.remove("is-hidden-build");
        if (task.kind === "type" && task.chars) {
          task.chars.forEach((character) => character.classList.add("on"));
        }
        markBuilt(task);
      }
    });
    if (typeof updateProgress === "function") updateProgress();
  }

  function syncSearchGhost() {
    if (!searchBar || !searchInput) return;
    searchBar.classList.toggle("has-value", searchInput.value.length > 0);
  }

  // The placeholder is typed by a cursor, so it lives in the DOM. The input
  // underneath is live from the first frame — nothing waits for the build.
  if (searchInput) {
    searchInput.addEventListener("input", syncSearchGhost);
    searchInput.addEventListener("change", syncSearchGhost);
    searchInput.addEventListener("focus", finishSearchArea);
    syncSearchGhost();
  }

  // When the page was asked to run as a new tab (?newtab), the browser let it
  // reload itself (?nt) and, on that load, the keyboard is ours to hold. Hold it
  // on the page rather than in a field: no box wears a caret, the address bar
  // drops its highlight, and the number keys still open places.
  let ranAsNewTab = false;
  try {
    ranAsNewTab = new URLSearchParams(window.location.search).has("nt");
  } catch (error) {
    ranAsNewTab = false;
  }
  if (ranAsNewTab && document.body) {
    document.body.tabIndex = -1;
    document.body.focus({ preventScroll: true });
  }

  function focusSearch(seed) {
    if (!searchInput) return;
    finishSearchArea();
    searchInput.focus();
    if (typeof seed === "string" && seed) {
      searchInput.value = seed;
      searchInput.setSelectionRange(seed.length, seed.length);
      syncSearchGhost();
    }
  }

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

  /* ── the six places ──────────────────────────────────────────── */

  const pins = $$(".pin");

  function openPin(number) {
    const pin = pins[number - 1];
    if (!pin) return;
    if (pin.dataset.folder) {
      openFolder(pin);
      return;
    }
    window.location.assign(pin.href);
  }

  /* ── the folders: pin 03 opens Google, pin 06 opens AI ──────────
     One drawer, one list: the pin says which shelf to pour into it. */

  const folder = $("#folder");
  const folderScrim = $("#folder-scrim");
  const folderPins = $$(".pin-folder");
  const folderClose = $("#folder-close");
  let folderOpen = false;
  let folderPin = null;

  function fillFolder(pin) {
    if (!pin) return;
    const list = $(".folder-list", folder);
    const shelf = document.getElementById("folder-list-" + (pin.dataset.folder || ""));
    const name = $(".pin-name", pin);
    const num = $(".pin-num", pin);
    if (list && shelf) {
      list.textContent = "";
      list.appendChild(shelf.content.cloneNode(true));
      list.scrollTop = 0;
    }
    const title = $("#folder-title");
    if (title && name) title.textContent = name.textContent;
    const kicker = $("#folder-kicker");
    if (kicker && num) kicker.textContent = "Folder " + num.textContent;
  }

  function openFolder(pin) {
    if (!folder) return;
    const next = pin || folderPins[0] || null;
    if (folderOpen) {
      // already showing a shelf: swap the list instead of re-opening
      if (next === folderPin) return;
      if (folderPin) folderPin.setAttribute("aria-expanded", "false");
      folderPin = next;
      if (folderPin) folderPin.setAttribute("aria-expanded", "true");
      fillFolder(folderPin);
      if (shelfCamera) shelfCamera.measure();
      // the old rows are gone with the old shelf, so the focus goes to the new first
      const firstSwapped = folder.querySelector(".folder-item");
      if (firstSwapped) firstSwapped.focus({ preventScroll: true });
      return;
    }
    folderOpen = true;
    folderPin = next;
    fillFolder(folderPin);
    folder.classList.add("is-open");
    folder.removeAttribute("inert");
    folder.setAttribute("aria-hidden", "false");
    if (folderPin) folderPin.setAttribute("aria-expanded", "true");
    if (folderScrim) folderScrim.hidden = false;
    document.documentElement.classList.add("has-folder");
    window.requestAnimationFrame(() => {
      if (folderScrim) folderScrim.classList.add("is-on");
    });
    window.requestAnimationFrame(() => {
      if (shelfCamera) shelfCamera.measure();
    });
    window.setTimeout(() => {
      const first = folder.querySelector(".folder-item");
      if (folderOpen && first) first.focus({ preventScroll: true });
    }, 240);
  }

  function closeFolder(restore) {
    if (!folder || !folderOpen) return;
    folderOpen = false;
    const inside = folder.contains(document.activeElement);
    folder.classList.remove("is-open");
    folder.setAttribute("aria-hidden", "true");
    folder.setAttribute("inert", "");
    if (folderPin) folderPin.setAttribute("aria-expanded", "false");
    if (folderScrim) {
      folderScrim.classList.remove("is-on");
      window.setTimeout(() => {
        if (!folderOpen) folderScrim.hidden = true;
      }, 460);
    }
    document.documentElement.classList.remove("has-folder");
    if (shelfCamera) shelfCamera.reset();
    if (restore && (inside || !document.activeElement || document.activeElement === document.body)) {
      if (folderPin) folderPin.focus({ preventScroll: true });
    }
  }

  function trapFolder(event) {
    const items = Array.prototype.slice.call(
      folder.querySelectorAll("a[href], button:not([disabled])")
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  folderPins.forEach((pin) => {
    pin.addEventListener("click", (event) => {
      // an anchor, so it still goes somewhere sensible without JavaScript
      event.preventDefault();
      openFolder(pin);
    });
  });
  if (folderClose) folderClose.addEventListener("click", () => closeFolder(true));
  if (folderScrim) folderScrim.addEventListener("click", () => closeFolder(true));
  if (folder) {
    folder.addEventListener("click", (event) => {
      if (event.target.closest && event.target.closest(".folder-item")) closeFolder(false);
    });
  }

  /* ── the drawer rides the page's camera, with the dial turned up ──
     Scrolling the page is a camera move: the planes surge at you, tilt and go
     soft. The folder's rows ride the same rig, geared louder — a longer glide
     off each wheel notch, a bigger drum, more tilt and more blur. */

  const folderList = $(".folder-list");

  const shelfCamera = (function shelfScroll() {
    if (!folderList || reduceMotion) return null;

    const DEPTH = 1100;
    let rows = [];
    let tops = [];
    let heights = [];
    let target = 0;   // where the wheel wants the list
    let pos = 0;      // where the list is
    let vel = 0;      // content pixels per second
    let fly = 0;      // the camera's own velocity, smoothed — pixels per frame
    let frame = 0;
    let last = 0;
    let writing = false;

    function maxScroll() {
      return Math.max(0, folderList.scrollHeight - folderList.clientHeight);
    }

    function clearRow(row) {
      row.style.transform = "";
      row.style.opacity = "";
      row.style.filter = "";
    }

    function clear() {
      rows.forEach(clearRow);
      folderList.classList.remove("is-rolling");
    }

    function measure() {
      clear();
      rows = $$("li", folderList);
      if (!rows.length) {
        tops = [];
        heights = [];
        pos = target = 0;
        vel = 0;
        fly = 0;
        last = 0;
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      const box = folderList.getBoundingClientRect();
      const scroll = folderList.scrollTop;
      tops = [];
      heights = [];
      rows.forEach((row) => {
        const rect = row.getBoundingClientRect();
        tops.push(rect.top - box.top + scroll);
        heights.push(rect.height);
      });
      pos = target = scroll;
      vel = 0;
      fly = 0;
      last = 0;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }

    function paint() {
      // the rig only moves while the wheels are turning: still drawer, flat rows
      const drive = clamp(Math.abs(fly) / 4.5, 0, 1);
      if (drive < 0.01) {
        clear();
        return;
      }
      const box = folderList.getBoundingClientRect();
      const mid = box.height / 2;
      const y = folderList.scrollTop;
      // the page surges 1.5x the scroll speed; this one surges 26x of it
      const surge = clamp(fly * 26, -300, 300);
      folderList.classList.add("is-rolling");
      rows.forEach((row, i) => {
        const centre = tops[i] + heights[i] / 2 - y;
        // +1 has left through the top, 0 is level with your eye, -1 is still below
        const d = clamp((mid - centre) / (mid + heights[i] / 2), -1.6, 1.6);
        const edged = Math.sign(d) * Math.pow(Math.min(1, Math.abs(d)), 1.3);
        // the page throws a panel 330px back and 5deg off; this throws a row 560
        const z = (edged < 0 ? edged * 560 : edged * 340) * drive + surge * 0.5;
        const slide = (z / DEPTH) * (centre - mid) * 0.5;
        const tilt = -edged * 10 * drive;
        // enough blur to feel the speed, not enough to lose the words
        const soft = Math.min(2.8, Math.abs(fly) * 0.75) * Math.min(1, Math.abs(edged) * 1.4);
        const fade = 1 - clamp(Math.abs(edged) - 0.25, 0, 1) * 1.1 * drive;
        row.style.transform =
          "perspective(" + DEPTH + "px) translate3d(0," + slide.toFixed(1) + "px," +
          z.toFixed(1) + "px) rotateX(" + tilt.toFixed(2) + "deg)";
        row.style.opacity = clamp(fade, 0.32, 1).toFixed(3);
        row.style.filter = soft > 0.2 ? "blur(" + soft.toFixed(2) + "px)" : "";
      });
    }

    function loop(now) {
      frame = 0;
      const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.016;
      last = now;
      const w = 10.5;
      const zeta = 0.9;
      vel += ((target - pos) * w * w - vel * 2 * zeta * w) * dt;
      pos += vel * dt;
      const max = maxScroll();
      if (pos < 0) {
        pos = 0;
        vel = Math.abs(vel) * 0.18;
      } else if (pos > max) {
        pos = max;
        vel = -Math.abs(vel) * 0.18;
      }
      const before = folderList.scrollTop;
      writing = true;
      folderList.scrollTop = pos;
      writing = false;
      // the camera reads how far the list actually moved, exactly as the page reads
      // the scrollbar: a smoothed velocity that decays after the wheels stop
      fly = fly * 0.78 + (folderList.scrollTop - before) * 0.22;
      paint();
      if (Math.abs(vel) > 2 || Math.abs(target - pos) > 0.5 || Math.abs(fly) > 0.32) {
        frame = window.requestAnimationFrame(loop);
      } else {
        vel = 0;
        fly = 0;
        pos = target = clamp(pos, 0, max);
        last = 0;
        paint();
      }
    }

    function kick() {
      if (frame) return;
      last = 0;
      frame = window.requestAnimationFrame(loop);
    }

    folderList.addEventListener(
      "wheel",
      (event) => {
        if (event.ctrlKey) return;
        const max = maxScroll();
        if (max < 1) return; // it all fits, so there is nothing to throw
        event.preventDefault();
        const unit =
          event.deltaMode === 1 ? 26 : event.deltaMode === 2 ? folderList.clientHeight : 1;
        // one notch is geared up: the list is thrown nearly twice as far as asked
        target = clamp(target + event.deltaY * unit * 1.8, 0, max);
        kick();
      },
      { passive: false }
    );

    folderList.addEventListener(
      "scroll",
      () => {
        if (writing) return;
        if (Math.abs(folderList.scrollTop - pos) < 1.5) return;
        // the keyboard, the scrollbar or focus moved it: take that position as
        // ours, without dragging the list anywhere, and let the camera see the jump
        pos = target = folderList.scrollTop;
        vel = 0;
        kick();
      },
      { passive: true }
    );

    window.addEventListener(
      "resize",
      () => {
        if (folderOpen) measure();
      },
      { passive: true }
    );

    return {
      measure: measure,
      reset: () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        vel = 0;
        fly = 0;
        last = 0;
        folderList.scrollTop = 0;
        pos = target = 0;
        clear();
      }
    };
  })();

  /* ── scratch: the one thing on the page that is yours ────────── */

  const scratch = $("#scratch");
  const scratchStatus = $("#scratch-status");
  let scratchSave = 0;
  let scratchFlash = 0;

  function sizeScratch() {
    if (!scratch) return;
    scratch.style.height = "auto";
    scratch.style.height = Math.max(62, scratch.scrollHeight) + "px";
  }

  if (scratch) {
    scratch.value = store.get("kokonut-scratch", "");
    sizeScratch();
    scratch.addEventListener("input", () => {
      sizeScratch();
      window.clearTimeout(scratchSave);
      scratchSave = window.setTimeout(() => {
        store.set("kokonut-scratch", scratch.value);
        if (!scratchStatus) return;
        scratchStatus.textContent = "saved";
        scratchStatus.classList.add("is-on");
        window.clearTimeout(scratchFlash);
        scratchFlash = window.setTimeout(() => scratchStatus.classList.remove("is-on"), 1500);
      }, 320);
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
      // keycaps and shortcut hints are furniture, not copy: leave them whole
      if (textNode.parentElement && textNode.parentElement.closest("[data-static]")) return;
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
    }
    // Nothing is pre-printed: a task is invisible until its box has been drawn,
    // whether it is a block, a rule or a line of text.
    task.el.classList.add("is-hidden-build");
    task.hasChildTask = false;
  });

  // A box that holds other work stays drawn when scrolling back up: only leaves
  // come apart again, so the page is never less than its boxes.
  tasks.forEach((task) => {
    tasks.forEach((other) => {
      if (other !== task && task.el.contains(other.el)) task.hasChildTask = true;
    });
  });

  const hud = $("#build-hud");
  const hudStatus = $("#hud-status");
  const hudFill = $("#hud-fill");
  const hudPercent = $("#hud-percent");
  const progressFill = $("#progress-fill");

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
      // Only rush when the reader has scrolled past work that is still pending,
      // never during the normal top-down build.
      let overdue = 0;
      for (let i = 0; i < tasks.length; i += 1) {
        const task = tasks[i];
        if (task.built) continue;
        if (task.el.getBoundingClientRect().bottom < 0) overdue += 1;
        else break;
      }
      pace = overdue > 2 ? Math.min(3, 1 + (overdue - 2) * 0.25) : 1;
    }
    return pace * boost * (state.speed || 1);
  }

  function updateProgress() {
    if (typeof relaxPace === "function") relaxPace();
    const count = builtCount();
    const ratio = tasks.length ? count / tasks.length : 0;
    const percent = Math.round(ratio * 100);

    if (hudFill) hudFill.style.transform = "scaleX(" + ratio + ")";
    if (progressFill) progressFill.style.transform = "scaleX(" + ratio + ")";
    if (hudPercent) hudPercent.textContent = percent + "%";
    root.classList.toggle("is-complete", percent === 100);
    if (hud && percent < 100) hud.classList.remove("is-hidden");
  }

  const firstScreen = tasks.filter(
    (task) => task.el.getBoundingClientRect().top < window.innerHeight
  );
  let firstScreenDone = false;

  updateProgress();

  function relaxPace() {
    if (firstScreenDone) return;
    if (!firstScreen.every((task) => task.built)) return;
    firstScreenDone = true;
    boost = 1;
  }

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
  window.__agents = agents; window.__tasks = () => tasks; // debug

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

  const CHATTER_CLAIM = [
    "mine.",
    "I called it.",
    "you're on my pixel.",
    "excuse me.",
    "I was here first.",
    "hands off."
  ];
  const CHATTER_REPLY = [
    "relax.",
    "you were late.",
    "I'm typing.",
    "calm down.",
    "there's room.",
    "after you, then."
  ];
  const CHATTER_BUMP = ["oops.", "watch it.", "sorry.", "oof.", "my bad.", "hey!"];
  const TYPO_WORDS = "abcdefghijklmnopqrstuvwxyz";
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  class Agent {
    constructor(def, index) {
      this.name = def.name;
      this.color = def.color;
      this.ink = def.ink;
      this.index = index;
      this.slot = def.slot == null ? index : def.slot;
      this.extra = !!def.extra;

      this.x = -170 - index * 46;
      this.y = 150 + index * 92;
      this.rx = this.x;
      this.ry = this.y;
      this.vx = 0;
      this.vy = 0;

      this.busy = false;
      this.anim = null;
      this.visible = false;
      this.idleTimer = null;
      this.bubble = null;
      this.lastBump = 0;

      this.el = document.createElement("div");
      this.el.className = "cursor";
      cursorLayer.appendChild(this.el);

      this.caret = document.createElement("span");
      this.caret.className = "caret";
      this.caret.style.display = "none";
      caretLayer.appendChild(this.caret);

      this.paint(def);
      this.el.style.transform = "translate3d(" + Math.round(this.rx) + "px," + Math.round(this.ry) + "px,0)";
    }

    paint(def) {
      this.color = def.color;
      this.ink = def.ink;
      this.bubble = null;
      const label = this.extra ? "" : def.name;
      this.el.innerHTML =
        '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
        '<path d="M4.4 2.2 19.6 12.4l-7.2 1.1 3 6.7-2.8 1.2-3-6.8-4.5 4.1z" ' +
        'fill="' + def.color + '" stroke="' + def.ink + '" stroke-width="1" stroke-linejoin="miter" ' +
        'stroke-miterlimit="4" vector-effect="non-scaling-stroke"/></svg>' +
        (label
          ? '<span class="cursor-tag" style="background:' + def.color + ";color:" + def.ink + '">' +
            label +
            "</span>"
          : "");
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

    // A hand, not a robot: sometimes hesitates halfway, then settles with
    // a tiny correction when it arrives.
    travelTo(x, y, options) {
      const agent = this;
      const startX = this.x;
      const startY = this.y;
      const distance = Math.hypot(x - startX, y - startY);
      const rival = agents.find((other) => other !== agent && other.visible);

      return (async function () {
        if (rival && distance > 200 && Math.random() < 0.55) {
          // the scenic route: straight through a colleague
          await agent.moveTo(
            clamp(rival.rx + jitter(-24, 24), 22, window.innerWidth - 30),
            clamp(rival.ry + jitter(-20, 20), 80, window.innerHeight - 44)
          );
          await wait(jitter(40, 130) / currentPace());
        } else if (distance > 260 && Math.random() < 0.4) {
          const midX = clamp((startX + x) / 2 + jitter(-70, 70), 24, window.innerWidth - 32);
          const midY = clamp((startY + y) / 2 + jitter(-50, 50), 70, window.innerHeight - 44);
          await agent.moveTo(midX, midY);
          await wait(jitter(70, 210) / currentPace());
        }

        await agent.moveTo(x, y, options);

        if (distance > 120 && Math.random() < 0.55) {
          await wait(70);
          await agent.moveTo(x + jitter(-2.6, 2.6), y + jitter(-2.6, 2.6), { duration: 150 });
        }
      })();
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

      // springy knock-back from bumps
      this.rx += this.vx;
      this.ry += this.vy;
      this.vx *= 0.78;
      this.vy *= 0.78;

      this.rx += (this.x - this.rx) * 0.32;
      this.ry += (this.y - this.ry) * 0.32;

      // constant micro-tremble, stronger mid-flight
      const tremble = this.anim ? 1.7 : 0.6;
      const ox = Math.sin(now / 95 + this.index * 3.7) * tremble;
      const oy = Math.cos(now / 117 + this.index * 2.3) * tremble;

      this.el.style.transform =
        "translate3d(" + (this.rx + ox).toFixed(2) + "px," + (this.ry + oy).toFixed(2) + "px,0)";
    }

    // Sit exactly where the next character will land: the pointer leads the
    // text, it does not hover nearby. Long hops across a row snap, like a hand
    // flicking the mouse to the next column.
    followCaret(rect) {
      this.placeCaret(rect);
      const x = rect.right + 3;
      const y = rect.top + rect.height * 0.84;
      if (Math.hypot(x - this.x, y - this.y) > 240) {
        this.x = this.rx = x;
        this.y = this.ry = y;
        return;
      }
      this.x = x;
      this.y = y;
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

    say(text, duration) {
      if (this.bubble || !this.visible) return;
      // Two voices at most: a claim and a comeback, never a chorus.
      if (document.querySelectorAll(".cursor-say").length >= 2) return;
      const bubble = document.createElement("span");
      bubble.className = "cursor-say";
      bubble.textContent = text;
      this.el.appendChild(bubble);
      this.bubble = bubble;
      window.setTimeout(() => {
        if (bubble.parentNode) bubble.remove();
        if (this.bubble === bubble) this.bubble = null;
      }, duration || 1500);
    }

    beginWork() {
      this.leaving = false;
      if (this.idleTimer) {
        window.clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
      this.el.classList.remove("is-resting");
      if (!this.visible) {
        this.visible = true;
        this.show();
      }
    }

    endWork() {
      if (this.idleTimer) window.clearTimeout(this.idleTimer);
      const agent = this;
      this.idleTimer = window.setTimeout(function () {
        if (agent.busy) return;
        // While work remains below the fold they stay on the page, just parked.
        if (tasks.some(function (task) { return !task.built; })) {
          agent.el.classList.add("is-resting");
          return;
        }
        agent.visible = false;
        agent.fade();
      }, 900);
    }

    stop() {
      if (this.anim) {
        const done = this.anim.resolve;
        this.anim = null;
        done();
      }
      this.hideCaret();
    }

    hide() {
      if (this.idleTimer) {
        window.clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
      this.visible = false;
      this.el.classList.remove("is-resting");
      this.el.getAnimations().forEach((animation) => animation.cancel());
      this.el.style.opacity = "0";
      this.hideCaret();
    }

    show() {
      this.visible = true;
      this.el.classList.remove("is-resting");
      this.el.getAnimations().forEach((animation) => animation.cancel());
      this.el.style.opacity = "1";
      this.caret.style.display = "none";
    }

    fade() {
      this.visible = false;
      this.el.classList.remove("is-resting");
      this.hideCaret();
      this.el.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 420,
        easing: "ease",
        fill: "forwards"
      });
    }
  }

  const stats = { typos: 0, bumps: 0, talks: 0, joins: 0 };
  window.__swarm = stats;

  function greetRival(agent) {
    const now = performance.now();
    if (now - lastChatter < 4200) return;
    const rival = agents.find((other) => other !== agent && other.visible);
    if (!rival) return;

    lastChatter = now;
    stats.talks += 1;
    agent.say(pick(CHATTER_CLAIM), 1700);
    window.setTimeout(function () {
      if (rival.visible) rival.say(pick(CHATTER_REPLY), 1500);
    }, 660);
  }

  function spark(x, y) {
    const el = document.createElement("div");
    el.className = "swarm-spark";
    el.textContent = "✳";
    const base = "translate3d(" + (x - 8) + "px," + (y - 12) + "px,0)";
    el.style.transform = base;
    caretLayer.appendChild(el);
    el.animate(
      [
        { opacity: 0, transform: base + " scale(0.4)" },
        { opacity: 1, offset: 0.25, transform: base + " scale(1)" },
        { opacity: 0, transform: base + " scale(1.6) translateY(-7px)" }
      ],
      { duration: 640, easing: "ease-out" }
    )
      .finished.then(() => el.remove())
      .catch(() => el.remove());
  }

  let lastChatter = 0;

  function handleBumps(now) {
    for (let i = 0; i < agents.length; i += 1) {
      for (let j = i + 1; j < agents.length; j += 1) {
        const a = agents[i];
        const b = agents[j];
        if (!a.visible || !b.visible) continue;
        if (!a.anim && !b.anim) continue;

        const dx = b.rx - a.rx;
        const dy = b.ry - a.ry;
        const distance = Math.hypot(dx, dy);
        if (distance > 34 || distance < 0.5) continue;
        if (now - a.lastBump < 1200 || now - b.lastBump < 1200) continue;

        a.lastBump = now;
        b.lastBump = now;

        const nx = dx / distance;
        const ny = dy / distance;
        a.vx -= nx * 3.4;
        a.vy -= ny * 3.4;
        b.vx += nx * 3.4;
        b.vy += ny * 3.4;

        stats.bumps += 1;
        spark((a.rx + b.rx) / 2, (a.ry + b.ry) / 2);
        if (Math.random() < 0.5) a.say(pick(CHATTER_BUMP), 1200);
      }
    }
  }

  function maybeChatter(now) {
    if (now - lastChatter < 8000) return;
    const talking = agents.filter((agent) => agent.visible && agent.busy);
    if (talking.length < 2 || Math.random() > 0.02) return;

    lastChatter = now;
    stats.talks += 1;
    talking[0].say(pick(CHATTER_CLAIM), 1800);
    window.setTimeout(function () {
      if (talking[1]) talking[1].say(pick(CHATTER_REPLY), 1600);
    }, 620);
  }

  const MAX_AGENTS = 6;

  function buildAgents() {
    const defs = PALETTES[root.getAttribute("data-theme") === "midnight" ? "midnight" : "paper"];
    if (!agents.length) {
      defs.forEach((def, index) => agents.push(new Agent({ ...def, slot: index }, index)));
    } else {
      agents.forEach((agent) => agent.paint(defs[agent.slot % defs.length]));
    }
  }

  buildAgents();

  // Extra hands: anonymous cursors that walk in from the right when the page
  // is behind and every named agent is already busy.
  function spawnAgent() {
    const defs = PALETTES[root.getAttribute("data-theme") === "midnight" ? "midnight" : "paper"];
    const slot = agents.length % defs.length;
    const base = defs[slot];
    const agent = new Agent({ name: "", color: base.color, ink: base.ink, slot: slot, extra: true }, agents.length);
    agent.leaving = false;
    agent.x = window.innerWidth + 30 + jitter(0, 60);
    agent.y = jitter(140, Math.max(200, window.innerHeight - 160));
    agent.rx = agent.x;
    agent.ry = agent.y;
    agents.push(agent);
    agent.beginWork();
    agent.el.style.opacity = "1";
    stats.joins += 1;
  }

  function removeExtras() {
    for (let i = agents.length - 1; i >= 0; i -= 1) {
      const agent = agents[i];
      if (!agent.extra) continue;
      // Never pull the element out from under a hand that is still working:
      // its move promises are resolved by the tick loop.
      if (agent.busy || agent.anim) {
        agent.leaving = false;
        continue;
      }
      agent.stop();
      agent.el.remove();
      agent.caret.remove();
      agents.splice(i, 1);
    }
  }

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

  const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  // The box an agent is about to draw, expressed as a path that starts at the
  // corner closest to the hand and walks around the rectangle.
  function framePath(rect, fromX, fromY) {
    const pad = 7;
    const x = Math.round(rect.left - pad);
    const y = Math.round(rect.top - pad);
    const w = Math.max(10, Math.round(rect.width + pad * 2));
    const h = Math.max(10, Math.round(rect.height + pad * 2));
    const corners = [
      { x: x, y: y },
      { x: x + w, y: y },
      { x: x + w, y: y + h },
      { x: x, y: y + h }
    ];

    let start = 0;
    let best = Infinity;
    corners.forEach((corner, index) => {
      const distance = Math.hypot(corner.x - fromX, corner.y - fromY);
      if (distance < best) {
        best = distance;
        start = index;
      }
    });

    const points = [];
    for (let i = 0; i <= 4; i += 1) points.push(corners[(start + i) % 4]);

    const stops = [0];
    let length = 0;
    for (let i = 0; i < 4; i += 1) {
      length += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      stops.push(length);
    }

    const d = points.map((point, i) => (i ? "L" : "M") + point.x + " " + point.y).join(" ");
    return { x: x, y: y, w: w, h: h, points: points, stops: stops, length: length, d: d };
  }

  function pointAlong(path, distance) {
    let i = 0;
    while (i < 3 && distance > path.stops[i + 1]) i += 1;
    const span = path.stops[i + 1] - path.stops[i] || 1;
    const t = clamp((distance - path.stops[i]) / span, 0, 1);
    return {
      x: path.points[i].x + (path.points[i + 1].x - path.points[i].x) * t,
      y: path.points[i].y + (path.points[i + 1].y - path.points[i].y) * t
    };
  }

  function flashCorner(x, y, dx, dy, color) {
    const tick = 9;
    const group = document.createElementNS(SVG_NS, "g");
    group.setAttribute("stroke", color);
    group.setAttribute("stroke-width", "2");
    group.setAttribute("stroke-linecap", "square");
    group.setAttribute("opacity", "0");

    [
      [tick * dx, 0],
      [0, tick * dy]
    ].forEach((line) => {
      const node = document.createElementNS(SVG_NS, "line");
      node.setAttribute("x1", x);
      node.setAttribute("y1", y);
      node.setAttribute("x2", x + line[0]);
      node.setAttribute("y2", y + line[1]);
      group.appendChild(node);
    });

    guideSvg.appendChild(group);
    group
      .animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0, offset: 1 }], {
        duration: 700,
        easing: "ease-out",
        fill: "forwards"
      })
      .finished.then(() => group.remove())
      .catch(() => group.remove());
  }

  // Draw the frame with the cursor at the head of the stroke: the pointer
  // literally pulls the line around the box, corner ticks popping as it turns.
  function traceFrame(rect, agent, duration) {
    const path = framePath(rect, agent.x, agent.y);
    const shape = document.createElementNS(SVG_NS, "path");
    shape.setAttribute("d", path.d);
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", agent.color);
    shape.setAttribute("stroke-width", "1.25");
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("stroke-dasharray", String(path.length));
    shape.setAttribute("stroke-dashoffset", String(path.length));
    guideSvg.appendChild(shape);

    const ms = Math.max(
      170,
      (duration || clamp(path.length * 0.6, 230, 520)) / currentPace()
    );
    const flashed = [true, false, false, false];

    return new Promise((resolve) => {
      const t0 = performance.now();
      const cornerAt = (index) => {
        const point = path.points[index];
        return point;
      };

      const step = (now) => {
        const p = clamp((now - t0) / ms, 0, 1);
        const drawn = path.length * easeInOut(p);
        shape.setAttribute("stroke-dashoffset", String(path.length - drawn));

        const head = pointAlong(path, drawn);
        agent.x = head.x;
        agent.y = head.y;
        // The tip has to sit on the stroke it is pulling, not trail behind it.
        agent.rx = head.x;
        agent.ry = head.y;

        for (let i = 1; i < 4; i += 1) {
          if (!flashed[i] && drawn >= path.stops[i]) {
            flashed[i] = true;
            const point = cornerAt(i);
            flashCorner(
              point.x,
              point.y,
              point.x === path.x ? 1 : -1,
              point.y === path.y ? 1 : -1,
              agent.color
            );
          }
        }

        if (p < 1) {
          window.requestAnimationFrame(step);
        } else {
          resolve({ shape: shape });
        }
      };
      window.requestAnimationFrame(step);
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
    $$("rect, path", guideSvg).forEach((shape) => shape.remove());
    [guideH, guideV].forEach((line) => (line.style.display = "none"));
  }

  /* ── typing ──────────────────────────────────────────────────── */

  async function typeTask(task, agent) {
    const chars = task.chars;
    if (!chars || !chars.length) return;

    // Display lines are struck slowly, one key at a time; paragraphs settle into
    // a quicker rhythm. Both get jitter, so nothing lands on a metronome.
    const keystroke = chars.length > 90 ? 26 : chars.length > 42 ? 33 : chars.length > 16 ? 48 : 72;

    const typoChance = chars.length > 40 ? 0.72 : chars.length > 12 ? 0.48 : 0.16;
    let typoAt = -1;
    if (Math.random() < typoChance) {
      typoAt = Math.min(
        chars.length - 1,
        Math.floor(jitter(chars.length * 0.25, Math.max(chars.length * 0.25 + 1, chars.length * 0.85)))
      );
    }

    // Pen down at the first character before the first keystroke.
    const first = chars[0].getBoundingClientRect();
    if (first && first.height > 0) {
      await agent.travelTo(first.left + 3, first.top + first.height * 0.84, { duration: 190 });
      agent.placeCaret({ left: first.left, right: first.left - 1, top: first.top, height: first.height });
      await wait(jitter(80, 180) / currentPace());
    }

    for (let i = 0; i < chars.length; i++) {
      if (state.skipped) break;
      const character = chars[i];
      character.classList.add("on");

      // slip on a key, notice it, fix it
      if (i === typoAt) {
        const real = character.textContent;
        let wrong = real;
        let guard = 0;
        while (wrong === real && guard < 12) {
          wrong = TYPO_WORDS[Math.floor(Math.random() * TYPO_WORDS.length)];
          guard += 1;
        }
        character.textContent = wrong;
        character.classList.add("typo");
        stats.typos += 1;
        if (Math.random() < 0.4) agent.say("typo.", 900);
        await wait(jitter(240, 430) / currentPace());
        character.textContent = real;
        character.classList.remove("typo");
        await wait(100 / currentPace());
      }

      // Every keystroke: the caret sits where the ink just landed and the
      // pointer is right behind it, so the hand writes the line.
      agent.followCaret(character.getBoundingClientRect());

      // Every character gets its own uneven beat.
      let beat = (keystroke / currentPace()) * jitter(0.6, 1.55);
      if (Math.random() < 0.05) beat += jitter(70, 190); // a thought
      if (i > 0 && i % 24 === 0) beat += jitter(150, 330); // re-reading the line
      await wait(beat);
    }

    if (state.skipped) chars.forEach((character) => character.classList.add("on"));
    agent.hideCaret();
  }

  function markBuilt(task) {
    task.built = true;
    task.el.dataset.built = "1";
  }

  function markUnbuilt(task) {
    task.built = false;
    task.el.dataset.built = "";
  }

  function revealTask(task) {
    if (task.kind === "type" && task.chars) {
      task.chars.forEach((character) => character.classList.add("on"));
    }
    task.el.classList.remove("is-hidden-build");
  }

  /* ── build / unbuild ─────────────────────────────────────────── */

  async function buildTask(task, agent) {
    if (task.busy || task.built) return;
    task.busy = true;
    agent.busy = true;
    agent.beginWork();
    greetRival(agent);

    try {
      let rect = task.el.getBoundingClientRect();
      // Walk up to the corner the box will be drawn from.
      await agent.travelTo(
        clamp(rect.left - 7, 18, window.innerWidth - 40),
        clamp(rect.top - 5, 88, window.innerHeight - 48)
      );

      if (state.skipped) {
        revealTask(task);
        markBuilt(task);
        return;
      }

      await wait(50 / currentPace());

      rect = task.kind === "type" ? textBounds(task.el) : task.el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        revealTask(task);
        markBuilt(task);
        return;
      }

      // The pointer draws the box itself, corner by corner.
      const frame = await traceFrame(rect, agent);

      if (state.skipped) {
        revealTask(task);
        markBuilt(task);
        fadeFrame(frame);
        return;
      }

      if (task.kind === "type" && task.chars && task.chars.length) {
        // the box is drawn, so the thing being written appears under the pen
        task.el.classList.remove("is-hidden-build");
        await typeTask(task, agent);
        await wait(120 / currentPace());
        fadeFrame(frame);
      } else {
        task.el.classList.remove("is-hidden-build");
        await wait(190 / currentPace());
        fadeFrame(frame);
      }
      markBuilt(task);
    } catch (err) {
      // Never leave content hidden because of a runtime hiccup.
      revealTask(task);
      markBuilt(task);
    } finally {
      task.busy = false;
      agent.busy = false;
      agent.hideCaret();
      agent.endWork();
      updateProgress();
    }
  }

  async function unbuildTask(task, agent) {
    if (task.busy || !task.built) return;
    task.busy = true;
    agent.busy = true;
    agent.beginWork();

    try {
      const rect = task.kind === "type" ? textBounds(task.el) : task.el.getBoundingClientRect();
      await agent.travelTo(
        clamp(rect.left - 7, 18, window.innerWidth - 40),
        clamp(rect.top - 5, 88, window.innerHeight - 40),
        { duration: 420 }
      );

      if (state.skipped) return;

      const frame = await traceFrame(rect, agent, 280);

      if (task.kind === "type" && task.chars) {
        for (let i = task.chars.length - 1; i >= 0; i -= 1) {
          agent.followCaret(task.chars[i].getBoundingClientRect());
          task.chars[i].classList.remove("on");
          await wait(jitter(10, 22) / currentPace());
        }
        task.el.classList.add("is-hidden-build");
        await wait(120 / currentPace());
      } else {
        task.el.classList.add("is-hidden-build");
        await wait(120 / currentPace());
      }

      agent.hideCaret();
      fadeFrame(frame);
      markUnbuilt(task);
    } catch (err) {
      markUnbuilt(task);
    } finally {
      task.busy = false;
      agent.busy = false;
      agent.hideCaret();
      agent.endWork();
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

  let lastSpawn = 0;
  let backlogSince = 0;

  function scheduleBuild() {
    if (!state.started || state.skipped || dir === -1) return;
    if (!agents.length) return;

    const free = agents.filter((agent) => !agent.busy && !agent.leaving);
    let waiting = 0;

    // The whole page gets built, not just the part in the window: once the
    // visible work is taken, the agents carry on down past the fold so a reload
    // always ends with a finished page.
    for (let i = 0; i < tasks.length; i += 1) {
      const task = tasks[i];
      if (task.built || task.busy) continue;

      const agent = free.shift();
      if (agent) buildTask(task, agent);
      else waiting += 1;
    }

    // The queue has been backed up for a while: another cursor jumps in to help.
    const now = performance.now();
    if (!free.length && waiting > 2) {
      if (!backlogSince) backlogSince = now;
      if (now - backlogSince > 1500 && agents.length < MAX_AGENTS && now - lastSpawn > 700) {
        lastSpawn = now;
        backlogSince = now;
        spawnAgent();
      }
    } else {
      backlogSince = 0;
    }
  }

  function scheduleUnbuild(now) {
    if (!state.started || state.skipped || dir !== -1) return;
    if (now - lastUnbuildAt < 380) return;

    // Walk up from the bottom of the document to the first piece of work sitting
    // just under the fold, and take that one apart.
    for (let i = tasks.length - 1; i >= 0; i -= 1) {
      const task = tasks[i];
      const rect = task.el.getBoundingClientRect();
      if (rect.top > window.innerHeight + 220) continue;
      if (!task.built) continue;
      if (task.hasChildTask) continue;
      if (rect.top > window.innerHeight * 0.55) {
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
    if (done) ruleMargins();

    if (!done) {
      completeAt = 0;
      if (retired) retired = false;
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
      window.setTimeout(removeExtras, 900);
    }
  }

  let lastTrim = 0;

  function trimExtras(now) {
    if (now - lastTrim < 1200) return;
    lastTrim = now;
    if (!agents.some((agent) => agent.extra)) return;
    if (agents.some((agent) => agent.busy || agent.anim)) return;
    const pending = tasks.some(
      (task) => !task.built && task.el.getBoundingClientRect().top < window.innerHeight
    );
    if (pending) return;
    agents
      .filter((agent) => agent.extra)
      .forEach((agent) => {
        agent.leaving = true;
        agent.fade();
      });
    window.setTimeout(removeExtras, 700);
  }

  function tick(now) {
    agents.forEach((agent) => agent.animate(now));
    handleBumps(now);
    maybeChatter(now);
    trackScroll();
    scheduleBuild();
    trimExtras(now);
    scheduleUnbuild(now);
    updateGuides();
    updateHudLabel();
    if (marginPlay) marginPlay.frame(now);
    maybeRetire(now);
    window.requestAnimationFrame(tick);
  }

  /* ── the margins: ruled when the page is done, then the cursors play ── */

  let marginsRuled = false;

  function ruleMargins() {
    if (marginsRuled) return;
    marginsRuled = true;
    document.documentElement.classList.add("is-ruled");
  }

  const marginsEl = $("#margins");
  const marginStage = $("#margin-play");

  const marginPlay = (function marginGame() {
    if (!marginsEl || !marginStage) return null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;

    const CURSOR_PATH = "M4.4 2.2 19.6 12.4l-7.2 1.1 3 6.7-2.8 1.2-3-6.8-4.5 4.1z";
    const LINE = 84;
    const LOOP = 16000;

    // The thing they fight over: a straight line, the piece missing from the rule.
    const lineEl = document.createElement("div");
    lineEl.className = "mp-line";
    marginStage.appendChild(lineEl);

    function makeCursor(cls) {
      const el = document.createElement("div");
      el.className = "mp-cursor " + cls;
      el.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CURSOR_PATH +
        '" vector-effect="non-scaling-stroke"></path></svg>';
      marginStage.appendChild(el);
      return {
        el: el,
        svg: el.firstChild,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        tx: 0,
        ty: 0,
        heading: 0,
        said: null,
        dodgeAt: 0,
        // the ellipse its target travels on — this is what keeps it moving
        ax: 0,
        ay: 0,
        rx: 0,
        ry: 0,
        rate: 0,
        phase: 0,
        free: false
      };
    }

    const one = makeCursor("is-a");
    const two = makeCursor("is-b");
    two.phase = 2.1;

    const spark = document.createElement("span");
    spark.className = "mp-spark";
    spark.textContent = "✳";
    marginStage.appendChild(spark);

    // the stick: a grip point and an angle, both on springs
    const stick = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, a: Math.PI / 2, av: 0, at: Math.PI / 2 };

    let playing = false;
    let t0 = 0;
    let step = 0;
    let last = 0;
    let side = "left";
    let follow = true;
    let dropped = false;
    let carrier = null;
    let runner = one;
    let chaser = two;
    let swing = null;
    let stolen = false;
    let delivering = false;
    let slideUntil = 0;
    const steps = [];

    // The line is part of the rule until someone takes it: the rule's gap only
    // exists while the bar is out, so the page looks untouched beforehand.
    function setStolen(on) {
      if (stolen === on) return;
      stolen = on;
      lineEl.classList.toggle("is-out", on);
      if (marginsEl) {
        marginsEl.classList.toggle("is-stolen-left", on && side === "left");
        marginsEl.classList.toggle("is-stolen-right", on && side === "right");
      }
    }

    function clamp(v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    }

    function bounds(forSide) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const half = Math.max(0, (w - 1600) / 2);
      const top = 78;
      const tall = Math.max(0, h - 156);
      const notchY = top + tall * 0.46;
      const spread = Math.min(300, Math.max(140, tall * 0.28));
      const minY = Math.max(140, notchY - spread);
      const maxY = Math.min(h - 150, notchY + spread);
      if (forSide === "left") {
        return {
          minX: 66,
          maxX: Math.max(104, half - 26),
          minY: minY,
          maxY: maxY,
          ruleX: 54,
          ruleTop: top,
          tall: tall
        };
      }
      return {
        minX: Math.min(w - 104, w - half + 26),
        maxX: w - 66,
        minY: minY,
        maxY: maxY,
        ruleX: w - 54,
        ruleTop: top,
        tall: tall
      };
    }

    function notch() {
      const b = bounds(side);
      return { x: b.ruleX - 1, y: b.ruleTop + b.tall * 0.46 - LINE / 2 };
    }

    function restLine() {
      const n = notch();
      stick.x = stick.tx = n.x;
      stick.y = stick.ty = n.y;
      stick.vx = stick.vy = 0;
      stick.a = stick.at = Math.PI / 2;
      stick.av = 0;
      paintLine();
    }

    // the bubble rides along with the hand; this keeps it on the paper when the
    // hand drifts toward an edge
    function placeSay(c) {
      if (!c.said || !c.saidW) return;
      const left = c.x + 6 - c.saidW;
      const x = clamp(left, 6, Math.max(6, window.innerWidth - 6 - c.saidW));
      const dx = Math.round(x - left);
      // note: `translate`, not `transform` — the say-in animation owns transform
      c.said.style.translate = dx ? dx + "px" : "";
    }

    function say(who, text, ms) {
      if (who.said) who.said.remove();
      const node = document.createElement("span");
      node.className = "cursor-say";
      node.textContent = text;
      who.el.appendChild(node);
      who.said = node;
      who.saidW = node.getBoundingClientRect().width;
      placeSay(who);
      window.setTimeout(() => {
        if (who.said === node) {
          node.remove();
          who.said = null;
        }
      }, ms || 1400);
    }

    function hop(who) {
      who.el.classList.remove("is-hop");
      void who.el.offsetWidth;
      who.el.classList.add("is-hop");
      window.setTimeout(() => who.el.classList.remove("is-hop"), 380);
    }

    function burst(x, y) {
      spark.animate(
        [
          { transform: "translate3d(" + x + "px," + y + "px,0) scale(0.45)", opacity: 0 },
          {
            transform: "translate3d(" + x + "px," + (y - 6) + "px,0) scale(1.3)",
            opacity: 1,
            offset: 0.3
          },
          { transform: "translate3d(" + x + "px," + (y - 20) + "px,0) scale(0.9)", opacity: 0 }
        ],
        { duration: 560, easing: "ease-out" }
      );
    }

    // A hand never stops, so its target is never a fixed point: it travels an
    // ellipse around a centre. Change the centre and it changes direction
    // without ever arriving anywhere.
    function orbit(c, x, y, rx, ry, rate) {
      c.rx = Math.min(rx, (bounds(side).maxX - bounds(side).minX) / 2);
      c.ry = Math.min(ry, (bounds(side).maxY - bounds(side).minY) / 2);
      c.rate = rate;
      keepCentre(c, x, y);
    }

    // the ellipse has to fit in the margin, or the target sits on a clamp and
    // the hand crawls; centres are pulled in by the radius they need
    function keepCentre(c, x, y) {
      if (c.free) {
        c.ax = x;
        c.ay = y;
        return;
      }
      const b = bounds(side);
      c.ax = clamp(x, b.minX + c.rx, b.maxX - c.rx);
      c.ay = clamp(y, b.minY + c.ry, b.maxY - c.ry);
    }

    function drive(c, now, b) {
      if (!c.rate) return;
      const t = now / 1000 + c.phase;
      const a = t * c.rate;
      const sway = Math.sin(t * 0.31 + c.phase * 2) * 0.22;
      const x = c.ax + Math.cos(a) * c.rx * (1 + sway);
      const y = c.ay + Math.sin(a * 0.79 + 0.9) * c.ry * (1 - sway);
      c.tx = c.free ? x : clamp(x, b.minX, b.maxX);
      c.ty = c.free ? y : clamp(y, b.minY, b.maxY);
    }

    // the wide patrol, and the loping run through it
    function roam(c, now) {
      const b = bounds(side);
      orbit(
        c,
        (b.minX + b.maxX) / 2,
        (b.minY + b.maxY) / 2,
        ((b.maxX - b.minX) / 2) * 0.84,
        ((b.maxY - b.minY) / 2) * 0.8,
        1.15
      );
      drive(c, now, b);
    }

    // a hand that has stopped to do something still shifts its weight
    function hover(c, x, y, r, rate) {
      orbit(c, x, y, r, r * 0.85, rate);
    }

    // a hand doesn't turn on a point: it leans and overshoots a little
    function dodge(c, from) {
      const b = bounds(side);
      const dx = c.x - from.x;
      const dy = c.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      c.vx += (dx / d) * 300;
      c.vy += (dy / d) * 300;
      // it doesn't stop and turn: the line it is running slides away
      keepCentre(c, c.ax + (dx / d) * 54, c.ay + (dy / d) * 54);
    }

    function seek(c, dt, w, z, vmax) {
      const k = w * w;
      const damp = 2 * z * w;
      c.vx += ((c.tx - c.x) * k - c.vx * damp) * dt;
      c.vy += ((c.ty - c.y) * k - c.vy * damp) * dt;
      const sp = Math.hypot(c.vx, c.vy);
      if (sp > vmax) {
        c.vx *= vmax / sp;
        c.vy *= vmax / sp;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (sp > 40) c.heading = Math.atan2(c.vy, c.vx);
    }

    function paintCursor(c, now, phase) {
      const sp = Math.hypot(c.vx, c.vy);
      // a hand is never completely still: a tremor while it moves, a slow
      // drift while it waits
      const tremor = sp > 70 ? Math.sin(now / 68 + phase) * Math.min(1.1, sp * 0.0035) : 0;
      const idleX = sp < 40 ? Math.sin(now / 1400 + phase) * 0.9 : 0;
      const idleY = sp < 40 ? Math.cos(now / 1700 + phase) * 0.7 : 0;
      c.el.style.transform =
        "translate3d(" + Math.round(c.x + idleX) + "px," +
        Math.round(c.y + tremor + idleY) + "px,0)";
      c.svg.style.transform = "rotate(" + clamp(c.vx * 0.011, -9, 9).toFixed(2) + "deg)";
    }

    function paintLine() {
      lineEl.style.transform =
        "translate3d(" + stick.x.toFixed(1) + "px," + stick.y.toFixed(1) + "px,0) rotate(" +
        stick.a.toFixed(3) + "rad)";
    }

    function tip() {
      return { x: stick.x + Math.cos(stick.a) * LINE, y: stick.y + Math.sin(stick.a) * LINE };
    }

    function segDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = dx * dx + dy * dy || 1;
      let t = ((px - x1) * dx + (py - y1) * dy) / len;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
    }

    function landHit(victim, point) {
      burst(point.x, point.y);
      const b = bounds(side);
      const dx = victim.x + 9 - stick.x;
      const dy = victim.y + 9 - stick.y;
      const d = Math.hypot(dx, dy) || 1;
      victim.vx += (dx / d) * 1150;
      victim.vy += (dy / d) * 950;
      victim.tx = clamp(victim.x + (dx / d) * 210, b.minX, b.maxX);
      victim.ty = clamp(victim.y + (dy / d) * 210, b.minY, b.maxY);
      hop(victim);
      say(victim, "ow", 1300);
    }

    function startSwing(now, victim, hard) {
      if (carrier) {
        // the hand doesn't stop to swing: it steps into the strike and keeps going
        const dx = victim.x - carrier.x;
        const dy = victim.y - carrier.y;
        const d = Math.hypot(dx, dy) || 1;
        orbit(carrier, carrier.x + (dx / d) * 48, carrier.y + (dy / d) * 48, 22, 20, 2.9);
      }
      const aim = Math.atan2(victim.y + 9 - stick.y, victim.x + 9 - stick.x);
      swing = { t0: now, aim: aim, victim: victim, hard: hard, done: false };
      if (!hard) {
        // it whistles past: the other one has already moved
        follow = false;
        dodge(victim, { x: stick.x, y: stick.y });
        say(victim, "ha", 1000);
      }
    }

    function enter(now) {
      const b = bounds(side);
      // they come up over the bottom edge of the paper rather than appear
      one.x = b.minX + (b.maxX - b.minX) * 0.3;
      one.y = window.innerHeight + 70;
      two.x = one.x + 52;
      two.y = window.innerHeight + 140;
      one.vx = one.vy = two.vx = two.vy = 0;
      one.free = two.free = false;
      runner = one;
      chaser = two;
      carrier = null;
      dropped = false;
      delivering = false;
      follow = true;
      swing = null;
      roam(runner, now);
      chaser.tx = runner.x;
      chaser.ty = runner.y;
      setStolen(false);
      restLine();
      paintCursor(one, now, 0);
      paintCursor(two, now, 2.1);
    }

    steps.push({ at: 0, run: (now) => enter(now) });

    // the chase, going nowhere in particular
    steps.push({ at: 900, run: (now) => roam(runner, now) });

    // it drifts over to the rule and slides along it, looking for the seam
    steps.push({
      at: 4400,
      run: () => {
        const b = bounds(side);
        const n = notch();
        // a wide loop that keeps swinging past the rule: close enough to snatch
        // from, wide enough that the chase has somewhere to go
        orbit(runner, b.minX + 82, n.y + 6, 54, 82, 1.55);
      }
    });

    // takes the line out of the rule and runs with it
    steps.push({
      at: 5650,
      run: (now) => {
        carrier = runner;
        dropped = false;
        delivering = false;
        slideUntil = now + 240;
        setStolen(true);
        say(chaser, "hey —", 1100);
        const b = bounds(side);
        orbit(runner, b.maxX - 48, b.minY + 78, (b.maxX - b.minX) * 0.42, 82, 1.45);
      }
    });

    steps.push({
      at: 6800,
      run: () => {
        const b = bounds(side);
        orbit(runner, b.maxX - 26, b.minY + 36, (b.maxX - b.minX) * 0.24, 44, 1.75);
      }
    });

    steps.push({ at: 7300, run: (now) => startSwing(now, chaser, false) });

    steps.push({
      at: 7750,
      run: () => {
        // having ducked, it goes straight back for the line
        follow = false;
        hover(chaser, stick.x + 30, stick.y + 22, 24, 3.0);
      }
    });

    steps.push({ at: 8100, run: (now) => startSwing(now, chaser, true) });

    steps.push({
      at: 9100,
      run: (now) => {
        // the line is let go and settles on the floor of the margin
        const b = bounds(side);
        carrier = null;
        dropped = true;
        stick.tx = clamp(stick.x + 26, b.minX, b.maxX);
        stick.ty = b.maxY - 8;
        say(runner, "mine", 1500);
        roam(runner, now);
      }
    });

    steps.push({
      at: 10400,
      run: () => {
        follow = false;
        hover(chaser, stick.x - 12, stick.y - 14, 26, 2.9);
      }
    });

    steps.push({
      at: 11400,
      run: () => {
        carrier = chaser;
        dropped = false;
        slideUntil = 0;
        say(chaser, "got it", 1100);
        const b = bounds(side);
        const n = notch();
        orbit(chaser, n.x + Math.min(96, (b.maxX - b.minX) * 0.3), n.y + 10, (b.maxX - b.minX) * 0.2, 58, 1.6);
      }
    });

    steps.push({
      at: 12300,
      run: () => {
        // the bar lines up with the rule and goes in ahead of the hand
        delivering = true;
        const n = notch();
        hover(chaser, n.x + 26, n.y + 36, 17, 3.1);
      }
    });

    steps.push({
      at: 13150,
      run: () => {
        // a hand-over that never quite landed is finished here, off the paper
        if (stolen) {
          const n = notch();
          stick.x = stick.tx = n.x;
          stick.y = stick.ty = n.y;
          stick.vx = stick.vy = 0;
          stick.a = stick.at = Math.PI / 2;
          stick.av = 0;
          setStolen(false);
        }
        carrier = null;
        delivering = false;
        dropped = false;
        // no loitering: the chase picks straight back up
        follow = true;
        say(runner, "hmph", 1200);
      }
    });

    steps.push({
      at: 14200,
      run: () => {
        const swap = runner;
        runner = chaser;
        chaser = swap;
        follow = true;
      }
    });

    // and they run off the bottom of the paper, still chasing each other, so
    // the loop can restart without anyone being seen to jump
    steps.push({
      at: 14400,
      run: () => {
        const b = bounds(side);
        const cx = (b.minX + b.maxX) / 2;
        follow = false;
        swing = null;
        carrier = null;
        one.free = two.free = true;
        orbit(runner, cx + 40, window.innerHeight + 210, 26, 24, 1.25);
        orbit(chaser, cx - 50, window.innerHeight + 300, 30, 22, 1.45);
      }
    });

    function frame(now) {
      if (window.innerWidth < 1820) return;
      if (!document.documentElement.classList.contains("is-ruled")) return;
      if (!playing) {
        begin(now);
        return;
      }

      let dt = last ? (now - last) / 1000 : 0.016;
      last = now;
      if (dt > 0.05) dt = 0.05;
      if (dt <= 0) return;

      const t = now - t0;
      if (t < 0) return;

      while (step < steps.length && t >= steps[step].at) {
        steps[step].run(now);
        step += 1;
      }

      if (t > LOOP) {
        cycle(now);
        return;
      }

      const b = bounds(side);

      // both hands are always being pulled somewhere that is itself moving
      drive(runner, now, b);
      drive(chaser, now, b);

      if (follow) {
        // it runs the same line, a hand's length back: a chase, not a convoy
        const sp = Math.hypot(runner.vx, runner.vy);
        const bx = sp > 20 ? runner.vx / sp : 1;
        const by = sp > 20 ? runner.vy / sp : 0;
        chaser.tx = clamp(runner.x - bx * 82 + runner.vx * 0.08, b.minX, b.maxX);
        chaser.ty = clamp(runner.y - by * 82 + runner.vy * 0.08, b.minY, b.maxY);
      }

      // being chased makes you flinch away from the hand
      if (!swing && !runner.free && now - runner.dodgeAt > 380) {
        const gap = Math.hypot(chaser.x - runner.x, chaser.y - runner.y);
        if (gap < 96) {
          dodge(runner, chaser);
          runner.dodgeAt = now;
        }
      }

      if (swing) {
        const st = now - swing.t0;
        if (st < 150) {
          stick.at = swing.aim - 1.95;
        } else if (st < 420) {
          stick.at = swing.aim + (swing.hard ? 1.05 : 0.45);
          if (!swing.done && st > 200) {
            const point = tip();
            const far = segDist(
              swing.victim.x + 9,
              swing.victim.y + 9,
              stick.x,
              stick.y,
              point.x,
              point.y
            );
            if (far < 24 || (swing.hard && st > 380)) {
              swing.done = true;
              if (swing.hard) landHit(swing.victim, point);
            }
          }
        } else if (st > 700) {
          swing = null;
        }
      } else if (carrier) {
        stick.at = now < slideUntil ? Math.PI / 2 : carrier.heading + 2.45;
      } else if (dropped) {
        stick.at = 0.12;
      } else {
        const n = notch();
        stick.tx = n.x;
        stick.ty = n.y;
        stick.at = Math.PI / 2;
      }

      if (carrier && !delivering) {
        stick.tx = carrier.x + 9;
        stick.ty = carrier.y + 17;
      }

      if (delivering && !swing) {
        // on the way home the bar lines up with the rule and goes in first
        const n = notch();
        stick.tx = n.x;
        stick.ty = n.y;
        stick.at = Math.PI / 2;
      }

      // grip: a looser spring than the hand, so the line trails behind it
      const gw = carrier ? 17 : 12;
      const gz = carrier ? 0.72 : 0.95;
      stick.vx += ((stick.tx - stick.x) * gw * gw - stick.vx * 2 * gz * gw) * dt;
      stick.vy += ((stick.ty - stick.y) * gw * gw - stick.vy * 2 * gz * gw) * dt;
      stick.x += stick.vx * dt;
      stick.y += stick.vy * dt;

      // angle: softer when carried, whip-fast during a swing
      let delta = stick.at - stick.a;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      const aw = swing ? 27 : 13;
      const az = swing ? 0.6 : 0.85;
      stick.av += (delta * aw * aw - stick.av * 2 * az * aw) * dt;
      stick.a += stick.av * dt;
      if (stick.a > Math.PI) stick.a -= Math.PI * 2;
      else if (stick.a < -Math.PI) stick.a += Math.PI * 2;

      if (delivering && stolen && !swing) {
        const n = notch();
        if (Math.abs(stick.x - n.x) < 4 && Math.abs(stick.y - n.y) < 4 && Math.abs(stick.a - Math.PI / 2) < 0.22) {
          stick.x = stick.tx = n.x;
          stick.y = stick.ty = n.y;
          stick.vx = stick.vy = 0;
          stick.a = stick.at = Math.PI / 2;
          stick.av = 0;
          delivering = false;
          dropped = false;
          setStolen(false);
        }
      }

      seek(runner, dt, 12.5, 0.92, 1500);
      seek(chaser, dt, 10.8, 0.95, 1350);

      // the paper ends: a flung hand stops at the edge instead of leaving it
      const edgeX = window.innerWidth - 20;
      const edgeY = window.innerHeight - 20;
      [runner, chaser].forEach((c) => {
        if (c.free) return; // leaving the paper at the end of the loop
        if (c.x > edgeX) { c.x = edgeX; c.vx = Math.min(c.vx, 0); }
        else if (c.x < 4) { c.x = 4; c.vx = Math.max(c.vx, 0); }
        if (c.y > edgeY) { c.y = edgeY; c.vy = Math.min(c.vy, 0); }
        else if (c.y < 4) { c.y = 4; c.vy = Math.max(c.vy, 0); }
      });

      paintCursor(runner, now, 0);
      paintCursor(chaser, now, 2.1);
      placeSay(runner);
      placeSay(chaser);
      paintLine();
    }

    function begin(now) {
      playing = true;
      enter(now);
      t0 = now + 1400;
      window.setTimeout(() => marginStage.classList.add("is-on"), 700);
    }

    function cycle(now) {
      if (one.said) one.said.remove();
      if (two.said) two.said.remove();
      one.said = two.said = null;
      side = side === "left" ? "right" : "left";
      step = 0;
      t0 = now;
      enter(now);
    }

    function reset() {
      playing = false;
      carrier = null;
      dropped = false;
      delivering = false;
      follow = true;
      swing = null;
      step = 0;
      last = 0;
      one.free = two.free = false;
      if (one.said) one.said.remove();
      if (two.said) two.said.remove();
      one.said = two.said = null;
      setStolen(false);
      restLine();
      marginStage.classList.remove("is-on");
    }

    return { frame: frame, reset: reset };
  })();

  /* ── controls ────────────────────────────────────────────────── */

  function revealEverything() {
    tasks.forEach((task) => {
      revealTask(task);
      markBuilt(task);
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
    lastSpawn = 0;
    backlogSince = 0;
    completeAt = 0;
    retired = false;
    removeExtras();

    tasks.forEach((task) => {
      markUnbuilt(task);
      task.busy = false;
      if (task.kind === "type" && task.chars) {
        task.chars.forEach((character) => character.classList.remove("on"));
      } else {
        task.el.classList.add("is-hidden-build");
      }
    });

    clearFrames();
    marginsRuled = false;
    document.documentElement.classList.remove("is-ruled");
    if (marginPlay) marginPlay.reset();
    if (hud) hud.classList.remove("is-hidden");
    updateProgress();

    agents.forEach((agent) => {
      agent.busy = false;
      agent.stop();
      agent.hide();
      agent.vx = 0;
      agent.vy = 0;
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
    const target = event.target;
    const tag = (target && target.tagName) || "";
    const typing =
      tag === "INPUT" || tag === "TEXTAREA" || Boolean(target && target.isContentEditable);

    if (event.key === "Escape") {
      if (folderOpen) {
        closeFolder(true);
        return;
      }
      if (searchInput && document.activeElement === searchInput) {
        searchInput.value = "";
        syncSearchGhost();
      }
      if (typing && target && target.blur) target.blur();
      return;
    }

    // Commands that need a modifier, because bare letters belong to the query.
    if (event.altKey) {
      if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        replay();
        return;
      }
      if (event.key === "s" || event.key === "S") {
        event.preventDefault();
        skipAll();
      }
      return;
    }

    if (typing || event.metaKey || event.ctrlKey) return;

    // while the shelf is open the keyboard belongs to it
    if (folderOpen) {
      if (event.key === "Tab") trapFolder(event);
      // a folder's number swaps shelves; the other numbers stay asleep in here
      else if (/^[1-6]$/.test(event.key)) {
        const swap = pins[Number(event.key) - 1];
        if (swap && swap.dataset.folder) {
          event.preventDefault();
          openFolder(swap);
        }
      }
      return;
    }

    if (event.key === "/") {
      event.preventDefault();
      focusSearch();
      return;
    }

    if (/^[1-6]$/.test(event.key)) {
      event.preventDefault();
      openPin(Number(event.key));
      return;
    }

    // Anything else you type is the search you came here to run.
    if (event.key.length === 1 && event.key !== " ") {
      event.preventDefault();
      focusSearch(event.key);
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

  /* ── depth: the page sits on planes, the scroll is the camera ── */

  const DEPTH = 1500;
  const planes = $$(".hero, .section, .footer");
  let planeBoxes = [];
  let depthFrame = 0;
  let lastDepthY = window.scrollY;
  let flyVel = 0;

  planes.forEach((el) => el.classList.add("plane"));

  function measurePlanes() {
    planes.forEach((el) => {
      el.style.transform = "";
      el.style.opacity = "";
      el.style.filter = "";
      el.style.zIndex = "";
    });
    planeBoxes = planes.map((el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top + window.scrollY, height: rect.height };
    });
  }

  function paintDepth(velocity) {
    if (reduceMotion) return;
    const vh = window.innerHeight;
    const y = window.scrollY;
    const strength = clamp(window.innerWidth / 1440, 0.62, 1);
    // while the wheel is moving the whole stack surges at the camera, then settles
    const surge = clamp(velocity * 1.5, -95, 95) * strength;

    planes.forEach((el, index) => {
      const box = planeBoxes[index];
      if (!box || box.height < 1) return;

      const centre = box.top + box.height / 2 - y;
      // +1 = already leaving past the top, 0 = dead centre, -1 = still under the fold
      const d = clamp((vh / 2 - centre) / (vh / 2 + box.height / 2), -1.7, 1.7);
      // flatten the middle band: a panel you are reading stays square
      const eased = Math.sign(d) * Math.pow(Math.min(1, Math.abs(d)), 1.7);

      const z = (eased < 0 ? eased * 330 : eased * 210) * strength + surge;
      // vanishing point stays on the middle of the screen, not on each panel
      const slide = (z / DEPTH) * (centre - vh / 2) * 0.4;
      // panels sit on a drum that rolls upward, so the near edge always faces you
      const tilt = -eased * 5 * strength;
      // the panel you leave burns off as it goes, so it never sits on the next one
      const fade = eased > 0 ? clamp(1 - Math.max(0, eased - 0.24) * 2.4, 0.04, 1) : 1;
      // depth of field: only the panel you are reading is in focus
      const soft =
        Math.min(2.2, Math.abs(velocity) * 0.05) * Math.min(1, Math.abs(eased) * 1.4);

      el.style.transform =
        "perspective(" + DEPTH + "px) translate3d(0," +
        slide.toFixed(1) +
        "px," +
        z.toFixed(1) +
        "px) rotateX(" +
        tilt.toFixed(2) +
        "deg)";
      // a plane that has not been drawn yet stays hidden, whatever the camera says
      el.style.opacity = el.classList.contains("is-hidden-build") ? "" : fade.toFixed(3);
      el.style.filter = soft > 0.15 ? "blur(" + soft.toFixed(2) + "px)" : "";
      el.style.zIndex = String(10 + Math.round(z / 34));
    });
  }

  function depthLoop() {
    depthFrame = 0;
    const y = window.scrollY;
    const dy = clamp(y - lastDepthY, -220, 220);
    lastDepthY = y;
    flyVel = flyVel * 0.78 + dy * 0.22;

    paintDepth(flyVel);

    if (Math.abs(flyVel) > 0.4 || Math.abs(dy) > 0.4) {
      depthFrame = window.requestAnimationFrame(depthLoop);
    } else {
      flyVel = 0;
      paintDepth(0);
      root.classList.remove("is-flying");
    }
  }

  function kickDepth() {
    if (reduceMotion || depthFrame) return;
    root.classList.add("is-flying");
    depthFrame = window.requestAnimationFrame(depthLoop);
  }

  measurePlanes();

  if (reduceMotion) {
    planes.forEach((el) => {
      el.style.transform = "";
      el.style.opacity = "";
      el.style.filter = "";
    });
  } else {
    paintDepth(0);
    window.addEventListener("scroll", kickDepth, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        measurePlanes();
        kickDepth();
      },
      { passive: true }
    );
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measurePlanes();
        paintDepth(0);
      });
    }
  }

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
