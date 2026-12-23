import { computeAiInput } from "./ai.js";
import { createAudioEngine } from "./audio.js";
import { ITEM_TYPES, RACE_CONFIG, RACERS } from "./config.js";
import { stepItems, useKartItem } from "./items.js";
import {
  applyBoost,
  createKart,
  resolveKartCollisions,
  stepKartPhysics,
  updateStandings,
} from "./physics.js";
import { renderFrame } from "./renderer.js";
import { createTrack } from "./track.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const ui = {
  hud: document.getElementById("hud"),
  hint: document.getElementById("hud-hint"),
  pos: document.getElementById("hud-pos"),
  lap: document.getElementById("hud-lap"),
  time: document.getElementById("hud-time"),
  speed: document.getElementById("hud-speed"),
  driftFill: document.getElementById("hud-drift-fill"),
  itemIcon: document.getElementById("hud-item-icon"),
  itemName: document.getElementById("hud-item-name"),
  banner: document.getElementById("hud-banner"),
  muteBtn: document.getElementById("btn-mute"),
  titleOverlay: document.getElementById("title-overlay"),
  finishOverlay: document.getElementById("finish-overlay"),
  finishTitle: document.getElementById("finish-title"),
  finishTime: document.getElementById("finish-time"),
  finishStandings: document.getElementById("finish-standings"),
  startBtn: document.getElementById("btn-start"),
  restartBtn: document.getElementById("btn-restart"),
};

const audio = createAudioEngine();
const keys = new Set();
let state = null;
let rafId = null;
let lastFrameMs = 0;

function formatOrdinal(n) {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
}

function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

function createInitialState() {
  const track = createTrack();
  const karts = RACERS.map((racer, idx) => createKart(racer, idx, track));
  const player = karts[0];
  return {
    mode: "title", // title | countdown | racing | finished
    track,
    karts,
    player,
    projectiles: [],
    hazards: [],
    particles: [],
    skids: [],
    nextEntityId: 1,
    elapsed: 0,
    raceTime: 0,
    countdown: RACE_CONFIG.countdownSeconds,
    lastCountdownTick: 4,
    bannerTimer: 0,
    camera: { x: player.x + 80, y: player.y - 10, zoom: 0.92 },
  };
}

function spawnBurst(x, y, color, count = 10, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const sp = speed * (0.45 + Math.random() * 0.7);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 3 + Math.random() * 3.5,
      color,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.55,
    });
  }
}

const events = {
  onBoost: (kart, tier) => {
    if (kart.isPlayer) audio.boost(tier);
    spawnBurst(kart.x, kart.y, tier === "mini2" ? "#ff9f1c" : "#38d6ff", 12, 160);
  },
  onItemPickup: (kart) => {
    if (kart.isPlayer) audio.pickup();
    spawnBurst(kart.x, kart.y, "#ffe066", 10, 120);
  },
  onItemUse: (kart) => {
    if (kart.isPlayer) audio.itemUse();
  },
  onHit: (kart, outcome) => {
    if (kart.isPlayer) audio.hit(outcome === "blocked");
    spawnBurst(kart.x, kart.y, outcome === "blocked" ? "#4de3ff" : "#ff4d4d", 14, 175);
  },
  onLap: (kart) => {
    if (kart.isPlayer && kart.lap <= RACE_CONFIG.totalLaps) {
      audio.lap();
      showBanner(`LAP ${kart.lap}/${RACE_CONFIG.totalLaps}`);
    }
  },
  onFinish: (kart) => {
    kart.finishTime = state.raceTime;
    if (kart.isPlayer) {
      audio.finish();
      state.mode = "finished";
      renderFinishOverlay();
    }
  },
};

function showBanner(text, duration = 1.4) {
  ui.banner.textContent = text;
  ui.banner.classList.remove("hidden");
  state.bannerTimer = duration;
}

