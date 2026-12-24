// world.js — the two-island archipelago: land, roads, landmarks, deliveries.
// One job: describe the world. Rendering (render.js) and play (main.js) read it.

export const WORLD = { w: 2600, h: 1700 };

// Two islands as ellipses; the bridge is the only dry crossing between them.
export const ISLANDS = [
  { x: 620, y: 980, rx: 560, ry: 470, name: "Pulau Kurir" },
  { x: 1980, y: 560, rx: 580, ry: 480, name: "Pulau Struk" },
];
export const BRIDGE = { x1: 1020, y1: 820, x2: 1560, y2: 640, half: 46 };

export const START = { x: 560, y: 1080 };
export const RECEIPT_TOWER = { x: 1880, y: 430 };
export const DOCK = { x: 1120, y: 1210 };
export const BOAT_START = { x: 1210, y: 1260 };

// Three deliveries, in order. Distance is scaled so delivery 1 reads 4,213 m.
export const DELIVERIES = [
  {
    id: "egg", label: "1 EGG", box: "FRAGILE: 1 EGG",
    quest: "Deliver 1 package.", tip: "Rp1",
    from: START, to: { x: 2260, y: 700 }, place: "the blue house, Pulau Struk",
    done: "Egg delivered. Still 1 egg. Tip so far: Rp0.",
  },
  {
    id: "ice", label: "1 ICE CUBE", box: "ICE: MELTING",
    quest: "Deliver 1 ice cube before it melts.", tip: "Rp0",
    from: { x: 2260, y: 700 }, to: { x: 430, y: 760 }, place: "Warung Es, Pulau Kurir",
    meltSeconds: 150,
    done: "Ice delivered. Mostly water. Tip so far: Rp0.",
  },
  {
    id: "receipt", label: "1 RECEIPT", box: "FOR THE TOWER",
    quest: "Deliver 1 receipt to the tower.", tip: "Rp1",
    from: { x: 430, y: 760 }, to: { x: 1880, y: 560 }, place: "the Receipt Tower",
    done: "Delivered. Tip received: Rp1. Rating: 5 stars.",
  },
];

const d1 = Math.hypot(DELIVERIES[0].to.x - START.x, DELIVERIES[0].to.y - START.y);
export const METERS_PER_UNIT = 4213 / d1;

// Buildings: x, y (centre), w, d (footprint), h (extruded height), colours, label.
export const BUILDINGS = [
  { x: 380, y: 900, w: 150, d: 110, h: 90, wall: "#f4a259", roof: "#bc4b51", label: "DEPOT" },
  { x: 430, y: 700, w: 170, d: 120, h: 70, wall: "#8ecae6", roof: "#219ebc", label: "WARUNG ES" },
  { x: 700, y: 760, w: 130, d: 110, h: 130, wall: "#e9c46a", roof: "#9b5de5", label: "" },
  { x: 760, y: 1180, w: 160, d: 120, h: 80, wall: "#90be6d", roof: "#577590", label: "BENGKEL" },
  { x: 300, y: 1200, w: 130, d: 110, h: 110, wall: "#f28482", roof: "#6d597a", label: "" },
  { x: 920, y: 1260, w: 120, d: 100, h: 150, wall: "#ffd6a5", roof: "#e63946", label: "HOTEL 3%" },
  { x: 2260, y: 640, w: 170, d: 130, h: 95, wall: "#4cc9f0", roof: "#3a0ca3", label: "BLUE HOUSE" },
  { x: 2100, y: 820, w: 150, d: 115, h: 120, wall: "#f4a259", roof: "#bc4b51", label: "PASAR" },
  { x: 1680, y: 820, w: 130, d: 105, h: 85, wall: "#caffbf", roof: "#2a9d8f", label: "" },
  { x: 2320, y: 380, w: 140, d: 110, h: 140, wall: "#ffc8dd", roof: "#7209b7", label: "" },
  { x: 1650, y: 330, w: 120, d: 100, h: 100, wall: "#fdffb6", roof: "#e07a5f", label: "KANTOR" },
];

// Fuel cans: the tank starts at 3%, so the route itself must feed you.
export const FUEL_CANS = [
  { x: 860, y: 900 }, { x: 1290, y: 700 }, { x: 1760, y: 700 },
  { x: 1050, y: 1120 }, { x: 2050, y: 560 }, { x: 560, y: 860 },
];

// Palm / tree spots, deterministic so every visit sees the same islands.
export const TREES = (() => {
  const out = [];
  let seed = 4213;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (const isl of ISLANDS) {
    for (let i = 0; i < 90 && out.length < 170; i++) {
      const a = rnd() * Math.PI * 2, r = 0.25 + rnd() * 0.68;
      const x = isl.x + Math.cos(a) * isl.rx * r;
      const y = isl.y + Math.sin(a) * isl.ry * r;
      if (BUILDINGS.some((b) => Math.abs(b.x - x) < b.w / 2 + 40 && Math.abs(b.y - y) < b.d / 2 + 40)) continue;
      if (Math.hypot(x - START.x, y - START.y) < 150) continue;
      out.push({ x, y, s: 0.8 + rnd() * 0.7, palm: rnd() > 0.45 });
    }
  }
  return out;
})();

export function onLand(x, y) {
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dy = (y - isl.y) / isl.ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  return onBridge(x, y);
}

export function onBridge(x, y) {
  const { x1, y1, x2, y2, half } = BRIDGE;
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t)) <= half;
}

export function insideBuilding(x, y, pad = 6) {
  return BUILDINGS.some(
    (b) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(y - b.y) < b.d / 2 + pad,
  );
}

export function distanceMeters(a, b) {
  return Math.round(Math.hypot(a.x - b.x, a.y - b.y) * METERS_PER_UNIT);
}
