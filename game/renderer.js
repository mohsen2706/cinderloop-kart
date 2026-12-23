import { ITEM_TYPES, RACE_CONFIG } from "./config.js";

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function strokeTrackPath(ctx, points) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawProps(ctx, props, time) {
  for (const prop of props) {
    if (prop.kind === "mesa") {
      ctx.fillStyle = "rgba(38, 16, 8, 0.34)";
      ctx.beginPath();
      ctx.arc(prop.x + 16, prop.y + 18, prop.r * 1.04, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#9d4628";
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, prop.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#c26338";
      ctx.beginPath();
      ctx.arc(prop.x - 8, prop.y - 8, prop.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#dc8b52";
      ctx.beginPath();
      ctx.arc(prop.x - 14, prop.y - 14, prop.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === "rock") {
      ctx.fillStyle = "rgba(38, 16, 8, 0.3)";
      ctx.beginPath();
      ctx.arc(prop.x + 8, prop.y + 10, prop.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#8a4630";
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, prop.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#bd6c46";
      ctx.beginPath();
      ctx.arc(prop.x - prop.r * 0.22, prop.y - prop.r * 0.24, prop.r * 0.56, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === "palm") {
      const sway = Math.sin(time * 2 + prop.x * 0.01) * 2.2;
      ctx.fillStyle = "rgba(30, 14, 8, 0.28)";
      ctx.beginPath();
      ctx.arc(prop.x + 12, prop.y + 14, prop.r, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + sway * 0.04;
        ctx.save();
        ctx.translate(prop.x + sway, prop.y);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? "#4f9b4d" : "#67b85e";
        ctx.beginPath();
        ctx.ellipse(prop.r * 0.68, 0, prop.r * 0.72, prop.r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#6c4829";
      ctx.beginPath();
      ctx.arc(prop.x + sway, prop.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === "cactus") {
      ctx.fillStyle = "rgba(30, 14, 8, 0.26)";
      ctx.beginPath();
      ctx.arc(prop.x + 6, prop.y + 7, prop.r * 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#3c8549";
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, prop.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5aa864";
      ctx.beginPath();
      ctx.arc(prop.x - 3, prop.y - 3, prop.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTrack(ctx, track, time) {
  // Sandy canyon floor.
  ctx.fillStyle = "#d99559";
  ctx.fillRect(0, 0, RACE_CONFIG.worldWidth, RACE_CONFIG.worldHeight);

  // Subtle dune contour stripes.
  ctx.strokeStyle = "rgba(181, 108, 52, 0.22)";
  ctx.lineWidth = 42;
  for (let y = 120; y < RACE_CONFIG.worldHeight; y += 190) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(700, y + 60, 1700, y - 65, RACE_CONFIG.worldWidth, y + 30);
    ctx.stroke();
  }

  // Dirt canyon shortcut cutting the inner hairpin.
  const sc = track.shortcut;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#b56c3d";
  ctx.lineWidth = sc.halfWidth * 2 + 12;
  ctx.beginPath();
  ctx.moveTo(sc.x1, sc.y1);
  ctx.lineTo(sc.x2, sc.y2);
  ctx.stroke();

  ctx.strokeStyle = "#e8bc7d";
  ctx.lineWidth = sc.halfWidth * 2 - 4;
  ctx.beginPath();
  ctx.moveTo(sc.x1, sc.y1);
  ctx.lineTo(sc.x2, sc.y2);
  ctx.stroke();

  // Shortcut arrow markers.
  ctx.strokeStyle = "rgba(255, 118, 38, 0.72)";
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 18]);
  ctx.beginPath();
  ctx.moveTo(sc.x1, sc.y1);
  ctx.lineTo(sc.x2, sc.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Outer canyon shoulder wall border.
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#8c3d22";
  ctx.lineWidth = track.wallHalfWidth * 2 + 12;
  ctx.stroke();

  // Warm sand run-off zone.
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#e3ad6e";
  ctx.lineWidth = track.shoulderHalfWidth * 2;
  ctx.stroke();

  // Red/cream apex kerbs.
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#fff1dc";
  ctx.lineWidth = track.roadHalfWidth * 2 + 22;
  ctx.stroke();

  ctx.save();
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#d93d2b";
  ctx.lineWidth = track.roadHalfWidth * 2 + 22;
  ctx.setLineDash([34, 34]);
  ctx.stroke();
  ctx.restore();

  // Slate asphalt road surface.
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#3b414c";
  ctx.lineWidth = track.roadHalfWidth * 2;
  ctx.stroke();

  // Slight worn racing groove.
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "#474f5c";
  ctx.lineWidth = track.roadHalfWidth * 1.15;
  ctx.stroke();

  // Center dashed lane marker.
  ctx.save();
  strokeTrackPath(ctx, track.points);
  ctx.strokeStyle = "rgba(255, 224, 150, 0.48)";
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 30]);
  ctx.stroke();
  ctx.restore();

  // Boost pads with animated chevrons.
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    drawRoundedRect(ctx, -38, -26, 76, 52, 10);
    ctx.fillStyle = "rgba(18, 22, 34, 0.72)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#38d6ff";
    ctx.stroke();

    const pulse = (time * 3.5) % 1;
    for (let i = -1; i <= 1; i++) {
      const cx = i * 20;
      const alpha = 0.55 + 0.45 * Math.sin((pulse + (i + 1) * 0.25) * Math.PI * 2);
      ctx.strokeStyle = i === 1 ? `rgba(255, 214, 92, ${alpha})` : `rgba(56, 214, 255, ${alpha})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 8, -14);
      ctx.lineTo(cx + 8, 0);
      ctx.lineTo(cx - 8, 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Checkered start/finish line and overhead gantry.
  const s = track.startLine;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const halfW = track.roadHalfWidth;
  const sq = 16;
  const rows = Math.ceil((halfW * 2) / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#1c1c22";
      ctx.fillRect(-sq + c * sq, -halfW + r * sq, sq, sq);
    }
  }

  // Overhead gantry shadow.
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(10, -halfW - 12, 22, halfW * 2 + 24);

  // Gantry pillars & banner.
  ctx.fillStyle = "#2b1d17";
  ctx.fillRect(-10, -halfW - 22, 20, 18);
  ctx.fillRect(-10, halfW + 4, 20, 18);
  ctx.fillStyle = "#ff7e29";
  ctx.fillRect(-6, -halfW - 12, 12, halfW * 2 + 24);
  ctx.fillStyle = "#ffe066";
  ctx.fillRect(-2, -halfW + 10, 4, halfW * 2 - 20);
  ctx.restore();
}

function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 4 + box.id) * 3;
    const spin = time * 1.9 + box.id * 0.7;

    ctx.save();
    ctx.translate(box.x, box.y + bob);

    // Glow halo.
    ctx.fillStyle = "rgba(255, 224, 102, 0.28)";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(Math.sin(spin) * 0.25);
    drawRoundedRect(ctx, -15, -15, 30, 30, 6);
    const grad = ctx.createLinearGradient(-15, -15, 15, 15);
    grad.addColorStop(0, "#ffe066");
    grad.addColorStop(0.5, "#ff7e29");
    grad.addColorStop(1, "#ff4d9e");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff8eb";
    ctx.stroke();

    ctx.fillStyle = "#1d120b";
    ctx.font = "900 18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }
}

function drawHazardsAndProjectiles(ctx, state, time) {
  for (const h of state.hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(3, 5, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#9c6d49";
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(14, 11);
    ctx.lineTo(-14, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffdfaa";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  for (const p of state.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 9);
    ctx.fillStyle = "rgba(255, 102, 36, 0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff5526";
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffe066";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

function drawKart(ctx, kart, time) {
  const blinking = kart.invulnTimer > 0 && kart.spinTimer <= 0 && Math.floor(time * 16) % 2 === 0;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  if (blinking) ctx.globalAlpha = 0.55;

  // Ground shadow.
  ctx.save();
  ctx.rotate(kart.visualAngle);
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  drawRoundedRect(ctx, -19, -12, 42, 28, 8);
  ctx.fill();
  ctx.restore();

  ctx.rotate(kart.visualAngle);

  // Boost exhaust flames.
  if (kart.boostTimer > 0) {
    const flameLen = 18 + Math.sin(time * 48) * 6;
    ctx.fillStyle = "#ff7e29";
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-18 - flameLen, -3);
    ctx.lineTo(-18, 2);
    ctx.moveTo(-18, -2);
    ctx.lineTo(-18 - flameLen * 1.05, 3);
    ctx.lineTo(-18, 8);
    ctx.fill();

    ctx.fillStyle = "#fff099";
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(-18 - flameLen * 0.65, 0);
    ctx.lineTo(-18, 4);
    ctx.fill();
  }

  // Tires.
  ctx.fillStyle = "#181a1f";
  drawRoundedRect(ctx, -15, -17, 13, 7, 2);
  ctx.fill();
  drawRoundedRect(ctx, -15, 10, 13, 7, 2);
  ctx.fill();
  drawRoundedRect(ctx, 5, -16, 12, 6, 2);
  ctx.fill();
  drawRoundedRect(ctx, 5, 10, 12, 6, 2);
  ctx.fill();

  // Kart chassis.
  ctx.fillStyle = kart.body;
  drawRoundedRect(ctx, -19, -12, 40, 24, 9);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1d1410";
  ctx.stroke();

  // Racing stripe / nose trim.
  ctx.fillStyle = kart.trim;
  drawRoundedRect(ctx, -12, -5, 29, 10, 4);
  ctx.fill();

  // Spoiler.
  ctx.fillStyle = "#1e1a18";
  drawRoundedRect(ctx, -22, -13, 6, 26, 2);
  ctx.fill();

  // Driver helmet.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-2, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1d1410";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Visor.
  ctx.fillStyle = "#192836";
  ctx.beginPath();
  ctx.arc(2.2, 0, 4.6, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.fill();

  // Drift sparks at rear wheels.
  if (kart.drifting && kart.driftTier > 0) {
    const sparkColor = kart.driftTier === 2 ? "#ff9f1c" : "#38d6ff";
    const sSize = kart.driftTier === 2 ? 12 : 8;
    ctx.fillStyle = sparkColor;
    for (const wy of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(-18, wy, sSize * (0.65 + 0.35 * Math.sin(time * 40)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Solar Shield bubble.
  if (kart.shieldActive) {
    ctx.strokeStyle = "#4de3ff";
    ctx.fillStyle = "rgba(77, 227, 255, 0.22)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Floating racer name tag for rivals / held item indicator for clarity.
  ctx.save();
  ctx.font = "800 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(20,12,8,0.68)";
  drawRoundedRect(ctx, kart.x - 24, kart.y - 38, 48, 16, 6);
  ctx.fill();
  ctx.fillStyle = kart.isPlayer ? "#ffe066" : "#fff5e8";
  ctx.fillText(kart.isPlayer ? "YOU" : kart.name.toUpperCase(), kart.x, kart.y - 26);

  if (kart.item && ITEM_TYPES[kart.item]) {
    ctx.fillStyle = ITEM_TYPES[kart.item].color;
    ctx.beginPath();
    ctx.arc(kart.x + 24, kart.y - 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, track, karts, width, height) {
  const mapW = 190;
  const mapH = 140;
  const x0 = width - mapW - 18;
  const y0 = height - mapH - 16;

  ctx.save();
  drawRoundedRect(ctx, x0, y0, mapW, mapH, 12);
  ctx.fillStyle = "rgba(24, 15, 11, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 209, 92, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const pad = 16;
  const scaleX = (mapW - pad * 2) / RACE_CONFIG.worldWidth;
  const scaleY = (mapH - pad * 2) / RACE_CONFIG.worldHeight;
  const sx = (wx) => x0 + pad + wx * scaleX;
  const sy = (wy) => y0 + pad + wy * scaleY;

  ctx.beginPath();
  track.points.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(sx(p.x), sy(p.y));
    else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath();
  ctx.strokeStyle = "#d9c2a3";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = "#3b414c";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Shortcut dotted line on minimap.
  ctx.strokeStyle = "#ff9f1c";
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(sx(track.shortcut.x1), sy(track.shortcut.y1));
  ctx.lineTo(sx(track.shortcut.x2), sy(track.shortcut.y2));
  ctx.stroke();
  ctx.setLineDash([]);

  for (const k of karts) {
    ctx.fillStyle = k.isPlayer ? "#ffe066" : k.body;
    ctx.beginPath();
    ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1a110c";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function renderFrame(ctx, state, width, height) {
  const { track, karts, particles, skids, camera, elapsed } = state;

  ctx.save();
  ctx.fillStyle = "#c97f45";
  ctx.fillRect(0, 0, width, height);

  // Camera transform centered on player kart.
  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawTrack(ctx, track, elapsed);

  // Tire skid marks.
  ctx.fillStyle = "rgba(22, 18, 16, 0.34)";
  for (const sk of skids) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sk.alpha));
    ctx.beginPath();
    ctx.arc(sk.x, sk.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawProps(ctx, track.props, elapsed);
  drawItemBoxes(ctx, track.itemBoxes, elapsed);
  drawHazardsAndProjectiles(ctx, state, elapsed);

  // Dust & spark particles.
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Draw karts sorted by Y for crisp overlap.
  const ordered = [...karts].sort((a, b) => a.y - b.y);
  for (const kart of ordered) {
    drawKart(ctx, kart, elapsed);
  }

  ctx.restore();

  drawMinimap(ctx, track, karts, width, height);
}
