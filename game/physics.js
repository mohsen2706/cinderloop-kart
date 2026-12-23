import { PHYSICS, RACE_CONFIG } from "./config.js";
import { getGridPose, isOnShortcut, projectOntoTrack } from "./track.js";

export function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function createKart(racer, slotIndex, track) {
  const start = getGridPose(track, slotIndex);
  return {
    id: racer.id,
    name: racer.name,
    body: racer.body,
    trim: racer.trim,
    helmet: racer.helmet,
    isPlayer: racer.isPlayer,
    slotIndex,
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    angle: start.angle,
    visualAngle: start.angle,
    speed: 0,
    steerInput: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    boostTimer: 0,
    boostBonus: 0,
    spinTimer: 0,
    invulnTimer: 0,
    shieldActive: false,
    offroad: false,
    onShortcut: false,
    item: null,
    lap: 1,
    maxCheckpoint: 0,
    trackIndex: start.trackIndex,
    trackFrac: start.frac,
    lastFrac: start.frac,
    progress: start.frac - 1, // Slightly behind start line until crossing forward.
    rank: slotIndex + 1,
    finished: false,
    finishTime: null,
    aiSeed: 0.92 + slotIndex * 0.032,
  };
}

export function applyBoost(kart, duration, bonus) {
  if (duration > kart.boostTimer || bonus > kart.boostBonus) {
    kart.boostTimer = Math.max(kart.boostTimer, duration);
    kart.boostBonus = Math.max(kart.boostBonus, bonus);
  }
}

export function triggerSpinOut(kart) {
  if (kart.invulnTimer > 0 || kart.spinTimer > 0 || kart.finished) return false;
  if (kart.shieldActive) {
    kart.shieldActive = false;
    kart.invulnTimer = 0.65;
    return "blocked";
  }
  kart.spinTimer = PHYSICS.spinDuration;
  kart.invulnTimer = PHYSICS.spinDuration + PHYSICS.invulnDuration;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  kart.boostTimer = 0;
  kart.boostBonus = 0;
  kart.speed *= 0.28;
  return "hit";
}

export function stepKartPhysics(kart, input, track, dt, events = null) {
  const throttle = input.throttle || 0;
  const brake = input.brake || 0;
  const steer = input.steer || 0;
  const driftHeld = Boolean(input.drift);

  kart.steerInput = steer;

  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);

  if (kart.boostTimer > 0) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.boostTimer === 0) kart.boostBonus = 0;
  }

  // Handle spin-out animation and brief loss of control.
  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    kart.visualAngle += Math.PI * 5.2 * dt;
    kart.speed *= Math.max(0, 1 - 2.8 * dt);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    constrainToTrack(kart, track);
    updateTrackProgress(kart, track, events);
    return;
  }

  // Surface check.
  const proj = projectOntoTrack(track, kart.x, kart.y, kart.trackIndex);
  const shortcutNow = isOnShortcut(track, kart.x, kart.y);
  kart.onShortcut = shortcutNow;
  kart.offroad = !shortcutNow && proj.dist > track.roadHalfWidth + 6;

  // Drift engagement & release mini-turbo.
  const canDrift = kart.speed > 175 && Math.abs(steer) > 0.15;
  if (driftHeld && (kart.drifting || canDrift)) {
    if (!kart.drifting) {
      kart.drifting = true;
      kart.driftDir = steer > 0 ? 1 : -1;
    }
    const chargeRate = 1 + (steer * kart.driftDir > 0 ? 0.45 : -0.15);
    kart.driftCharge = Math.min(2.1, kart.driftCharge + Math.max(0.35, chargeRate) * dt);
    kart.driftTier =
      kart.driftCharge >= PHYSICS.driftTier2 ? 2 : kart.driftCharge >= PHYSICS.driftTier1 ? 1 : 0;
  } else if (kart.drifting) {
    if (kart.driftTier === 2) {
      applyBoost(kart, PHYSICS.miniTurbo2Duration, PHYSICS.miniTurboBonus + 28);
      events?.onBoost?.(kart, "mini2");
    } else if (kart.driftTier === 1) {
      applyBoost(kart, PHYSICS.miniTurbo1Duration, PHYSICS.miniTurboBonus);
      events?.onBoost?.(kart, "mini1");
    }
    kart.drifting = false;
    kart.driftDir = 0;
    kart.driftCharge = 0;
    kart.driftTier = 0;
  }

  // Speed cap considering surface & boost.
  let surfaceFactor = 1;
  if (kart.offroad && kart.boostTimer <= 0) {
    surfaceFactor = PHYSICS.offroadFactor;
  } else if (kart.onShortcut) {
    surfaceFactor = kart.boostTimer > 0 ? 1.04 : PHYSICS.shortcutFactor;
  }

  const maxSpeed = (PHYSICS.maxSpeed + kart.boostBonus) * surfaceFactor;

  if (kart.boostTimer > 0) {
    kart.speed += (PHYSICS.accel * 1.45) * dt;
  } else if (throttle > 0) {
    kart.speed += PHYSICS.accel * throttle * dt;
  } else if (brake > 0) {
    if (kart.speed > 15) {
      kart.speed -= PHYSICS.brakeDecel * brake * dt;
    } else {
      kart.speed -= PHYSICS.accel * 0.65 * brake * dt;
    }
  } else {
    if (kart.speed > 0) kart.speed = Math.max(0, kart.speed - PHYSICS.coastDrag * dt);
    else if (kart.speed < 0) kart.speed = Math.min(0, kart.speed + PHYSICS.coastDrag * dt);
  }

  if (kart.speed > maxSpeed) {
    // Smoothly bleed excess speed rather than hard-clamping.
    kart.speed += (maxSpeed - kart.speed) * Math.min(1, 5.5 * dt);
  }
  if (kart.speed < PHYSICS.reverseSpeed) kart.speed = PHYSICS.reverseSpeed;

  // Steering scales gently with speed so karts don't pivot in place.
  const speedRatio = Math.min(1, Math.abs(kart.speed) / 145);
  const reverseSign = kart.speed >= -2 ? 1 : -1;
  let yawRate = steer * PHYSICS.steerRate * speedRatio * reverseSign;
  if (kart.drifting) {
    const insideBias = kart.driftDir * 0.55 + steer * 0.85;
    yawRate = insideBias * (PHYSICS.steerRate + PHYSICS.driftSteerBonus) * speedRatio;
  }

  kart.angle = normalizeAngle(kart.angle + yawRate * dt);
  const slipVisual = kart.drifting ? kart.driftDir * PHYSICS.driftSlip : 0;
  kart.visualAngle = normalizeAngle(kart.angle + slipVisual);

  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);
  kart.vx = forwardX * kart.speed;
  kart.vy = forwardY * kart.speed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Boost pad triggers.
  for (const pad of track.boostPads) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < pad.radius + RACE_CONFIG.kartRadius * 0.65) {
      if (kart.boostTimer < PHYSICS.boostPadDuration * 0.75) {
        applyBoost(kart, PHYSICS.boostPadDuration, PHYSICS.boostPadBonus);
        events?.onBoost?.(kart, "pad");
      }
    }
  }

  constrainToTrack(kart, track);
  updateTrackProgress(kart, track, events);
}

