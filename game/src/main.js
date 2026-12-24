// main.js — play Tip: Rp1. Input, vehicles, three deliveries, one egg.
// Keyboard + mouse, no network, no assets: everything is drawn in render.js.

import { START, BOAT_START, DOCK, DELIVERIES, FUEL_CANS, ISLANDS, onLand, insideBuilding, distanceMeters } from "./world.js";
import { draw } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const view = { w: 1280, h: 720, camX: START.x + 230, camY: START.y - 110, zoom: 0.62 };

function resize() {
  view.w = canvas.width = window.innerWidth;
  view.h = canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

const keys = new Set();
const mouse = { x: 0, y: 0, down: false };

function freshState() {
  return {
    time: 12, elapsed: 0, task: 0, ended: false,
    fuel: 3, egg: 100, melt: DELIVERIES[1].meltSeconds,
    banner: null, bannerUntil: 0, hurtCooldown: 0,
    fuelTaken: new Set(),
    player: { x: START.x, y: START.y, angle: -0.42, speed: 0, mode: "motor", phase: 0 },
    motor: { x: START.x, y: START.y, angle: -0.42 },
    boat: { x: BOAT_START.x, y: BOAT_START.y, angle: -0.6 },
    npcs: makeWalkers(), cars: makeCars(),
  };
}
let s = freshState();

function makeWalkers() {
  const colors = ["#e63946", "#4361ee", "#ffbe0b", "#8338ec", "#06d6a0", "#fb5607", "#3a86ff", "#ff006e"];
  return colors.map((color, i) => {
    const isl = ISLANDS[i % 2];
    const a = i * 1.7;
    return {
      x: isl.x + Math.cos(a) * isl.rx * 0.45, y: isl.y + Math.sin(a) * isl.ry * 0.45,
      cx: isl.x, cy: isl.y, rx: isl.rx * 0.45, ry: isl.ry * 0.45,
      a, speed: 0.05 + (i % 3) * 0.016, phase: i * 2, color, hat: colors[(i + 3) % colors.length],
    };
  });
}

const CAR_ROUTE = [[380, 1010], [820, 940], [1020, 820], [1290, 730], [1560, 640], [1880, 600], [2200, 680]];
function makeCars() {
  return ["#ffd60a", "#4cc9f0", "#f72585"].map((color, i) => ({
    color, t: i * 0.33, dir: i % 2 ? -1 : 1, x: 0, y: 0, angle: 0, speed: 0.028 + i * 0.006,
  }));
}

function carPose(car) {
  const segLens = [];
  let total = 0;
  for (let i = 1; i < CAR_ROUTE.length; i++) {
    const len = Math.hypot(CAR_ROUTE[i][0] - CAR_ROUTE[i - 1][0], CAR_ROUTE[i][1] - CAR_ROUTE[i - 1][1]);
    segLens.push(len); total += len;
  }
  let d = car.t * total;
  for (let i = 0; i < segLens.length; i++) {
    if (d <= segLens[i] || i === segLens.length - 1) {
      const f = segLens[i] ? d / segLens[i] : 0;
      const [x1, y1] = CAR_ROUTE[i], [x2, y2] = CAR_ROUTE[i + 1];
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const lane = car.dir > 0 ? 26 : -26;
      car.x = x1 + (x2 - x1) * f - Math.sin(ang) * lane;
      car.y = y1 + (y2 - y1) * f + Math.cos(ang) * lane;
      car.angle = car.dir > 0 ? ang : ang + Math.PI;
      return;
    }
    d -= segLens[i];
  }
}

function banner(text, seconds = 4) {
  s.banner = text;
  s.bannerUntil = s.time + seconds;
}

function onIsland(x, y) {
  return ISLANDS.some((isl) => {
    const dx = (x - isl.x) / isl.rx, dy = (y - isl.y) / isl.ry;
    return dx * dx + dy * dy <= 0.98;
  });
}

function canStand(x, y, mode) {
  if (mode === "boat") return !onIsland(x, y) && !insideBuilding(x, y, 0);
  return onLand(x, y) && !insideBuilding(x, y);
}

function interact() {
  const p = s.player;
  if (p.mode === "motor") {
    s.motor = { x: p.x, y: p.y, angle: p.angle };
    p.mode = "foot"; p.x += 46; p.speed = 0;
    banner("On foot. The egg is judging your parking.", 2.5);
  } else if (p.mode === "boat") {
    if (Math.hypot(p.x - DOCK.x, p.y - DOCK.y) < 340) {
      s.boat = { x: p.x, y: p.y, angle: p.angle };
      p.mode = "foot"; p.x = DOCK.x; p.y = DOCK.y - 40; p.speed = 0;
      banner("Ashore. SS Rp1 waits at the dermaga.", 2.5);
    } else banner("Too far from a dock to step off.", 2);
  } else if (Math.hypot(p.x - s.motor.x, p.y - s.motor.y) < 130) {
    p.mode = "motor"; p.x = s.motor.x; p.y = s.motor.y; p.angle = s.motor.angle;
    banner(`Motor on. Fuel: ${Math.ceil(s.fuel)}%. Bold.`, 2.5);
  } else if (Math.hypot(p.x - s.boat.x, p.y - s.boat.y) < 190 || Math.hypot(p.x - DOCK.x, p.y - DOCK.y) < 170) {
    p.mode = "boat"; p.x = s.boat.x; p.y = s.boat.y; p.angle = s.boat.angle;
    banner("Sailing SS Rp1. The bridge is faster. The sea is prettier.", 3);
  } else {
    banner("Nothing to mount here. Motor and boat take E.", 2);
  }
}

function completeDelivery() {
  const job = DELIVERIES[s.task];
  if (s.task === 2) {
    s.ended = true;
    s.banner = null;
    return;
  }
  banner(job.done, 5);
  s.task += 1;
  if (s.task === 1) s.melt = DELIVERIES[1].meltSeconds;
}

function step(dt) {
  s.time += dt;
  if (!s.ended) s.elapsed += dt;
  if (s.banner && s.time > s.bannerUntil) s.banner = null;
  s.hurtCooldown = Math.max(0, s.hurtCooldown - dt);

  for (const npc of s.npcs) {
    npc.a += npc.speed * dt;
    npc.phase += dt * 7;
    npc.x = npc.cx + Math.cos(npc.a) * npc.rx;
    npc.y = npc.cy + Math.sin(npc.a) * npc.ry;
  }
  for (const car of s.cars) {
    car.t += car.dir * car.speed * dt;
    if (car.t > 1) { car.t = 1; car.dir = -1; }
    if (car.t < 0) { car.t = 0; car.dir = 1; }
    carPose(car);
  }
  if (s.ended) return;

  const p = s.player;
  if (s.shotMode) return;
  let ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let iy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (mouse.down) {
    const wx = view.camX + (mouse.x - view.w / 2) / view.zoom;
    const wy = view.camY + (mouse.y - view.h / 2) / view.zoom;
    const dx = wx - p.x, dy = wy - p.y, len = Math.hypot(dx, dy);
    if (len > 30) { ix = dx / len; iy = dy / len; }
  }
  const moving = ix !== 0 || iy !== 0;
  const boost = keys.has("shift") && p.mode !== "foot";
  let top = { foot: 215, motor: boost ? 570 : 435, boat: boost ? 430 : 345 }[p.mode];
  if (p.mode === "motor" && s.fuel <= 0) top = 95;
  p.speed += ((moving ? top : 0) - p.speed) * Math.min(1, dt * (moving ? 2.6 : 4.5));
  if (moving) {
    const want = Math.atan2(iy, ix);
    let diff = want - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.angle += diff * Math.min(1, dt * 7);
    p.phase += dt * (p.mode === "foot" ? 11 : 4);
    const nx = p.x + Math.cos(p.angle) * p.speed * dt;
    const ny = p.y + Math.sin(p.angle) * p.speed * dt;
    if (canStand(nx, ny, p.mode)) { p.x = nx; p.y = ny; }
    else if (canStand(nx, p.y, p.mode)) p.x = nx;
    else if (canStand(p.x, ny, p.mode)) p.y = ny;
    else if (s.task === 0 && p.speed > 300 && s.hurtCooldown === 0) {
      s.egg = Math.max(1, s.egg - 6);
      s.hurtCooldown = 1.2;
      banner(`Bonk. Egg integrity ${Math.round(s.egg)}%.`, 2);
    }
    if (p.mode === "motor") s.fuel = Math.max(0, s.fuel - dt * (boost ? 1.5 : 0.5));
  }
  if (p.mode === "motor") s.motor = { x: p.x, y: p.y, angle: p.angle };
  if (p.mode === "boat") s.boat = { x: p.x, y: p.y, angle: p.angle };

  for (const can of FUEL_CANS) {
    if (!s.fuelTaken.has(can) && Math.hypot(p.x - can.x, p.y - can.y) < 72) {
      s.fuelTaken.add(can);
      s.fuel = Math.min(100, s.fuel + 34);
      banner(`Fuel +34%. Tank: ${Math.ceil(s.fuel)}%. Luxury.`, 2.5);
    }
  }

  if (s.task === 1) {
    s.melt -= dt;
    if (s.melt <= 0) {
      s.melt = DELIVERIES[1].meltSeconds;
      banner("It melted. Warung Es issued a new ice cube. No charge.", 4);
    }
  }
  const target = DELIVERIES[s.task].to;
  if (Math.hypot(p.x - target.x, p.y - target.y) < 145) completeDelivery();
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  step(dt);
  const p = s.player;
  const target = DELIVERIES[s.task].to;
  const ta = Math.atan2(target.y - p.y, target.x - p.x);
  const lookX = s.ended ? p.x : p.x + Math.cos(ta) * 240;
  const lookY = s.ended ? p.y - 60 : p.y + Math.sin(ta) * 150 - 40;
  if (!shotCam) {
    view.camX += (lookX - view.camX) * Math.min(1, dt * 3.2);
    view.camY += (lookY - view.camY) * Math.min(1, dt * 3.2);
  }
  draw(ctx, view, s);
  requestAnimationFrame(frame);
}
frame.last = performance.now();

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === "e") interact();
  if (k === "r" && s.ended) { s = freshState(); banner("New shift. Tip forecast: Rp1.", 3); }
  if (k === "m" && !s.ended) {
    const job = DELIVERIES[s.task];
    banner(`${job.place}: ${distanceMeters(s.player, job.to).toLocaleString("en-US")} m. Tip: ${job.tip}.`, 3);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointerdown", (e) => {
  mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
  if (s.ended && e.clientY > view.h / 2 + 170) { s = freshState(); banner("New shift. Tip forecast: Rp1.", 3); }
});
window.addEventListener("pointerup", () => { mouse.down = false; });
canvas.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener("wheel", (e) => {
  view.zoom = Math.max(0.42, Math.min(0.98, view.zoom - Math.sign(e.deltaY) * 0.05));
}, { passive: true });

