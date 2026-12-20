// Mouse Run: spawning obstacles, hit boxes and the per-frame update.

// ---------- Obstacles ----------
// Traps, cheese and feet scroll with the world (x = left edge, y = top).
// Kites fly under their own power (x, y = centre) and are not scrolled.
function makeTrap(x) {
  return { type: "trap", x, y: GROUND - 18, w: 36, h: 18 };
}

function makeCheese(x, air) {
  return { type: "cheese", x, y: air ? GROUND - 120 : GROUND - 28, w: 34, h: 26, air };
}

// Is there room for a boot to land at x? Traps and cheese scroll left while the warning
// shows, so check where they will be at landing time. Only one boot at a time.
function footAreaClear(x) {
  const landT = FOOT_WARN + FOOT_FALL;
  for (const o of obstacles) {
    if (o.type === "foot") return false;
    if (o.type !== "trap" && o.type !== "cheese") continue;
    const ox = o.x - speed * landT;
    if (ox + o.w > x - FOOT_CLEAR && ox < x + FOOT_W + FOOT_CLEAR) return false;
  }
  return true;
}

// Boots stay put on the screen (they do not scroll): the shadow shows where one will land.
// A boot is aimed right over the mouse at the moment it appears and does not follow after that
// (see updateFoot), so it lands on you unless you move. Returns null if there is no safe place
// for one right now.
function footXFor(mouseX) {
  // Centre the boot's hit box on the mouse's hit box
  return clamp(mouseX + 2 - FOOT_W / 2, 0, W - FOOT_W);
}

function makeFoot() {
  const x = footXFor(mouse.x);
  if (!footAreaClear(x)) return null;
  return { type: "foot", x, y: 0, w: FOOT_W, h: FOOT_H, on: true, t: 0, landed: false };
}

function makeKite() {
  return { type: "kite", x: W + 40, y: 50, w: 0, h: 0, state: "in", t: 0, tx: 0, hx: 0, sx: 0, sy: 0 };
}

// Where the bottom of a boot is, and which phase of the stomp it is in
function footPhase(o) {
  if (!o.on) return "idle";
  if (o.t < FOOT_WARN) return "warn";
  if (o.t < FOOT_WARN + FOOT_FALL) return "fall";
  if (o.t < FOOT_WARN + FOOT_FALL + FOOT_DOWN) return "down";
  if (o.t < FOOT_WARN + FOOT_FALL + FOOT_DOWN + FOOT_RISE) return "rise";
  return "done";
}

function footBottom(o) {
  const OFF = -20;
  switch (footPhase(o)) {
    case "warn": {
      // The sole creeps down into view at the top of the screen and wobbles
      const p = o.t / FOOT_WARN;
      return OFF + (FOOT_HANG - OFF) * p + Math.sin(o.t * 0.6) * 2 * p;
    }
    case "fall": return FOOT_HANG + (GROUND - FOOT_HANG) * ((o.t - FOOT_WARN) / FOOT_FALL);
    case "down": return GROUND;
    case "rise": {
      const p = (o.t - FOOT_WARN - FOOT_FALL - FOOT_DOWN) / FOOT_RISE;
      return GROUND + (OFF - GROUND) * p;
    }
    default: return OFF;
  }
}

function spawnTraps(x) {
  const count = score > 400 && Math.random() < 0.35 ? 3 : (Math.random() < 0.4 ? 2 : 1);
  let tx = x;
  for (let i = 0; i < count; i++) {
    obstacles.push(makeTrap(tx));
    tx += 36 + 4 + Math.random() * 8;                // packed tightly so a whole group fits in one jump
  }
}

function spawnEvent() {
  const x = W + 20;
  const before = obstacles.length;
  const roll = Math.random();
  const canFoot = score > 150;
  const canKite = score > 300 && !obstacles.some(o => o.type === "kite");

  if (roll < 0.45 || (!canFoot && !canKite)) spawnTraps(x);
  else if (roll < 0.75 && canFoot) {
    const f = makeFoot();
    if (f) obstacles.push(f); else spawnTraps(x);       // no safe landing spot: a trap instead
  }
  else if (canKite) obstacles.push(makeKite());
  else spawnTraps(x);

  // Space events by the width of what was spawned plus a gap that grows with speed.
  // Boots and kites need extra room because you have to wait for them.
  let right = x;
  for (const o of obstacles.slice(before)) right = Math.max(right, o.x + o.w);
  const last = obstacles[obstacles.length - 1];
  const extra = last && (last.type === "foot" || last.type === "kite") ? 160 : 0;
  distanceToNext = (right - x) + 260 + extra + speed * 20 + Math.random() * 200;
}

function spawnCheese() {
  // Wait if something is about to appear next to where the cheese would be
  if (obstacles.some(o => o.type !== "kite" && o.x > W - 260)) { cheeseTimer = 30; return; }
  obstacles.push(makeCheese(W + 20, Math.random() < 0.5));
  cheeseSpawned++;
  cheeseTimer = 900 + Math.random() * 600;           // next one in 15 to 25 seconds
  distanceToNext = Math.max(distanceToNext, 340 + speed * 18);
}

// ---------- Hit boxes ----------
// Returns a list of {x1, y1, x2, y2}. Boxes are a little smaller than the sprites.
function boxesOf(o) {
  switch (o.type) {
    case "trap":
      return [{ x1: o.x + 4, y1: o.y + 6, x2: o.x + o.w - 4, y2: o.y + o.h }];
    case "cheese":
      return [{ x1: o.x + 4, y1: o.y + 4, x2: o.x + o.w - 4, y2: o.y + o.h }];
    case "foot": {
      // A boot hurts while it falls and on the frame it lands (that is the stomp). Once it has
      // landed it is only a wall (see footWall), so walking into it does not kill you.
      const ph = footPhase(o);
      if (ph !== "fall" && !(ph === "down" && !o.landed)) return [];
      const b = footBottom(o);
      return [{ x1: o.x + 10, y1: b - o.h, x2: o.x + o.w - 10, y2: b }];
    }
    case "kite":
      return [{ x1: o.x - 20, y1: o.y - 10, x2: o.x + 20, y2: o.y + 10 }];
  }
  return [];
}

// A boot that has landed (or is lifting off again) is solid but harmless: the mouse just can't
// run through it. Returns its box, or null if the boot is not solid right now.
function footWall(o) {
  const ph = footPhase(o);
  if (!(ph === "down" && o.landed) && ph !== "rise") return null;
  const b = footBottom(o);
  return { x1: o.x + 10, y1: b - o.h, x2: o.x + o.w - 10, y2: b };
}

function mouseBox() {
  return { x1: mouse.x - 14, y1: mouse.y - 22, x2: mouse.x + 18, y2: mouse.y };
}

function overlaps(a, b) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}
