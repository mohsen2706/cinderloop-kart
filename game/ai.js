import { normalizeAngle } from "./physics.js";

export function computeAiInput(kart, track, playerKart, hazards = []) {
  const n = track.points.length;
  const lookAhead = 8;
  const targetPt = track.points[(kart.trackIndex + lookAhead) % n];

  // Subtle racing line offset so AI karts fan out nicely across the grid & pack.
  const lineBias = ((kart.slotIndex % 3) - 1) * 28;
  let tx = targetPt.x + targetPt.nx * lineBias;
  let ty = targetPt.y + targetPt.ny * lineBias;

  // Mild hazard dodge.
  for (const h of hazards) {
    const d = Math.hypot(h.x - kart.x, h.y - kart.y);
    if (d < 130) {
      const awayX = kart.x - h.x;
      const awayY = kart.y - h.y;
      tx += awayX * 0.7;
      ty += awayY * 0.7;
    }
  }

  const desiredAngle = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = normalizeAngle(desiredAngle - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  const drifting = Math.abs(diff) > 0.36 && kart.speed > 230;

  // Gentle rubber-banding keeps races close and exciting without unfair teleporting.
  let throttle = kart.aiSeed;
  if (playerKart && !playerKart.finished && !kart.finished) {
    const gap = kart.progress - playerKart.progress;
    if (gap > 0.14) throttle = Math.max(0.76, throttle - 0.12);
    else if (gap < -0.14) throttle = Math.min(1.0, throttle + 0.08);
  }

  const useItem =
    Boolean(kart.item) &&
    ((kart.item === "turbo" && Math.abs(diff) < 0.25) ||
      kart.item === "shield" ||
      kart.item === "trap" ||
      (kart.item === "shell" && Math.abs(diff) < 0.35));

  return {
    throttle: kart.finished ? 0.4 : throttle,
    brake: 0,
    steer,
    drift: drifting,
    useItem,
  };
}