function renderFinishOverlay() {
  const sorted = updateStandings(state.karts);
  ui.finishTitle.textContent = `${formatOrdinal(state.player.rank).toUpperCase()} PLACE!`;
  ui.finishTime.textContent = `Final Time: ${formatTime(state.player.finishTime ?? state.raceTime)}`;
  ui.finishStandings.textContent = "";
  for (const k of sorted) {
    const li = document.createElement("li");
    if (k.isPlayer) li.classList.add("player-row");
    const left = document.createElement("span");
    left.textContent = `${formatOrdinal(k.rank)} — ${k.isPlayer ? "Sol (You)" : k.name}`;
    const right = document.createElement("span");
    right.textContent = k.finished ? formatTime(k.finishTime) : `Lap ${k.lap}/3`;
    li.appendChild(left);
    li.appendChild(right);
    ui.finishStandings.appendChild(li);
  }
  ui.finishOverlay.classList.remove("hidden");
}

function syncHud() {
  const p = state.player;
  ui.pos.textContent = formatOrdinal(p.rank);
  ui.lap.textContent = String(Math.min(RACE_CONFIG.totalLaps, p.lap));
  ui.time.textContent = formatTime(state.raceTime);
  ui.speed.textContent = String(Math.round(Math.abs(p.speed) * 0.42));
  ui.driftFill.style.width = `${Math.min(100, (p.driftCharge / 1.55) * 100)}%`;

  if (p.item && ITEM_TYPES[p.item]) {
    ui.itemIcon.textContent = ITEM_TYPES[p.item].icon;
    ui.itemName.textContent = ITEM_TYPES[p.item].name;
  } else {
    ui.itemIcon.textContent = "—";
    ui.itemName.textContent = "Empty";
  }

  const showGameplayHud = state.mode !== "title";
  ui.hud.classList.toggle("hidden", !showGameplayHud);
  ui.hint.classList.toggle("hidden", !showGameplayHud);
}

function readPlayerInput() {
  const throttle = keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0;
  const brake = keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0;
  let steer = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) steer -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) steer += 1;
  const drift = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Space");
  return { throttle, brake, steer, drift };
}

function stepSimulation(dt) {
  state.elapsed += dt;

  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) ui.banner.classList.add("hidden");
  }

  if (state.mode === "countdown") {
    state.countdown -= dt;
    const tick = Math.ceil(state.countdown);
    if (tick !== state.lastCountdownTick && tick >= 1) {
      state.lastCountdownTick = tick;
      audio.countdown(false);
      showBanner(String(tick), 0.95);
    }
    if (state.countdown <= 0) {
      state.mode = "racing";
      audio.countdown(true);
      showBanner("GO!", 0.9);
    }
    return;
  }

  if (state.mode === "racing" || state.mode === "finished") {
    if (state.mode === "racing") state.raceTime += dt;

    for (const kart of state.karts) {
      const input =
        kart.isPlayer && state.mode === "racing"
          ? readPlayerInput()
          : computeAiInput(kart, state.track, state.player, state.hazards);
      stepKartPhysics(kart, input, state.track, dt, events);
      if (!kart.isPlayer && input.useItem) useKartItem(kart, state, events);

      if (kart.drifting && kart.speed > 140) {
        const rearX = kart.x - Math.cos(kart.visualAngle) * 14;
        const rearY = kart.y - Math.sin(kart.visualAngle) * 14;
        state.skids.push({ x: rearX - Math.sin(kart.visualAngle) * 11, y: rearY + Math.cos(kart.visualAngle) * 11, alpha: 0.7 });
        state.skids.push({ x: rearX + Math.sin(kart.visualAngle) * 11, y: rearY - Math.cos(kart.visualAngle) * 11, alpha: 0.7 });
      }
      if (kart.offroad && Math.abs(kart.speed) > 80 && Math.random() < 0.45) {
        state.particles.push({
          x: kart.x - Math.cos(kart.angle) * 16,
          y: kart.y - Math.sin(kart.angle) * 16,
          vx: (Math.random() - 0.5) * 45,
          vy: (Math.random() - 0.5) * 45,
          size: 4 + Math.random() * 4,
          color: "#e6b87a",
          life: 0.3,
          maxLife: 0.3,
        });
      }
    }

    resolveKartCollisions(state.karts);
    stepItems(state, dt, events);
    updateStandings(state.karts);
  }

  // Update skid marks and particles.
  for (let i = state.skids.length - 1; i >= 0; i--) {
    state.skids[i].alpha -= dt * 0.14;
    if (state.skids[i].alpha <= 0) state.skids.splice(i, 1);
  }
  if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  // Smooth camera lead toward player heading.
  const p = state.player;
  const leadX = p.x + Math.cos(p.angle) * Math.min(95, p.speed * 0.25);
  const leadY = p.y + Math.sin(p.angle) * Math.min(95, p.speed * 0.25);
  state.camera.x += (leadX - state.camera.x) * Math.min(1, 6.5 * dt);
  state.camera.y += (leadY - state.camera.y) * Math.min(1, 6.5 * dt);
  const targetZoom = p.boostTimer > 0 ? 0.86 : 0.94;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, 4 * dt);
}