export function constrainToTrack(kart, track) {
  // Don't wall-clamp while legally cutting through the inner canyon shortcut.
  if (isOnShortcut(track, kart.x, kart.y)) return;

  const proj = projectOntoTrack(track, kart.x, kart.y, kart.trackIndex);
  const maxOffset = track.wallHalfWidth - RACE_CONFIG.kartRadius;
  if (Math.abs(proj.signedOffset) > maxOffset) {
    const sign = proj.signedOffset >= 0 ? 1 : -1;
    kart.x = proj.point.x + proj.point.nx * sign * maxOffset;
    kart.y = proj.point.y + proj.point.ny * maxOffset * sign;
    kart.speed *= PHYSICS.wallRestitution + 0.3;
  }
}

export function updateTrackProgress(kart, track, events = null) {
  const proj = projectOntoTrack(track, kart.x, kart.y, kart.trackIndex);
  const prevFrac = kart.trackFrac;
  const nextFrac = proj.frac;

  kart.lastFrac = prevFrac;
  kart.trackIndex = proj.index;
  kart.trackFrac = nextFrac;

  // Advance sequential sector checkpoints (prevent reverse lap cheating).
  const sector = Math.floor(nextFrac * 4); // 0, 1, 2, 3
  if (sector === kart.maxCheckpoint + 1) {
    kart.maxCheckpoint = sector;
  }

  // Detect forward finish line crossing (from ~0.85+ to ~0.15-).
  if (prevFrac > 0.8 && nextFrac < 0.2) {
    if (kart.maxCheckpoint >= 2) {
      kart.maxCheckpoint = 0;
      if (kart.progress >= 0) {
        kart.lap += 1;
        events?.onLap?.(kart);
        if (kart.lap > RACE_CONFIG.totalLaps && !kart.finished) {
          kart.lap = RACE_CONFIG.totalLaps;
          kart.finished = true;
          events?.onFinish?.(kart);
        }
      }
    }
  }

  // Compute monotonic race progress for live standings.
  let effectiveLap = kart.lap - 1;
  if (nextFrac > 0.8 && kart.maxCheckpoint === 0) {
    effectiveLap -= 1;
  }
  kart.progress = kart.finished ? RACE_CONFIG.totalLaps + 1 + (1 / (kart.finishTime || 1)) : effectiveLap + nextFrac;
}

export function resolveKartCollisions(karts) {
  const minDist = RACE_CONFIG.kartRadius * 2;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.52;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        const avg = (a.speed + b.speed) * 0.5;
        a.speed = a.speed * 0.85 + avg * 0.15;
        b.speed = b.speed * 0.85 + avg * 0.15;
      }
    }
  }
}

export function updateStandings(karts) {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, idx) => {
    k.rank = idx + 1;
  });
  return sorted;
}