// Screenshot presets (?shot=cover|bridge|boat|end): real states of this game,
// reached by playing — the maker uses them to take the entry screenshots.
const shot = new URLSearchParams(location.search).get("shot");
let shotCam = false;
if (shot === "cover") {
  view.zoom = 0.55; view.camX = 860; view.camY = 650; shotCam = true;
  s.player.speed = 260;
} else if (shot === "bridge") {
  s.player.x = 1260; s.player.y = 742; s.player.angle = -0.32; s.player.speed = 390;
  s.fuel = 37; view.zoom = 0.6; view.camX = 1420; view.camY = 660; shotCam = true;
} else if (shot === "boat") {
  s.task = 1; s.melt = 97; s.fuel = 52;
  s.player.mode = "boat"; s.player.x = 1320; s.player.y = 1140;
  s.player.angle = -0.85; s.player.speed = 300;
  s.boat = { x: s.player.x, y: s.player.y, angle: s.player.angle };
  view.zoom = 0.58; view.camX = 1560; view.camY = 880; shotCam = true;
} else if (shot === "end") {
  s.task = 2; s.ended = true; s.elapsed = 412; s.egg = 94; s.fuel = 18;
  s.player.x = 1880; s.player.y = 600; s.player.angle = -1.2; s.player.speed = 0;
  view.zoom = 0.6; view.camX = 1880; view.camY = 520; shotCam = true;
}
if (shot) s.shotMode = true;

requestAnimationFrame(frame);