function startRace() {
  audio.unlock();
  state = createInitialState();
  state.mode = "countdown";
  ui.titleOverlay.classList.add("hidden");
  ui.finishOverlay.classList.add("hidden");
  syncHud();
}

// Deterministic pose hooks for screenshot capture (grid, race, item, finish).
function setPose(pose) {
  state = createInitialState();
  ui.titleOverlay.classList.add("hidden");
  ui.finishOverlay.classList.add("hidden");
  ui.banner.classList.add("hidden");

  const t = state.track;
  const place = (kart, frac, lane, opts = {}) => {
    const p = t.sampleAtFraction(frac);
    kart.x = p.x + p.nx * lane;
    kart.y = p.y + p.ny * lane;
    kart.angle = p.angle;
    kart.visualAngle = p.angle + (opts.slip || 0);
    kart.trackIndex = p.index;
    kart.trackFrac = p.t;
    kart.speed = opts.speed ?? 0;
    kart.lap = opts.lap ?? 1;
    kart.progress = (kart.lap - 1) + p.t;
    kart.drifting = Boolean(opts.drifting);
    kart.driftTier = opts.driftTier ?? 0;
    kart.driftCharge = opts.driftCharge ?? 0;
    kart.item = opts.item ?? null;
    kart.shieldActive = Boolean(opts.shieldActive);
    kart.maxCheckpoint = opts.checkpoint ?? 0;
    if (opts.boost) applyBoost(kart, 0.8, 175);
  };

  if (pose === "grid") {
    state.mode = "racing";
    state.raceTime = 0;
    state.camera.x = state.player.x + 150;
    state.camera.y = state.player.y;
    state.camera.zoom = 0.9;
    showBanner("3... 2... 1... GO!", 99);
  } else if (pose === "race") {
    state.mode = "racing";
    state.raceTime = 38.4;
    place(state.karts[0], 0.28, -18, { speed: 365, lap: 2, checkpoint: 1, drifting: true, driftTier: 2, driftCharge: 1.7, slip: 0.34, item: "shell" });
    place(state.karts[1], 0.305, 32, { speed: 350, lap: 2, checkpoint: 1 });
    place(state.karts[2], 0.265, 42, { speed: 342, lap: 2, checkpoint: 1, boost: true });
    place(state.karts[3], 0.252, -46, { speed: 335, lap: 2, checkpoint: 1 });
    state.camera.x = state.player.x + 80;
    state.camera.y = state.player.y;
    state.camera.zoom = 0.88;
  } else if (pose === "item") {
    state.mode = "racing";
    state.raceTime = 52.1;
    place(state.karts[0], 0.455, 0, { speed: 375, lap: 2, checkpoint: 2, item: "turbo", shieldActive: true, boost: true });
    place(state.karts[1], 0.48, -42, { speed: 338, lap: 2, checkpoint: 2 });
    place(state.karts[2], 0.44, 48, { speed: 325, lap: 2, checkpoint: 2 });
    place(state.karts[3], 0.425, -24, { speed: 320, lap: 2, checkpoint: 2 });
    state.hazards.push({ id: 99, ownerId: "vex", x: state.karts[1].x - 45, y: state.karts[1].y, radius: 14, ttl: 12 });
    state.projectiles.push({ id: 100, ownerId: "sol", x: state.player.x + 115, y: state.player.y - 10, angle: state.player.angle, speed: 520, radius: 11, ttl: 3 });
    state.camera.x = state.player.x + 65;
    state.camera.y = state.player.y;
    state.camera.zoom = 0.9;
  } else if (pose === "finish") {
    state.mode = "finished";
    state.raceTime = 84.7;
    place(state.karts[0], 0.012, -16, { speed: 380, lap: 3, checkpoint: 3, boost: true });
    place(state.karts[1], 0.985, 34, { speed: 345, lap: 3, checkpoint: 3 });
    place(state.karts[2], 0.96, -38, { speed: 330, lap: 3, checkpoint: 3 });
    place(state.karts[3], 0.94, 24, { speed: 315, lap: 3, checkpoint: 3 });
    state.karts[0].finished = true;
    state.karts[0].finishTime = 84.7;
    state.karts[1].finished = false;
    state.camera.x = state.player.x;
    state.camera.y = state.player.y;
    state.camera.zoom = 0.92;
    renderFinishOverlay();
  }

  updateStandings(state.karts);
  syncHud();
  renderFrame(ctx, state, canvas.width, canvas.height);
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = 1280;
  const h = 720;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function loop(nowMs) {
  const dt = Math.min(RACE_CONFIG.maxDt, Math.max(0.001, (nowMs - lastFrameMs) / 1000 || RACE_CONFIG.fixedDt));
  lastFrameMs = nowMs;
  if (state.mode !== "title") {
    stepSimulation(dt);
  }
  syncHud();
  renderFrame(ctx, state, 1280, 720);
  rafId = requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === "KeyM") {
    const muted = audio.toggleMute();
    ui.muteBtn.textContent = muted ? "SFX: OFF" : "SFX: ON";
  } else if (e.code === "KeyR" && state.mode !== "title") {
    startRace();
  } else if ((e.code === "KeyE" || e.code === "Enter") && state.mode === "racing") {
    useKartItem(state.player, state, events);
  }
});

