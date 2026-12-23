export const RACE_CONFIG = {
  totalLaps: 3,
  countdownSeconds: 2.6,
  kartRadius: 18,
  worldWidth: 2600,
  worldHeight: 1900,
  fixedDt: 1 / 60,
  maxDt: 0.05,
};

export const PHYSICS = {
  maxSpeed: 390,
  reverseSpeed: -140,
  accel: 360,
  brakeDecel: 480,
  coastDrag: 170,
  offroadFactor: 0.56,
  shortcutFactor: 0.92,
  steerRate: 2.45,
  driftSteerBonus: 0.85,
  driftSlip: 0.34,
  driftTier1: 0.75,
  driftTier2: 1.55,
  miniTurbo1Duration: 0.55,
  miniTurbo2Duration: 1.05,
  miniTurboBonus: 145,
  boostPadDuration: 0.8,
  boostPadBonus: 170,
  turboItemDuration: 1.65,
  turboItemBonus: 195,
  spinDuration: 0.95,
  invulnDuration: 1.4,
  wallRestitution: 0.42,
};

export const RACERS = [
  { id: "sol", name: "Sol", body: "#ff6b2b", trim: "#ffe066", helmet: "#ffffff", isPlayer: true },
  { id: "vex", name: "Vex", body: "#2dc7ff", trim: "#d7f8ff", helmet: "#112838", isPlayer: false },
  { id: "kip", name: "Kip", body: "#74e05c", trim: "#e7ffbe", helmet: "#1b3316", isPlayer: false },
  { id: "noor", name: "Noor", body: "#d95eff", trim: "#f8dcff", helmet: "#2c1138", isPlayer: false },
];

export const ITEM_TYPES = {
  turbo: { id: "turbo", name: "Sunburst", icon: "⚡", color: "#ffd15c" },
  shell: { id: "shell", name: "Cinder Shell", icon: "◉", color: "#ff5733" },
  trap: { id: "trap", name: "Pebble Trap", icon: "▲", color: "#b08463" },
  shield: { id: "shield", name: "Solar Shield", icon: "◈", color: "#4de3ff" },
};
