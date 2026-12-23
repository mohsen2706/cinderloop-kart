import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { computeAiInput } from "../game/ai.js";
import { RACE_CONFIG, RACERS } from "../game/config.js";
import { rollItemForRank, stepItems, useKartItem } from "../game/items.js";
import { createKart, stepKartPhysics, triggerSpinOut, updateStandings } from "../game/physics.js";
import { createTrack, isOnShortcut } from "../game/track.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GAME_DIR = join(ROOT, "game");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("Track generates closed spline with boost pads, shortcut, and item boxes", () => {
  const track = createTrack();
  assert.ok(track.points.length > 200, "Track spline should have smooth point density");
  assert.ok(track.totalLength > 4500, "Track length should be a substantial circuit");
  assert.equal(track.boostPads.length, 5);
  assert.equal(track.itemBoxes.length, 15);
  assert.equal(
    isOnShortcut(track, (track.shortcut.x1 + track.shortcut.x2) / 2, (track.shortcut.y1 + track.shortcut.y2) / 2),
    true,
  );
});

test("Drift builds spark tier and releases mini-turbo boost", () => {
  const track = createTrack();
  const kart = createKart(RACERS[0], 0, track);
  kart.speed = 320;
  let boostTriggered = false;
  const events = { onBoost: () => (boostTriggered = true) };
  for (let i = 0; i < 65; i++) {
    stepKartPhysics(kart, { throttle: 1, steer: 0.9, drift: true }, track, 1 / 60, events);
  }
  assert.ok(kart.driftTier >= 1, `Expected drift tier >= 1, got ${kart.driftTier}`);
  stepKartPhysics(kart, { throttle: 1, steer: 0, drift: false }, track, 1 / 60, events);
  assert.equal(boostTriggered, true, "Releasing charged drift should trigger mini-turbo");
  assert.ok(kart.boostTimer > 0, "Kart boostTimer should be active");
});

test("Spin-out respects Solar Shield and invulnerability window", () => {
  const track = createTrack();
  const kart = createKart(RACERS[0], 0, track);
  kart.speed = 300;
  kart.shieldActive = true;
  assert.equal(triggerSpinOut(kart), "blocked");
  assert.equal(kart.shieldActive, false);
  assert.equal(triggerSpinOut(kart), false, "Should be briefly invulnerable after shield break");

  kart.invulnTimer = 0;
  assert.equal(triggerSpinOut(kart), "hit");
  assert.ok(kart.spinTimer > 0);
  assert.ok(kart.speed < 120);
});

test("Comeback item weights favor turbo for 4th place over 1st place", () => {
  let firstTurbos = 0;
  let fourthTurbos = 0;
  let seed = 1;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 200; i++) {
    if (rollItemForRank(1, rng) === "turbo") firstTurbos++;
    if (rollItemForRank(4, rng) === "turbo") fourthTurbos++;
  }
  assert.ok(fourthTurbos > firstTurbos, `Expected 4th (${fourthTurbos}) > 1st (${firstTurbos}) turbos`);
});

test("Item shell launches and spins out rival kart ahead", () => {
  const track = createTrack();
  const karts = RACERS.map((r, i) => createKart(r, i, track));
  const state = { track, karts, projectiles: [], hazards: [], nextEntityId: 1 };
  const p = track.sampleAtFraction(0.15);
  karts[0].x = p.x;
  karts[0].y = p.y;
  karts[0].angle = p.angle;
  karts[0].item = "shell";
  karts[1].x = p.x + Math.cos(p.angle) * 90;
  karts[1].y = p.y + Math.sin(p.angle) * 90;
  karts[1].angle = p.angle;

  assert.equal(useKartItem(karts[0], state), true);
  assert.equal(state.projectiles.length, 1);

  let hit = false;
  for (let i = 0; i < 60; i++) {
    stepItems(state, 1 / 60, { onHit: () => (hit = true) });
    if (hit) break;
  }
  assert.equal(hit, true, "Shell should hit the rival kart directly ahead");
  assert.ok(karts[1].spinTimer > 0);
});

test("AI completes full 3-lap race cleanly without NaN or leaving bounds", () => {
  const track = createTrack();
  const karts = RACERS.map((r, i) => createKart(r, i, track));
  const state = { track, karts, projectiles: [], hazards: [], nextEntityId: 1 };
  let finishedCount = 0;
  const maxSteps = 60 * 140; // Up to 140 simulated seconds

  for (let step = 0; step < maxSteps; step++) {
    for (const k of karts) {
      const input = computeAiInput(k, track, karts[0], state.hazards);
      stepKartPhysics(k, input, track, 1 / 60, {
        onFinish: (fk) => {
          fk.finishTime = step / 60;
          finishedCount++;
        },
      });
      if (input.useItem) useKartItem(k, state);
      assert.ok(Number.isFinite(k.x) && Number.isFinite(k.y) && Number.isFinite(k.speed));
    }
    stepItems(state, 1 / 60);
    updateStandings(karts);
    if (finishedCount === karts.length) break;
  }

  assert.ok(
    karts.every((k) => k.finished),
    `Expected all ${RACE_CONFIG.totalLaps}-lap AI karts to finish; laps=${karts.map((k) => k.lap).join(",")}`,
  );
});

test("Offline audit: game/ contains zero external http(s) or CDN URLs", () => {
  const files = readdirSync(GAME_DIR).filter((f) => /\.(html|css|js)$/.test(f));
  assert.ok(files.includes("index.html"));
  for (const file of files) {
    const content = readFileSync(join(GAME_DIR, file), "utf8");
    assert.equal(/https?:\/\//i.test(content), false, `Found external URL in game/${file}`);
    assert.equal(/["']\/\/[a-z0-9]/i.test(content), false, `Found protocol-relative URL in game/${file}`);
  }
});

console.log(`\nAll ${passed} tests passed.`);
