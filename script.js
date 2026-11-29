(function () {
  const html = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const clockEl = document.getElementById("clock");
  const dateGreetingEl = document.getElementById("date-greeting");
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const engineSelect = document.getElementById("engine-select");
  const telemetryCoords = document.getElementById("telemetry-coords");

  const ENGINES = {
    google: "https://www.google.com/search?q=",
    duckduckgo: "https://duckduckgo.com/?q=",
    github: "https://github.com/search?q=",
    youtube: "https://www.youtube.com/results?search_query="
  };

  // Theme persistence
  const savedTheme = localStorage.getItem("home-theme") || "dark";
  html.setAttribute("data-theme", savedTheme);

  themeToggle.addEventListener("click", () => {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("home-theme", next);
  });

  // Search engine persistence
  const savedEngine = localStorage.getItem("home-engine") || "google";
  if (ENGINES[savedEngine]) engineSelect.value = savedEngine;

  engineSelect.addEventListener("change", () => {
    localStorage.setItem("home-engine", engineSelect.value);
  });

  // Search submission
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (!query) return;
    const baseUrl = ENGINES[engineSelect.value] || ENGINES.google;
    window.location.href = baseUrl + encodeURIComponent(query);
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === "Escape" && document.activeElement === searchInput) {
      searchInput.value = "";
      searchInput.blur();
    }
  });

  // Live clock & greeting
  function updateClock() {
    const now = new Date();
    const hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const displayHours = String(hours).padStart(2, "0");
    clockEl.textContent = `${displayHours}:${minutes}`;

    let greeting = "Good evening";
    if (hours < 12) greeting = "Good morning";
    else if (hours < 18) greeting = "Good afternoon";

    const dateStr = now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
    if (!dateGreetingEl.dataset.typing) {
      dateGreetingEl.textContent = `${greeting} · ${dateStr}`;
    }
  }
  updateClock();
  setInterval(updateClock, 1000 * 15);

  // =========================================================
  // 1. Awwwards-inspired 3D Spatial Particle Depth Canvas
  // =========================================================
  const canvas = document.getElementById("spatial-canvas");
  const ctx = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);
  let mouseX = width / 2;
  let mouseY = height / 2;

  const STAR_COUNT = 75;
  const stars = Array.from({ length: STAR_COUNT }, () => ({
    x: (Math.random() - 0.5) * width * 1.4,
    y: (Math.random() - 0.5) * height * 1.4,
    z: Math.random() * 900 + 100,
    size: Math.random() * 1.6 + 0.5
  }));

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (telemetryCoords) {
      telemetryCoords.textContent = `X:${String(Math.round(mouseX)).padStart(3, "0")} Y:${String(Math.round(mouseY)).padStart(3, "0")}`;
    }
  });

  function renderSpatial() {
    ctx.clearRect(0, 0, width, height);
    const isDark = html.getAttribute("data-theme") === "dark";
    const ox = (mouseX - width / 2) * 0.04;
    const oy = (mouseY - height / 2) * 0.04;

    for (const s of stars) {
      s.z -= 0.45;
      if (s.z <= 1) {
        s.z = 1000;
        s.x = (Math.random() - 0.5) * width * 1.4;
        s.y = (Math.random() - 0.5) * height * 1.4;
      }
      const k = 420 / s.z;
      const px = s.x * k + width / 2 - ox * k;
      const py = s.y * k + height / 2 - oy * k;
      if (px < 0 || px > width || py < 0 || py > height) continue;

      const alpha = Math.min(1, (1000 - s.z) / 800) * (isDark ? 0.55 : 0.25);
      ctx.fillStyle = isDark ? `rgba(56, 189, 248, ${alpha})` : `rgba(2, 132, 199, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, s.size * k * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(renderSpatial);
  }
  renderSpatial();

  // =========================================================
  // 2. 3D Tilt & Specular Spotlight + Magnetic Buttons
  // =========================================================
  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = ((y - rect.height / 2) / rect.height) * -6;
      const ry = ((x - rect.width / 2) / rect.width) * 6;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)";
    });
  });

  document.querySelectorAll(".magnetic").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transform = "";
    });
  });

  // =========================================================
  // 3. CursorSwarm.js-Inspired Page-Building Cursor Swarm
  // =========================================================
  const swarmLayer = document.getElementById("swarm-layer");
  const swarmGuides = document.getElementById("swarm-guides");
  const hudStatus = document.getElementById("hud-status");
  const hudPercent = document.getElementById("hud-percent");
  const replayBtn = document.getElementById("replay-btn");

  const AGENTS = [
    { id: "layout", name: "LAYOUT 1", color: "#38bdf8", start: { x: 40, y: 40 } },
    { id: "editor", name: "EDITOR 2", color: "#a78bfa", start: { x: window.innerWidth - 120, y: 40 } },
    { id: "scan", name: "SCAN 3", color: "#34d399", start: { x: window.innerWidth - 120, y: window.innerHeight - 60 } }
  ];

  let swarmRunning = false;

  function createAgentEl(agent) {
    const el = document.createElement("div");
    el.className = "swarm-agent";
    el.innerHTML = `
      <svg class="swarm-cursor" viewBox="0 0 24 24" fill="${agent.color}" stroke="#0b0c10" stroke-width="1.5">
        <path d="M4 3l15 8-6.5 2.2L10.3 20 4 3z"/>
      </svg>
      <span class="swarm-label" style="background:${agent.color}">${agent.name}</span>
    `;
    el.style.transform = `translate(${agent.start.x}px, ${agent.start.y}px)`;
    swarmLayer.appendChild(el);
    return el;
  }

  function spawnSparks(x, y, color) {
    for (let i = 0; i < 6; i++) {
      const spark = document.createElement("div");
      spark.className = "swarm-spark";
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      spark.style.background = color;
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const dist = 16 + Math.random() * 18;
      spark.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      spark.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
      swarmLayer.appendChild(spark);
      setTimeout(() => spark.remove(), 580);
    }
  }

  function drawGuideBox(rect, color) {
    swarmGuides.innerHTML = `
      <rect x="${rect.left - 4}" y="${rect.top - 4}" width="${rect.width + 8}" height="${rect.height + 8}"
        fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="4 4" rx="12" opacity="0.85"/>
      <line x1="${rect.left}" y1="0" x2="${rect.left}" y2="${window.innerHeight}" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
      <line x1="0" y1="${rect.top}" x2="${window.innerWidth}" y2="${rect.top}" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
    `;
  }

  function moveAgent(el, x, y, duration = 420) {
    return new Promise((resolve) => {
      el.style.transition = `transform ${duration}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease`;
      el.style.transform = `translate(${x}px, ${y}px)`;
      setTimeout(resolve, duration);
    });
  }

  function typeText(el, text, speed = 18) {
    return new Promise((resolve) => {
      el.dataset.typing = "1";
      el.textContent = "";
      const caret = document.createElement("span");
      caret.className = "typing-caret";
      let i = 0;
      const timer = setInterval(() => {
        el.textContent = text.slice(0, i + 1);
        el.appendChild(caret);
        i++;
        if (i >= text.length) {
          clearInterval(timer);
          caret.remove();
          delete el.dataset.typing;
          resolve();
        }
      }, speed);
    });
  }

  async function runSwarm() {
    if (swarmRunning) return;
    swarmRunning = true;
    swarmGuides.innerHTML = "";
    swarmLayer.querySelectorAll(".swarm-agent").forEach((a) => a.remove());

    const targets = Array.from(document.querySelectorAll("[data-swarm]"));
    targets.forEach((t) => {
      if (t.dataset.swarm !== "type") t.classList.add("swarm-hidden");
    });

    const agentEls = {
      layout: createAgentEl(AGENTS[0]),
      editor: createAgentEl(AGENTS[1]),
      scan: createAgentEl(AGENTS[2])
    };

    hudStatus.textContent = "assembling layout…";
    hudPercent.textContent = "0%";

    const total = targets.length;
    let done = 0;

    for (const target of targets) {
      const role = target.dataset.swarm;
      const agentInfo = role === "type" ? AGENTS[1] : role === "scan" ? AGENTS[2] : AGENTS[0];
      const agentEl = agentEls[role === "type" ? "editor" : role === "scan" ? "scan" : "layout"];
      const rect = target.getBoundingClientRect();

      drawGuideBox(rect, agentInfo.color);
      await moveAgent(agentEl, rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 340);

      if (role === "type") {
        const original = target.textContent.trim();
        await typeText(target, original, 14);
      } else if (role === "scan") {
        target.classList.remove("swarm-hidden");
        target.classList.add("swarm-scanning");
        setTimeout(() => target.classList.remove("swarm-scanning"), 650);
      } else {
        target.classList.remove("swarm-hidden");
      }

      spawnSparks(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, agentInfo.color);
      done++;
      const pct = Math.round((done / total) * 100);
      hudPercent.textContent = `${pct}%`;
      hudStatus.textContent = pct < 100 ? `building ${target.dataset.swarmLabel || "node"}…` : "build complete";
    }

    swarmGuides.innerHTML = "";
    Object.values(agentEls).forEach((el) => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 400);
    });

    swarmRunning = false;
  }

  replayBtn.addEventListener("click", runSwarm);

  // Respect reduced motion
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReduced) {
    setTimeout(runSwarm, 220);
  } else {
    hudStatus.textContent = "ready";
    hudPercent.textContent = "100%";
  }
})();
