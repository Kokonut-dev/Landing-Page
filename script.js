(function () {
  const html = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeLabel = document.getElementById("theme-label");
  const clockEl = document.getElementById("clock");
  const dateGreetingEl = document.getElementById("date-greeting");
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const enginePills = document.querySelectorAll(".engine-pill");
  const telemetryCoords = document.getElementById("telemetry-coords");

  const ENGINES = {
    google: "https://www.google.com/search?q=",
    duckduckgo: "https://duckduckgo.com/?q=",
    github: "https://github.com/search?q=",
    youtube: "https://www.youtube.com/results?search_query="
  };

  let currentEngine = localStorage.getItem("home-engine") || "google";
  enginePills.forEach((p) => {
    p.classList.toggle("active", p.dataset.engine === currentEngine);
    p.addEventListener("click", () => {
      currentEngine = p.dataset.engine;
      localStorage.setItem("home-engine", currentEngine);
      enginePills.forEach((b) => b.classList.toggle("active", b === p));
      searchInput.focus();
    });
  });

  // Theme & Accent persistence
  const savedTheme = localStorage.getItem("home-theme") || "dark";
  html.setAttribute("data-theme", savedTheme);
  themeLabel.textContent = savedTheme === "dark" ? "Dark" : "Light";

  themeToggle.addEventListener("click", () => {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    themeLabel.textContent = next === "dark" ? "Dark" : "Light";
    localStorage.setItem("home-theme", next);
  });

  const savedAccent = localStorage.getItem("home-accent") || "cyan";
  html.setAttribute("data-accent", savedAccent);
  document.querySelectorAll(".swatch").forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.accentPick === savedAccent);
    sw.addEventListener("click", () => {
      const accent = sw.dataset.accentPick;
      html.setAttribute("data-accent", accent);
      localStorage.setItem("home-accent", accent);
      document.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s === sw));
    });
  });

  // Search submission
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (!query) return;
    window.location.href = (ENGINES[currentEngine] || ENGINES.google) + encodeURIComponent(query);
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === "Escape" && document.activeElement === searchInput) {
      searchInput.value = "";
      searchInput.blur();
    } else if ((e.key === "r" || e.key === "R") && document.activeElement !== searchInput) {
      runSwarm();
    }
  });

  // Live clock & greeting
  function updateClock() {
    const now = new Date();
    const hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = `${String(hours).padStart(2, "0")}:${minutes}`;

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
  // 1. 3D Spatial Particle & Constellation Canvas
  // =========================================================
  const canvas = document.getElementById("spatial-canvas");
  const ctx = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);
  let mouseX = width / 2;
  let mouseY = height / 2;

  const stars = Array.from({ length: 85 }, () => ({
    x: (Math.random() - 0.5) * width * 1.4,
    y: (Math.random() - 0.5) * height * 1.4,
    z: Math.random() * 900 + 100,
    size: Math.random() * 1.6 + 0.6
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
    const projected = [];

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

      projected.push({ px, py, z: s.z });
      const alpha = Math.min(1, (1000 - s.z) / 800) * (isDark ? 0.55 : 0.28);
      ctx.fillStyle = isDark ? `rgba(148, 163, 184, ${alpha})` : `rgba(71, 85, 105, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, s.size * k * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle constellation lines near cursor
    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      const dm = Math.hypot(a.px - mouseX, a.py - mouseY);
      if (dm > 150) continue;
      ctx.strokeStyle = isDark
        ? `rgba(56, 189, 248, ${(1 - dm / 150) * 0.28})`
        : `rgba(2, 132, 199, ${(1 - dm / 150) * 0.22})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(mouseX, mouseY);
      ctx.stroke();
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
      const rx = ((y - rect.height / 2) / rect.height) * -5.5;
      const ry = ((x - rect.width / 2) / rect.width) * 5.5;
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
  // 3. Playful, Accurate Cursor Swarm with Agent Collisions
  // =========================================================
  const swarmLayer = document.getElementById("swarm-layer");
  const swarmGuides = document.getElementById("swarm-guides");
  const hudStatus = document.getElementById("hud-status");
  const hudPercent = document.getElementById("hud-percent");
  const hudFill = document.getElementById("hud-fill");
  const replayBtn = document.getElementById("replay-btn");

  let swarmSpeed = 1;
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      swarmSpeed = parseFloat(btn.dataset.speed);
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  const YELLS = [
    "HEY! WATCH IT!",
    "MY PIXEL!!",
    "EXCUSE YOU!",
    "MOVE!!",
    "OOPS—",
    "PERSONAL SPACE!"
  ];

  const AGENTS = [
    { id: "layout", name: "LAYOUT 1", color: "#38bdf8", x: 30, y: 30 },
    { id: "editor", name: "EDITOR 2", color: "#a78bfa", x: window.innerWidth - 100, y: 30 },
    { id: "scan", name: "SCAN 3", color: "#34d399", x: window.innerWidth - 100, y: window.innerHeight - 60 }
  ];

  let swarmRunning = false;

  function createAgentEl(agent) {
    const el = document.createElement("div");
    el.className = "swarm-agent";
    el.innerHTML = `
      <svg class="swarm-cursor" viewBox="0 0 24 24" fill="${agent.color}" stroke="#090a0f" stroke-width="1.5">
        <path d="M2 2l16 7.5-6.8 2.3L8.8 19 2 2z"/>
      </svg>
      <span class="swarm-label" style="background:${agent.color}">${agent.name}</span>
    `;
    el.style.transform = `translate(${agent.x}px, ${agent.y}px)`;
    swarmLayer.appendChild(el);
    return el;
  }

  function sayBubble(agentEl, text, duration = 900) {
    const old = agentEl.querySelector(".swarm-bubble");
    if (old) old.remove();
    const b = document.createElement("div");
    b.className = "swarm-bubble";
    b.textContent = text;
    agentEl.appendChild(b);
    setTimeout(() => b.remove(), duration);
  }

  function spawnSparks(x, y, color) {
    for (let i = 0; i < 7; i++) {
      const spark = document.createElement("div");
      spark.className = "swarm-spark";
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      spark.style.background = color;
      const angle = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
      const dist = 16 + Math.random() * 20;
      spark.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      spark.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
      swarmLayer.appendChild(spark);
      setTimeout(() => spark.remove(), 580);
    }
  }

  function drawGuideBox(rect, color) {
    swarmGuides.innerHTML = `
      <rect x="${rect.left - 3}" y="${rect.top - 3}" width="${rect.width + 6}" height="${rect.height + 6}"
        fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="4 4" rx="14" opacity="0.9"/>
      <line x1="${rect.left}" y1="0" x2="${rect.left}" y2="${window.innerHeight}" stroke="${color}" stroke-width="0.5" opacity="0.22"/>
      <line x1="0" y1="${rect.top}" x2="${window.innerWidth}" y2="${rect.top}" stroke="${color}" stroke-width="0.5" opacity="0.22"/>
    `;
  }

  function moveAgent(agent, el, tx, ty, baseMs = 340) {
    const ms = Math.round(baseMs / swarmSpeed);
    agent.x = tx;
    agent.y = ty;
    return new Promise((resolve) => {
      el.style.transition = `transform ${ms}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease`;
      el.style.transform = `translate(${tx}px, ${ty}px)`;
      setTimeout(resolve, ms);
    });
  }

  function checkBump(activeAgent, activeEl, allAgents, allEls) {
    for (const other of allAgents) {
      if (other.id === activeAgent.id) continue;
      const dist = Math.hypot(activeAgent.x - other.x, activeAgent.y - other.y);
      if (dist < 110) {
        const otherEl = allEls[other.id];
        spawnSparks((activeAgent.x + other.x) / 2, (activeAgent.y + other.y) / 2, "#fb7185");
        sayBubble(activeEl, YELLS[Math.floor(Math.random() * YELLS.length)], 850);
        sayBubble(otherEl, YELLS[Math.floor(Math.random() * YELLS.length)], 850);
        // Nudge the other agent away playfully
        moveAgent(other, otherEl, other.x + (Math.random() > 0.5 ? 45 : -45), other.y - 30, 220);
        break;
      }
    }
  }

  function typeText(el, text, baseSpeed = 14) {
    const speed = Math.max(6, Math.round(baseSpeed / swarmSpeed));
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

    hudStatus.textContent = "assembling…";
    hudPercent.textContent = "0%";
    hudFill.style.width = "0%";

    const total = targets.length;
    let done = 0;

    for (const target of targets) {
      const role = target.dataset.swarm;
      const agent = role === "type" ? AGENTS[1] : role === "scan" ? AGENTS[2] : AGENTS[0];
      const agentEl = agentEls[agent.id];

      // Accurate target coordinates
      const rect = target.getBoundingClientRect();
      const tx = rect.left + (role === "type" ? 6 : rect.width * 0.5);
      const ty = rect.top + (role === "type" ? rect.height * 0.5 : 14);

      drawGuideBox(rect, agent.color);
      await moveAgent(agent, agentEl, tx, ty, 320);
      checkBump(agent, agentEl, AGENTS, agentEls);

      if (role === "type") {
        const original = target.textContent.trim();
        await typeText(target, original, 13);
      } else if (role === "scan") {
        target.classList.remove("swarm-hidden");
        target.classList.add("swarm-scanning");
        setTimeout(() => target.classList.remove("swarm-scanning"), 600);
      } else {
        target.classList.remove("swarm-hidden");
      }

      spawnSparks(tx, ty, agent.color);
      done++;
      const pct = Math.round((done / total) * 100);
      hudPercent.textContent = `${pct}%`;
      hudFill.style.width = `${pct}%`;
      hudStatus.textContent = pct < 100 ? `building ${target.dataset.swarmLabel || "node"}…` : "build complete";
    }

    // Playful sign-off
    sayBubble(agentEls.layout, "CLEAN ✨", 900);
    sayBubble(agentEls.editor, "NAILED IT", 900);
    sayBubble(agentEls.scan, "GG!", 900);

    swarmGuides.innerHTML = "";
    setTimeout(() => {
      Object.values(agentEls).forEach((el) => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 400);
      });
      swarmRunning = false;
    }, 850);
  }

  replayBtn.addEventListener("click", runSwarm);

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReduced) {
    setTimeout(runSwarm, 220);
  } else {
    hudStatus.textContent = "ready";
    hudPercent.textContent = "100%";
    hudFill.style.width = "100%";
  }
})();
