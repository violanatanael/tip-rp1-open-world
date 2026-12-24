// render.js — draws the archipelago, the courier and the HUD on a 2D canvas.
// Oblique top-down: flat ground, extruded buildings, one giant receipt tower.

import {
  WORLD, ISLANDS, BRIDGE, BUILDINGS, TREES, FUEL_CANS,
  RECEIPT_TOWER, DOCK, DELIVERIES, distanceMeters,
} from "./world.js";

const FONT = "system-ui, 'Segoe UI', Roboto, sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function draw(ctx, view, s) {
  const { w, h } = view;
  const X = (x) => (x - view.camX) * view.zoom + w / 2;
  const Y = (y) => (y - view.camY) * view.zoom + h / 2;
  const Z = view.zoom;

  drawSea(ctx, view, s.time);
  drawIslands(ctx, X, Y, Z);
  drawRoads(ctx, X, Y, Z);
  drawBridge(ctx, X, Y, Z, s.time);
  drawDock(ctx, X, Y, Z);
  for (const can of FUEL_CANS) if (!s.fuelTaken.has(can)) drawFuelCan(ctx, X(can.x), Y(can.y), Z, s.time);
  drawRoute(ctx, X, Y, s);
  for (const t of TREES) drawTree(ctx, X(t.x), Y(t.y), t.s * Z, t.palm);
  const sorted = [...BUILDINGS].sort((a, b) => a.y - b.y);
  for (const b of sorted) drawBuilding(ctx, X, Y, Z, b);
  drawReceiptTower(ctx, X(RECEIPT_TOWER.x), Y(RECEIPT_TOWER.y), Z, s.time);
  if (!s.ended) drawTarget(ctx, X, Y, Z, s);
  for (const npc of s.npcs) drawWalker(ctx, X(npc.x), Y(npc.y), Z, npc);
  for (const car of s.cars) drawCar(ctx, X(car.x), Y(car.y), Z, car.angle, car.color);
  if (s.player.mode !== "boat") drawBoat(ctx, X(s.boat.x), Y(s.boat.y), Z, s.boat.angle, s.time, false);
  if (s.player.mode !== "motor") drawMotor(ctx, X(s.motor.x), Y(s.motor.y), Z, s.motor.angle, null, s);
  drawCourier(ctx, X(s.player.x), Y(s.player.y), Z, s);
  drawSunsetTint(ctx, view, s.time);
  drawHud(ctx, view, s);
  if (s.banner) drawBanner(ctx, view, s.banner);
  if (s.ended) drawEnding(ctx, view, s);
}

