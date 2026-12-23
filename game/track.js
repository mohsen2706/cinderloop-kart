// Closed Catmull-Rom spline track generator and geometric query helpers.

const CONTROL_POINTS = [
  { x: 640, y: 1420 },  // 0: Start/finish straight heading east
  { x: 1180, y: 1440 }, // 1: Fast straight
  { x: 1780, y: 1410 }, // 2: Approach Turn 1
  { x: 2140, y: 1160 }, // 3: Wide sweeping canyon bend
  { x: 2040, y: 720 },  // 4: Upper east cliff
  { x: 1700, y: 470 },  // 5: North mesa fast curve
  { x: 1260, y: 690 },  // 6: Inner canyon chicane entry
  { x: 960, y: 430 },   // 7: West arch hairpin apex
  { x: 520, y: 510 },   // 8: West overlook sweep
  { x: 390, y: 950 },   // 9: Back canyon straight
  { x: 430, y: 1290 },  // 10: Final corner exit into main straight
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function normalize(x, y) {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

export function createTrack() {
  const subdivisions = 28;
  const samples = [];
  const n = CONTROL_POINTS.length;

  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < subdivisions; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / subdivisions));
    }
  }

  let totalLength = 0;
  const points = samples.map((pt, i) => {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    if (i > 0) totalLength += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    const tangent = normalize(next.x - prev.x, next.y - prev.y);
    const normal = { x: -tangent.y, y: tangent.x };
    return {
      index: i,
      x: pt.x,
      y: pt.y,
      tx: tangent.x,
      ty: tangent.y,
      nx: normal.x,
      ny: normal.y,
      angle: Math.atan2(tangent.y, tangent.x),
      dist: totalLength,
    };
  });

  const last = samples[samples.length - 1];
  const first = samples[0];
  totalLength += Math.hypot(first.x - last.x, first.y - last.y);

  for (const pt of points) {
    pt.t = pt.dist / totalLength;
  }

  const roadHalfWidth = 104;
  const shoulderHalfWidth = 148;
  const wallHalfWidth = 225;

  const sampleAtFraction = (frac) => {
    const wrapped = ((frac % 1) + 1) % 1;
    const idx = Math.floor(wrapped * points.length) % points.length;
    return points[idx];
  };

  // Shortcut cuts across the inner canyon bend between control points 5 and 7.
  const shortcut = {
    x1: 1480,
    y1: 585,
    x2: 1030,
    y2: 530,
    halfWidth: 52,
  };

  const boostPads = [0.09, 0.31, 0.52, 0.77, 0.91].map((f) => {
    const p = sampleAtFraction(f);
    return { x: p.x, y: p.y, angle: p.angle, radius: 42, frac: f };
  });

  // Clusters of 3 item crates across the track at 4 spots.
  const itemBoxFractions = [0.055, 0.25, 0.46, 0.68, 0.86];
  const itemBoxes = [];
  let boxId = 0;
  for (const f of itemBoxFractions) {
    const p = sampleAtFraction(f);
    for (const lane of [-56, 0, 56]) {
      itemBoxes.push({
        id: boxId++,
        x: p.x + p.nx * lane,
        y: p.y + p.ny * lane,
        active: true,
        respawnTimer: 0,
        frac: f,
        lane,
      });
    }
  }

  // Deterministic canyon props outside the road shoulder.
  const props = [];
  const propSpecs = [
    { kind: "mesa", x: 1180, y: 1030, r: 95 },
    { kind: "mesa", x: 1520, y: 980, r: 68 },
    { kind: "mesa", x: 780, y: 960, r: 76 },
    { kind: "rock", x: 1940, y: 1520, r: 34 },
    { kind: "rock", x: 2290, y: 1320, r: 42 },
    { kind: "rock", x: 2280, y: 660, r: 38 },
    { kind: "rock", x: 1810, y: 260, r: 40 },
    { kind: "rock", x: 930, y: 200, r: 36 },
    { kind: "rock", x: 310, y: 360, r: 46 },
    { kind: "rock", x: 180, y: 980, r: 40 },
    { kind: "rock", x: 240, y: 1520, r: 42 },
    { kind: "palm", x: 660, y: 1620, r: 24 },
    { kind: "palm", x: 960, y: 1640, r: 24 },
    { kind: "palm", x: 1340, y: 1630, r: 22 },
    { kind: "palm", x: 1680, y: 1600, r: 24 },
    { kind: "cactus", x: 1080, y: 1210, r: 16 },
    { kind: "cactus", x: 1640, y: 1220, r: 15 },
    { kind: "cactus", x: 1860, y: 840, r: 16 },
    { kind: "cactus", x: 1380, y: 350, r: 16 },
    { kind: "cactus", x: 660, y: 740, r: 15 },
    { kind: "cactus", x: 620, y: 1180, r: 16 },
  ];
  for (const s of propSpecs) props.push(s);

  return {
    name: "Cinderloop Canyon",
    points,
    totalLength,
    roadHalfWidth,
    shoulderHalfWidth,
    wallHalfWidth,
    shortcut,
    boostPads,
    itemBoxes,
    props,
    sampleAtFraction,
    startLine: points[0],
  };
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function isOnShortcut(track, x, y) {
  const s = track.shortcut;
  return distToSegment(x, y, s.x1, s.y1, s.x2, s.y2) <= s.halfWidth;
}

export function projectOntoTrack(track, x, y, hintIndex = null) {
  const pts = track.points;
  const n = pts.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== null && hintIndex >= 0 && hintIndex < n) {
    const window = 26;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const p = pts[idx];
      const dx = x - p.x;
      const dy = y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    if (bestDistSq <= 320 * 320) {
      const p = pts[bestIdx];
      const dist = Math.sqrt(bestDistSq);
      const signed = (x - p.x) * p.nx + (y - p.y) * p.ny;
      return { index: bestIdx, point: p, dist, signedOffset: signed, frac: p.t };
    }
  }

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }

  const p = pts[bestIdx];
  const dist = Math.sqrt(bestDistSq);
  const signed = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: bestIdx, point: p, dist, signedOffset: signed, frac: p.t };
}

export function getGridPose(track, slotIndex) {
  // Staggered 2x2 starting grid just behind the start/finish line.
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2;
  const frac = (1 - 0.014 - row * 0.016) % 1;
  const p = track.sampleAtFraction(frac);
  const laneOffset = col === 0 ? -36 : 36;
  return {
    x: p.x + p.nx * laneOffset,
    y: p.y + p.ny * laneOffset,
    angle: p.angle,
    trackIndex: p.index,
    frac: p.t,
  };
}