window.addEventListener("keyup", (e) => keys.delete(e.code));
ui.startBtn.addEventListener("click", startRace);
ui.restartBtn.addEventListener("click", startRace);
ui.muteBtn.addEventListener("click", () => {
  const muted = audio.toggleMute();
  ui.muteBtn.textContent = muted ? "SFX: OFF" : "SFX: ON";
});

state = createInitialState();
resizeCanvas();

const params = new URLSearchParams(window.location.search);
const requestedPose = params.get("pose");
if (requestedPose && ["grid", "race", "item", "finish"].includes(requestedPose)) {
  setPose(requestedPose);
} else {
  syncHud();
  renderFrame(ctx, state, 1280, 720);
}

// Expose read-only state and screenshot pose hooks for local Playwright automation.
window.__KART_API__ = {
  setPose,
  startRace,
  getState: () => ({
    mode: state.mode,
    raceTime: Number(state.raceTime.toFixed(2)),
    player: {
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      speed: Math.round(state.player.speed),
      lap: state.player.lap,
      rank: state.player.rank,
      item: state.player.item,
      drifting: state.player.drifting,
      driftTier: state.player.driftTier,
      finished: state.player.finished,
    },
    trackName: state.track.name,
  }),
};

lastFrameMs = performance.now();
if (!rafId) rafId = requestAnimationFrame(loop);