function drawSea(ctx, view, time) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, "#274690");
  g.addColorStop(0.45, "#1d6f8e");
  g.addColorStop(1, "#123a5e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  // Sunset glitter: short warm dashes drifting on the water.
  ctx.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    const px = ((i * 173.3 + time * 14) % (view.w + 80)) - 40;
    const py = (i * 97.7) % view.h;
    const len = 14 + (i % 5) * 9;
    ctx.strokeStyle = i % 3 ? "rgba(255,183,120,0.35)" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + len, py); ctx.stroke();
  }
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawIslands(ctx, X, Y, Z) {
  for (const isl of ISLANDS) {
    ellipse(ctx, X(isl.x), Y(isl.y) + 14 * Z, isl.rx * Z, isl.ry * Z, "rgba(10,40,70,0.45)");
    ellipse(ctx, X(isl.x), Y(isl.y), isl.rx * Z, isl.ry * Z, "#f2d492");           // sand
    ellipse(ctx, X(isl.x), Y(isl.y), isl.rx * 0.93 * Z, isl.ry * 0.92 * Z, "#58b368"); // grass
    ellipse(ctx, X(isl.x - 60), Y(isl.y - 40), isl.rx * 0.62 * Z, isl.ry * 0.58 * Z, "#6cc477");
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = `800 ${Math.max(15, 26 * Z)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(isl.name.toUpperCase(), X(isl.x), Y(isl.y + isl.ry * 0.8));
  }
}

const ROADS = [
  [[300, 1150], [560, 1080], [820, 940], [1020, 820], [1290, 730], [1560, 640], [1880, 600], [2260, 700]],
  [[430, 760], [560, 1080]],
  [[1880, 600], [1880, 500]],
  [[820, 940], [1120, 1180]],
];

function drawRoads(ctx, X, Y, Z) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const road of ROADS) {
    for (const [width, color] of [[64, "#8d99ae"], [54, "#495057"]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width * Z;
      ctx.beginPath();
      road.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
    }
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4 * Z; ctx.setLineDash([26 * Z, 30 * Z]);
    ctx.beginPath();
    road.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBridge(ctx, X, Y, Z, time) {
  const { x1, y1, x2, y2 } = BRIDGE;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const nx = Math.sin(ang), ny = -Math.cos(ang);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#6c757d"; ctx.lineWidth = 104 * Z;
  ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
  ctx.strokeStyle = "#343a40"; ctx.lineWidth = 88 * Z;
  ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4 * Z; ctx.setLineDash([24 * Z, 28 * Z]);
  ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); ctx.setLineDash([]);
  // Rails + lamp posts, and a boat passing underneath sells the height.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#e63946"; ctx.lineWidth = 7 * Z;
    ctx.beginPath();
    ctx.moveTo(X(x1 + nx * 48 * side), Y(y1 + ny * 48 * side) - 16 * Z);
    ctx.lineTo(X(x2 + nx * 48 * side), Y(y2 + ny * 48 * side) - 16 * Z);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    ctx.strokeStyle = "#212529"; ctx.lineWidth = 5 * Z;
    ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y) - 58 * Z); ctx.stroke();
    ctx.fillStyle = "#ffe66d";
    ctx.beginPath(); ctx.arc(X(x), Y(y) - 64 * Z, 9 * Z, 0, Math.PI * 2); ctx.fill();
  }
  const bx = x1 + ((time * 26) % 700) - 80;
  drawBoat(ctx, X(bx), Y(905), Z * 0.9, 0, time, true);
}

function drawDock(ctx, X, Y, Z) {
  ctx.fillStyle = "#9c6644";
  ctx.save();
  ctx.translate(X(DOCK.x), Y(DOCK.y)); ctx.rotate(0.5);
  ctx.fillRect(-90 * Z, -16 * Z, 200 * Z, 32 * Z);
  ctx.fillStyle = "#7f5539";
  for (let i = -4; i <= 4; i++) ctx.fillRect(i * 22 * Z, -16 * Z, 4 * Z, 32 * Z);
  ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = `800 ${20 * Z}px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("DERMAGA · E = BOAT", X(DOCK.x), Y(DOCK.y) - 34 * Z);
}

function drawFuelCan(ctx, x, y, Z, time) {
  const bob = Math.sin(time * 3 + x) * 4 * Z;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 16 * Z, 20 * Z, 7 * Z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e63946"; rr(ctx, x - 16 * Z, y - 24 * Z + bob, 32 * Z, 42 * Z, 6 * Z); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `900 ${24 * Z}px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("⛽", x, y + 6 * Z + bob);
}

function routePoints(s) {
  const target = DELIVERIES[s.task].to;
  const mid = { x: (BRIDGE.x1 + BRIDGE.x2) / 2, y: (BRIDGE.y1 + BRIDGE.y2) / 2 };
  const side = (p) => (p.x < mid.x ? 0 : 1);
  return side(s.player) !== side(target) && s.player.mode !== "boat"
    ? [s.player, { x: BRIDGE.x1, y: BRIDGE.y1 }, mid, { x: BRIDGE.x2, y: BRIDGE.y2 }, target]
    : [s.player, target];
}

function drawRoute(ctx, X, Y, s) {
  if (s.ended) return;
  const pts = routePoints(s);
  ctx.strokeStyle = "rgba(255,214,10,0.9)"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.setLineDash([4, 18]); ctx.lineDashOffset = -s.time * 60;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
  ctx.stroke(); ctx.setLineDash([]);
}

function drawTree(ctx, x, y, s, palm) {
  if (x < -80 || y < -120 || x > 1400 || y > 860) return;
  ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6 * s, y - 44 * s); ctx.stroke();
  if (palm) {
    ctx.strokeStyle = "#2d9d5f"; ctx.lineWidth = 6 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(x + 6 * s, y - 46 * s);
      ctx.quadraticCurveTo(x + Math.cos(a) * 34 * s, y - 46 * s + Math.sin(a) * 16 * s - 14 * s,
        x + Math.cos(a) * 52 * s, y - 46 * s + Math.sin(a) * 26 * s + 8 * s);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#2d9d5f";
    ctx.beginPath(); ctx.arc(x + 4 * s, y - 62 * s, 30 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3fbc72";
    ctx.beginPath(); ctx.arc(x - 12 * s, y - 50 * s, 20 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBuilding(ctx, X, Y, Z, b) {
  const x = X(b.x), y = Y(b.y), w = b.w * Z, d = b.d * Z, h = b.h * Z;
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(x + 14 * Z, y + d / 2, w * 0.62, d * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(b.wall, -28);                       // front face
  ctx.fillRect(x - w / 2, y - h, w, h + d / 2);
  ctx.fillStyle = shade(b.wall, -52);                       // side face
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x + w / 2 + 22 * Z, y - h - 16 * Z);
  ctx.lineTo(x + w / 2 + 22 * Z, y + d / 2 - 16 * Z); ctx.lineTo(x + w / 2, y + d / 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = b.roof;                                   // roof
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 8 * Z, y - h); ctx.lineTo(x - w / 2 + 14 * Z, y - h - d * 0.42);
  ctx.lineTo(x + w / 2 + 30 * Z, y - h - d * 0.42); ctx.lineTo(x + w / 2 + 8 * Z, y - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,240,180,0.95)";                 // lit windows
  const cols = Math.max(2, Math.floor(b.w / 42)), rows = Math.max(1, Math.floor(b.h / 44));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    ctx.fillRect(x - w / 2 + 14 * Z + i * (w - 28 * Z) / cols, y - h + 16 * Z + j * 40 * Z, 18 * Z, 22 * Z);
  if (b.label) {
    ctx.fillStyle = "#14213d"; rr(ctx, x - w / 2, y - h - 34 * Z, w, 26 * Z, 6 * Z); ctx.fill();
    ctx.fillStyle = "#ffd60a"; ctx.font = `900 ${Math.min(21, 24 * Z)}px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(b.label, x, y - h - 14 * Z);
  }
}

function drawReceiptTower(ctx, x, baseY, Z, time) {
  const w = 190 * Z, h = 560 * Z, sway = Math.sin(time * 0.7) * 5 * Z;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 30 * Z, baseY + 16 * Z, w * 0.75, 26 * Z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, baseY); ctx.rotate(sway / h);
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, "#e8e3d5"); g.addColorStop(0.5, "#fffdf4"); g.addColorStop(1, "#d9d2bd");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  for (let i = 0; i <= 10; i++) ctx.lineTo(-w / 2 + (w / 10) * i, -h + (i % 2 ? 16 * Z : 0));
  ctx.lineTo(w / 2, 0);
  for (let i = 10; i >= 0; i--) ctx.lineTo(-w / 2 + (w / 10) * i, i % 2 ? -14 * Z : 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#343a40"; ctx.textAlign = "center";
  ctx.font = `900 ${30 * Z}px ${FONT}`; ctx.fillText("STRUK", 0, -h + 74 * Z);
  ctx.font = `700 ${19 * Z}px ${FONT}`; ctx.fillText("TOWER · EST. TODAY", 0, -h + 104 * Z);
  ctx.fillStyle = "#adb5bd";
  for (let i = 0; i < 6; i++) ctx.fillRect(-w * 0.38, -h + (140 + i * 34) * Z, w * (0.76 - (i % 3) * 0.14), 9 * Z);
  ctx.fillStyle = "#343a40"; ctx.font = `900 ${34 * Z}px ${FONT}`;
  ctx.fillText("TOTAL", 0, -150 * Z);
  ctx.fillStyle = "#e63946"; ctx.font = `900 ${72 * Z}px ${FONT}`;
  ctx.fillText("Rp1", 0, -76 * Z);
  ctx.save(); ctx.rotate(-0.22);
  ctx.strokeStyle = "#2a9d8f"; ctx.lineWidth = 4 * Z;
  rr(ctx, -62 * Z, -56 * Z, 124 * Z, 40 * Z, 8 * Z); ctx.stroke();
  ctx.fillStyle = "#2a9d8f"; ctx.font = `900 ${26 * Z}px ${FONT}`;
  ctx.fillText("LUNAS", 0, -27 * Z);
  ctx.restore();
  ctx.restore();
}

function drawTarget(ctx, X, Y, Z, s) {
  const t = DELIVERIES[s.task].to;
  const x = X(t.x), y = Y(t.y);
  const pulse = 1 + Math.sin(s.time * 4) * 0.12;
  const beam = ctx.createLinearGradient(0, y - 330 * Z, 0, y);
  beam.addColorStop(0, "rgba(255,214,10,0)"); beam.addColorStop(1, "rgba(255,214,10,0.55)");
  ctx.fillStyle = beam; ctx.fillRect(x - 26 * Z, y - 330 * Z, 52 * Z, 330 * Z);
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 7 * Z;
  ctx.beginPath(); ctx.ellipse(x, y, 74 * Z * pulse, 30 * Z * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e63946";
  ctx.beginPath(); ctx.arc(x, y - 120 * Z - Math.sin(s.time * 3) * 8 * Z, 26 * Z, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 16 * Z, y - 104 * Z); ctx.lineTo(x + 16 * Z, y - 104 * Z); ctx.lineTo(x, y - 58 * Z);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `900 ${30 * Z}px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("!", x, y - 109 * Z - Math.sin(s.time * 3) * 8 * Z);
}

function drawWalker(ctx, x, y, Z, npc) {
  const s = Z * 1.15, step = Math.sin(npc.phase) * 8 * s;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y, 18 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#343a40"; ctx.lineWidth = 8 * s; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y - 26 * s); ctx.lineTo(x - 8 * s + step, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 26 * s); ctx.lineTo(x + 8 * s - step, y); ctx.stroke();
  ctx.fillStyle = npc.color; rr(ctx, x - 14 * s, y - 62 * s, 28 * s, 40 * s, 10 * s); ctx.fill();
  ctx.fillStyle = "#f2c094"; ctx.beginPath(); ctx.arc(x, y - 74 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = npc.hat; ctx.beginPath(); ctx.arc(x, y - 79 * s, 14 * s, Math.PI, 0); ctx.fill();
}

function drawCar(ctx, x, y, Z, angle, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(Z, Z);
  ctx.fillStyle = "rgba(0,0,0,0.28)"; rr(ctx, -52, -20, 110, 48, 14); ctx.fill();
  ctx.fillStyle = color; rr(ctx, -56, -26, 112, 52, 16); ctx.fill();
  ctx.fillStyle = "#caf0f8"; rr(ctx, -26, -20, 48, 40, 10); ctx.fill();
  ctx.fillStyle = "#212529";
  for (const [wx, wy] of [[-36, -28], [36, -28], [-36, 28], [36, 28]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ffe66d"; ctx.fillRect(52, -18, 7, 12); ctx.fillRect(52, 6, 7, 12);
  ctx.restore();
}

function drawBoat(ctx, x, y, Z, angle, time, distant) {
  ctx.save(); ctx.translate(x, y + Math.sin(time * 2 + x) * 3 * Z); ctx.rotate(angle); ctx.scale(Z, Z);
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(-70, 0, 46, 15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = distant ? "#4361ee" : "#e63946";
  ctx.beginPath();
  ctx.moveTo(-72, -24); ctx.lineTo(48, -24); ctx.lineTo(86, 0); ctx.lineTo(48, 24); ctx.lineTo(-72, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3d6"; ctx.fillRect(-56, -17, 96, 34);
  ctx.fillStyle = "#14213d"; ctx.font = `900 17px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText(distant ? "FERRY" : "SS RP1", -8, 6);
  ctx.restore();
}

function drawMotor(ctx, x, y, Z, angle, rider, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(Z, Z);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(0, 16, 74, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#212529"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(-52, 8, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(56, 8, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.moveTo(-58, 2); ctx.quadraticCurveTo(-20, -30, 26, -24);
  ctx.quadraticCurveTo(62, -18, 66, 4); ctx.lineTo(30, 12); ctx.lineTo(-34, 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#14213d"; rr(ctx, -44, -38, 62, 17, 8); ctx.fill();      // seat
  ctx.strokeStyle = "#212529"; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(52, -16); ctx.lineTo(70, -44); ctx.stroke(); // bars
  ctx.fillStyle = "#ffe66d"; ctx.beginPath(); ctx.arc(72, -34, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (rider) drawRider(ctx, x, y, Z, s);
}

function drawRider(ctx, x, y, Z, s) {
  const u = Z; // exaggerated foreground scale: the courier is the focal point
  // Giant delivery box behind the rider, label kept upright and readable.
  const boxW = 168 * u, boxH = 118 * u, bx = x - 202 * u, by = y - 192 * u;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x - 30 * u, y + 26 * u, 92 * u, 18 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d9a05b"; rr(ctx, bx, by, boxW, boxH, 10 * u); ctx.fill();
  ctx.fillStyle = "#b97e3f"; ctx.fillRect(bx, by + boxH * 0.44, boxW, 12 * u);
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 4 * u; rr(ctx, bx, by, boxW, boxH, 10 * u); ctx.stroke();
  ctx.fillStyle = "#fff"; rr(ctx, bx + 12 * u, by + 14 * u, boxW - 24 * u, 62 * u, 7 * u); ctx.fill();
  ctx.fillStyle = "#e63946"; ctx.textAlign = "center";
  ctx.font = `900 ${27 * u}px ${FONT}`;
  const label = DELIVERIES[s.task].box;
  ctx.fillText(label.split(":")[0] + (label.includes(":") ? ":" : ""), bx + boxW / 2, by + 42 * u);
  ctx.fillStyle = "#14213d"; ctx.font = `900 ${31 * u}px ${FONT}`;
  ctx.fillText(label.includes(":") ? label.split(":")[1].trim() : label, bx + boxW / 2, by + 72 * u);
  // Rider: teal jacket, orange helmet, one boot down.
  ctx.strokeStyle = "#343a40"; ctx.lineWidth = 17 * u; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - 6 * u, y - 52 * u); ctx.lineTo(x + 30 * u, y - 14 * u); ctx.lineTo(x + 34 * u, y + 22 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 14 * u, y - 52 * u); ctx.lineTo(x - 38 * u, y - 10 * u); ctx.stroke();
  ctx.fillStyle = "#0fa3a3"; rr(ctx, x - 34 * u, y - 128 * u, 62 * u, 84 * u, 22 * u); ctx.fill();
  ctx.fillStyle = "#ffd60a"; ctx.fillRect(x - 34 * u, y - 92 * u, 62 * u, 13 * u);
  ctx.strokeStyle = "#0b7c7c"; ctx.lineWidth = 16 * u;
  ctx.beginPath(); ctx.moveTo(x + 20 * u, y - 112 * u); ctx.lineTo(x + 62 * u, y - 72 * u); ctx.stroke();
  ctx.fillStyle = "#f2c094"; ctx.beginPath(); ctx.arc(x + 2 * u, y - 148 * u, 27 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff7b00";
  ctx.beginPath(); ctx.arc(x + 2 * u, y - 154 * u, 31 * u, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(x - 29 * u, y - 158 * u, 62 * u, 10 * u);
  ctx.fillStyle = "#14213d"; ctx.beginPath(); ctx.arc(x + 14 * u, y - 144 * u, 4.5 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#14213d"; ctx.lineWidth = 3.5 * u;
  ctx.beginPath(); ctx.arc(x + 10 * u, y - 134 * u, 9 * u, 0.2, 1.7); ctx.stroke();
}

function drawCourier(ctx, x, y, Z, s) {
  if (s.player.mode === "motor") {
    drawMotor(ctx, x, y, Z * 1.35, s.player.angle, true, s);
  } else if (s.player.mode === "boat") {
    drawBoat(ctx, x, y, Z * 1.5, s.player.angle, s.time, false);
    drawRider(ctx, x - 6 * Z, y - 4 * Z, Z * 0.95, s);
  } else {
    const step = Math.sin(s.player.phase) * 10 * Z;
    ctx.strokeStyle = "#343a40"; ctx.lineWidth = 15 * Z; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y - 46 * Z); ctx.lineTo(x - 14 * Z + step, y + 24 * Z); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 46 * Z); ctx.lineTo(x + 14 * Z - step, y + 24 * Z); ctx.stroke();
    drawRider(ctx, x, y + 6 * Z, Z, s);
  }
  // Route arrow above the courier, always pointing at the job.
  if (!s.ended) {
    const t = DELIVERIES[s.task].to;
    const a = Math.atan2(t.y - s.player.y, t.x - s.player.x);
    const ax = x + Math.cos(a) * 120 * Z, ay = y - 210 * Z + Math.sin(a) * 26 * Z;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = "#ffd60a"; ctx.strokeStyle = "#14213d"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-16, -15); ctx.lineTo(-8, 0); ctx.lineTo(-16, 15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawSunsetTint(ctx, view, time) {
  const cycle = 0.5 + 0.5 * Math.sin(time / 55); // slow day <-> dusk breathing
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, `rgba(255,120,60,${0.10 + cycle * 0.10})`);
  g.addColorStop(0.6, "rgba(255,120,60,0)");
  g.addColorStop(1, `rgba(20,20,80,${cycle * 0.12})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  const sun = ctx.createRadialGradient(view.w * 0.82, 70, 8, view.w * 0.82, 70, 190);
  sun.addColorStop(0, "rgba(255,214,120,0.85)"); sun.addColorStop(1, "rgba(255,140,60,0)");
  ctx.fillStyle = sun; ctx.fillRect(view.w * 0.82 - 200, -130, 400, 400);
}

function card(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(10,18,38,0.82)"; rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 18); ctx.stroke();
}

function drawHud(ctx, view, s) {
  const job = DELIVERIES[s.task];
  const dist = distanceMeters(s.player, job.to).toLocaleString("en-US");
  // Quest card — the whole joke, readable in three seconds.
  card(ctx, 22, 20, 610, 138);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd60a"; ctx.font = `900 21px ${FONT}`;
  ctx.fillText(`DELIVERY ${s.task + 1} OF 3 · ${job.label}`, 44, 52);
  ctx.fillStyle = "#fff"; ctx.font = `900 ${job.quest.length > 28 ? 32 : 37}px ${FONT}`;
  ctx.fillText(job.quest, 44, 94);
  ctx.font = `900 31px ${FONT}`; ctx.fillStyle = "#8ecae6";
  ctx.fillText(`Distance: ${dist} m.  Tip: `, 44, 136);
  const tipW = ctx.measureText(`Distance: ${dist} m.  Tip: `).width;
  ctx.fillStyle = "#ff5964"; ctx.fillText(job.tip + ".", 44 + tipW, 136);

  drawMinimap(ctx, view, s);

  // Speedometer + the famous 3% tank.
  const cx = view.w - 118, cy = view.h - 112;
  card(ctx, cx - 92, cy - 88, 184, 176);
  ctx.strokeStyle = "#495057"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(cx, cy - 8, 58, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
  const kmh = Math.round(Math.abs(s.player.speed) * 0.16);
  ctx.strokeStyle = "#ffd60a";
  ctx.beginPath(); ctx.arc(cx, cy - 8, 58, Math.PI * 0.85, Math.PI * (0.85 + Math.min(1, kmh / 90) * 1.3)); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `900 40px ${FONT}`;
  ctx.fillText(String(kmh), cx, cy + 8);
  ctx.font = `800 16px ${FONT}`; ctx.fillStyle = "#adb5bd"; ctx.fillText("km/h", cx, cy + 30);
  ctx.textAlign = "left"; ctx.font = `900 20px ${FONT}`;
  ctx.fillStyle = s.fuel <= 8 ? "#ff5964" : "#ffd60a";
  ctx.fillText(`⛽ ${Math.ceil(s.fuel)}%`, cx - 74, cy + 68);
  ctx.fillStyle = "#343a40"; rr(ctx, cx - 6, cy + 52, 82, 14, 7); ctx.fill();
  ctx.fillStyle = s.fuel <= 8 ? "#ff5964" : "#ffd60a";
  rr(ctx, cx - 6, cy + 52, Math.max(4, 82 * s.fuel / 100), 14, 7); ctx.fill();

  // Controls + cargo condition.
  card(ctx, 22, view.h - 104, 470, 84);
  ctx.fillStyle = "#fff"; ctx.font = `800 19px ${FONT}`;
  const modeWord = { foot: "ON FOOT", motor: "MOTOR", boat: "BOAT SS RP1" }[s.player.mode];
  ctx.fillText(`${modeWord} · WASD/arrows drive · hold mouse to steer`, 42, view.h - 70);
  ctx.fillStyle = "#8ecae6"; ctx.font = `700 18px ${FONT}`;
  ctx.fillText("E mount/dismount · Shift boost · wheel zoom · M map ping", 42, view.h - 42);
  if (s.task === 0 && !s.ended) bar(ctx, 42, view.h - 128, 300, s.egg / 100, "#ffd60a", `EGG ${Math.round(s.egg)}%`);
  if (s.task === 1 && !s.ended) bar(ctx, 42, view.h - 128, 300, Math.max(0, s.melt / DELIVERIES[1].meltSeconds), "#8ecae6", `ICE ${Math.ceil(s.melt)}s`);
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = "rgba(10,18,38,0.82)"; rr(ctx, x - 14, y - 26, w + 150, 40, 12); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `900 19px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText(label, x, y + 2);
  ctx.fillStyle = "#343a40"; rr(ctx, x + 104, y - 14, w, 15, 7); ctx.fill();
  ctx.fillStyle = color; rr(ctx, x + 104, y - 14, Math.max(4, w * frac), 15, 7); ctx.fill();
}

function drawMinimap(ctx, view, s) {
  const w = 252, h = 168, x = view.w - w - 22, y = 20;
  card(ctx, x, y, w, h);
  const mx = (wx) => x + 10 + (wx / WORLD.w) * (w - 20);
  const my = (wy) => y + 10 + (wy / WORLD.h) * (h - 20);
  for (const isl of ISLANDS) {
    ctx.fillStyle = "#58b368";
    ctx.beginPath();
    ctx.ellipse(mx(isl.x), my(isl.y), isl.rx / WORLD.w * (w - 20), isl.ry / WORLD.h * (h - 20), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(mx(BRIDGE.x1), my(BRIDGE.y1)); ctx.lineTo(mx(BRIDGE.x2), my(BRIDGE.y2)); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.fillRect(mx(RECEIPT_TOWER.x) - 3, my(RECEIPT_TOWER.y) - 9, 6, 12);
  const t = DELIVERIES[s.task].to;
  ctx.fillStyle = "#ff5964"; ctx.beginPath(); ctx.arc(mx(t.x), my(t.y), 7 + Math.sin(s.time * 5) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.strokeStyle = "#14213d"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(mx(s.player.x), my(s.player.y), 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd60a"; ctx.font = `900 15px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText("2 ISLANDS · 1 BRIDGE", x + 14, y + h - 12);
}

function drawBanner(ctx, view, text) {
  ctx.fillStyle = "rgba(10,18,38,0.88)";
  const w = Math.min(920, 60 + text.length * 19);
  rr(ctx, (view.w - w) / 2, 176, w, 76, 20); ctx.fill();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 3; rr(ctx, (view.w - w) / 2, 176, w, 76, 20); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `900 31px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText(text, view.w / 2, 225);
}

function drawEnding(ctx, view, s) {
  ctx.fillStyle = "rgba(8,14,32,0.55)"; ctx.fillRect(0, 0, view.w, view.h);
  const w = 780, h = 400, x = (view.w - w) / 2, y = (view.h - h) / 2;
  card(ctx, x, y, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd60a"; ctx.font = `900 26px ${FONT}`;
  ctx.fillText("3 DELIVERIES · 2 ISLANDS · 1 EGG (INTACT)", view.w / 2, y + 62);
  ctx.fillStyle = "#fff"; ctx.font = `900 74px ${FONT}`;
  ctx.fillText("Delivered.", view.w / 2, y + 148);
  ctx.font = `900 52px ${FONT}`; ctx.fillStyle = "#8ecae6";
  ctx.fillText("Tip received: ", view.w / 2 - 120, y + 222);
  ctx.fillStyle = "#ff5964"; ctx.textAlign = "left";
  ctx.fillText("Rp1.", view.w / 2 + 168, y + 222);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffd60a"; ctx.font = `900 46px ${FONT}`;
  ctx.fillText("Rating: ★★★★★", view.w / 2, y + 292);
  ctx.fillStyle = "#e9ecef"; ctx.font = `700 22px ${FONT}`;
  ctx.fillText(`Time ${Math.floor(s.elapsed / 60)}:${String(Math.floor(s.elapsed % 60)).padStart(2, "0")} · Egg ${Math.round(s.egg)}% · Fuel left ${Math.ceil(s.fuel)}%`, view.w / 2, y + 336);
  ctx.fillStyle = "#0fa3a3"; rr(ctx, view.w / 2 - 150, y + h - 72, 300, 56, 28); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `900 25px ${FONT}`;
  ctx.fillText("▶ PLAY AGAIN (R)", view.w / 2, y + h - 35);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
