import { PHYSICS, RACE_CONFIG } from "./config.js";
import { applyBoost, triggerSpinOut } from "./physics.js";

// Position-weighted comeback item probabilities.
const ITEM_WEIGHTS = {
  1: { turbo: 0.2, shell: 0.2, trap: 0.35, shield: 0.25 },
  2: { turbo: 0.35, shell: 0.3, trap: 0.15, shield: 0.2 },
  3: { turbo: 0.45, shell: 0.35, trap: 0.05, shield: 0.15 },
  4: { turbo: 0.55, shell: 0.35, trap: 0.0, shield: 0.1 },
};

export function rollItemForRank(rank, rng = Math.random) {
  const clamped = Math.max(1, Math.min(4, rank));
  const weights = ITEM_WEIGHTS[clamped];
  const r = rng();
  let acc = 0;
  for (const [item, w] of Object.entries(weights)) {
    acc += w;
    if (r <= acc) return item;
  }
  return "turbo";
}

export function useKartItem(kart, state, events = null) {
  if (!kart.item || kart.spinTimer > 0) return false;
  const used = kart.item;
  kart.item = null;

  if (used === "turbo") {
    applyBoost(kart, PHYSICS.turboItemDuration, PHYSICS.turboItemBonus);
    events?.onItemUse?.(kart, used);
    events?.onBoost?.(kart, "item");
    return true;
  }

  if (used === "shield") {
    kart.shieldActive = true;
    events?.onItemUse?.(kart, used);
    return true;
  }

  if (used === "trap") {
    state.hazards.push({
      id: state.nextEntityId++,
      ownerId: kart.id,
      x: kart.x - Math.cos(kart.angle) * (RACE_CONFIG.kartRadius * 2.1),
      y: kart.y - Math.sin(kart.angle) * (RACE_CONFIG.kartRadius * 2.1),
      radius: 14,
      ttl: 18,
    });
    events?.onItemUse?.(kart, used);
    return true;
  }

  if (used === "shell") {
    const speed = Math.max(540, kart.speed + 260);
    state.projectiles.push({
      id: state.nextEntityId++,
      ownerId: kart.id,
      x: kart.x + Math.cos(kart.angle) * (RACE_CONFIG.kartRadius + 16),
      y: kart.y + Math.sin(kart.angle) * (RACE_CONFIG.kartRadius + 16),
      angle: kart.angle,
      speed,
      radius: 11,
      ttl: 4.5,
    });
    events?.onItemUse?.(kart, used);
    return true;
  }

  return false;
}

export function stepItems(state, dt, events = null, rng = Math.random) {
  const { track, karts } = state;

  // Respawn crates and handle pickups.
  for (const box of track.itemBoxes) {
    if (!box.active) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) box.active = true;
      continue;
    }

    for (const kart of karts) {
      if (kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < RACE_CONFIG.kartRadius + 18) {
        box.active = false;
        box.respawnTimer = 4.2;
        if (!kart.item) {
          kart.item = rollItemForRank(kart.rank, rng);
          events?.onItemPickup?.(kart, kart.item);
        }
        break;
      }
    }
  }

  // Update homing cinder shells.
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.ttl -= dt;

    // Gentle homing toward nearest rival ahead.
    let target = null;
    let bestDist = 420;
    for (const k of karts) {
      if (k.id === p.ownerId || k.finished) continue;
      const d = Math.hypot(k.x - p.x, k.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        target = k;
      }
    }
    if (target) {
      const desired = Math.atan2(target.y - p.y, target.x - p.x);
      let diff = desired - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }

    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;

    let remove = p.ttl <= 0;
    if (!remove) {
      for (const k of karts) {
        if (k.id === p.ownerId && p.ttl > 4.1) continue;
        if (Math.hypot(k.x - p.x, k.y - p.y) < RACE_CONFIG.kartRadius + p.radius) {
          const outcome = triggerSpinOut(k);
          if (outcome) events?.onHit?.(k, outcome, "shell");
          remove = true;
          break;
        }
      }
    }

    if (remove) state.projectiles.splice(i, 1);
  }

  // Update pebble traps.
  for (let i = state.hazards.length - 1; i >= 0; i--) {
    const h = state.hazards[i];
    h.ttl -= dt;
    let remove = h.ttl <= 0;
    if (!remove) {
      for (const k of karts) {
        if (k.id === h.ownerId && h.ttl > 17.2) continue;
        if (Math.hypot(k.x - h.x, k.y - h.y) < RACE_CONFIG.kartRadius + h.radius) {
          const outcome = triggerSpinOut(k);
          if (outcome) events?.onHit?.(k, outcome, "trap");
          remove = true;
          break;
        }
      }
    }
    if (remove) state.hazards.splice(i, 1);
  }
}
