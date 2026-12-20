// Mouse Run: the per-frame update (dt is measured in "60fps frames").

const KITE_DIVE = 22;             // frames a dive takes
const KITE_FREEZE = 14;           // the target stops following the mouse this long before the dive

function endGame() {
  gameOver = true;
  gameOverAt = performance.now();
  mouse.vy = -6;                  // little hop before the mouse drops
  mouse.onGround = false;
  const s = Math.floor(score);
  if (s > highScore) {
    highScore = s;
    localStorage.setItem("mouseHighScore", String(highScore));
  }
}

function updateKite(k, dt) {
  k.t += dt;
  if (k.state === "in") {
    k.x -= (speed + 2.5) * dt;
    k.y = 50 + Math.sin(k.t / 9) * 8;
    if (k.x < mouse.x + 190) { k.state = "lock"; k.t = 0; k.tx = mouse.x; }
  } else if (k.state === "lock") {
    k.y = 50 + Math.sin(k.t / 9) * 6;
    k.x += (mouse.x + 130 - k.x) * 0.08 * dt;
    if (k.t < KITE_LOCK - KITE_FREEZE) k.tx = mouse.x;
    if (k.t >= KITE_LOCK) { k.state = "dive"; k.t = 0; k.sx = k.x; k.sy = k.y; }
  } else if (k.state === "dive") {
    const p = Math.min(1, k.t / KITE_DIVE);
    k.x = k.sx + (k.tx - k.sx) * p;
    k.y = k.sy + (GROUND - 12 - k.sy) * p * p;
    if (p >= 1) { k.state = "up"; k.t = 0; }
  } else {
    k.x -= (speed + 3) * dt;
    k.y -= 8 * dt;
    if (k.y < -40 || k.x < -60) k.done = true;
  }
}

// A boot tracks the mouse while it warns, then freezes for the last FOOT_FREEZE frames
// (like the kite), so you can still run out from under it.
function updateFoot(f, dt) {
  f.t += dt;
  if (f.t < FOOT_WARN - FOOT_FREEZE) f.x = footXFor(mouse.x);
}

// Eats the nearest cheese that is in reach. Returns true if there was one.
function tryEat() {
  const front = mouse.x + 18;
  let best = null;
  for (const o of obstacles) {
    if (o.type !== "cheese") continue;
    const inReach = o.x - front <= EAT_REACH && o.x + o.w > mouse.x - 10;
    const level = Math.abs((o.y + o.h / 2) - (mouse.y - 11)) < EAT_LEVEL;
    if (inReach && level && (!best || o.x < best.x)) best = o;
  }
  if (!best) return false;
  obstacles.splice(obstacles.indexOf(best), 1);
  score += CHEESE_POINTS;
  cheeseEaten++;
  mouse.nibble = NIBBLE_FRAMES;
  mouse.chomp = 0;
  popups.push({ x: best.x + 10, y: best.y - 6, t: 0 });
  return true;
}

function update(dt) {
  mouse.frame += dt * 0.3 * (speed / START_SPEED);
  for (const p of popups) { p.t += dt; p.y -= 0.8 * dt; }
  popups = popups.filter(p => p.t < 60);

  if (!started) {
    worldX += START_SPEED * dt * 0.5;                 // gentle idle scroll
    return;
  }

  if (gameOver) {
    // Knocked out: the mouse tumbles to the ground and stays there
    mouse.vy += GRAVITY * dt;
    mouse.y += mouse.vy * dt;
    if (mouse.y > GROUND) { mouse.y = GROUND; mouse.vy = 0; }
    return;
  }

  speed = Math.min(MAX_SPEED, speed + 0.0015 * dt);
  score += speed * dt * 0.1;
  worldX += speed * dt;

  // ----- Sideways movement -----
  let dirX = touch.dx;
  if (LEFT_KEYS.some(k => keys[k])) dirX -= 1;
  if (RIGHT_KEYS.some(k => keys[k])) dirX += 1;
  mouse.x = clamp(mouse.x + clamp(dirX, -1, 1) * MOUSE_SPEED * dt, MOUSE_MIN_X, MOUSE_MAX_X);

  // ----- Jumping (a press is remembered for a few frames) -----
  if (jumpBuffer > 0) jumpBuffer -= dt;
  const jumpHeld = JUMP_KEYS.some(k => keys[k]) || touch.jumpHeld;
  if (jumpBuffer > 0 && mouse.onGround && mouse.nibble <= 0) {
    mouse.vy = JUMP_V;
    mouse.onGround = false;
    jumpBuffer = 0;
  }
  if (!mouse.onGround) {
    // Letting go early gives a shorter hop
    mouse.vy += (jumpHeld || mouse.vy > 0 ? GRAVITY : GRAVITY * 1.8) * dt;
    mouse.y += mouse.vy * dt;
    if (mouse.y >= GROUND) { mouse.y = GROUND; mouse.vy = 0; mouse.onGround = true; }
  }

  // ----- Eating -----
  mouse.nibble = Math.max(0, mouse.nibble - dt);
  mouse.cooldown = Math.max(0, mouse.cooldown - dt);
  if (mouse.nibble > 0) mouse.chomp += dt;
  if (eatQueued) {
    eatQueued = false;
    if (mouse.nibble <= 0 && mouse.cooldown <= 0) eatBuffer = EAT_BUFFER;
  }
  // A press is remembered for a few frames: it eats as soon as cheese is in reach (and at the
  // right height), so the timing doesn't have to be exact. Only a press that finds no cheese
  // at all costs a short cooldown, so you can't just mash the button.
  if (eatBuffer > 0) {
    if (tryEat()) {
      eatBuffer = 0;
    } else {
      eatBuffer -= dt;
      if (eatBuffer <= 0) { eatBuffer = 0; mouse.cooldown = EAT_COOLDOWN; }
    }
  }

  // ----- Obstacles -----
  distanceToNext -= speed * dt;
  if (distanceToNext <= 0) spawnEvent();
  cheeseTimer -= dt;
  if (cheeseTimer <= 0) spawnCheese();

  for (const o of obstacles) {
    if (o.type === "trap" || o.type === "cheese") o.x -= speed * dt;
    else if (o.type === "foot") updateFoot(o, dt);
    else if (o.type === "kite") updateKite(o, dt);
  }
  obstacles = obstacles.filter(o => {
    if (o.type === "foot") return footPhase(o) !== "done";
    if (o.type === "kite") return !o.done;
    return o.x + o.w > -10;
  });

  // Day / night cycle every 700 points
  const nightTarget = Math.floor(score / 700) % 2 === 1 ? 1 : 0;
  nightness += (nightTarget - nightness) * 0.02 * dt;

  // ----- Collision -----
  const mb = mouseBox();
  for (const o of obstacles) {
    for (const b of boxesOf(o)) {
      if (overlaps(mb, b)) { endGame(); return; }
    }
  }

  // A boot that has just landed has had its one chance to squash the mouse; from now on it is a
  // wall: the mouse is stopped by it instead of being killed.
  for (const o of obstacles) {
    if (o.type === "foot" && footPhase(o) === "down") o.landed = true;
  }
  resolveFootWalls();
}

// Slide the mouse out of any solid boot, to whichever side is closer (and still inside the window)
function resolveFootWalls() {
  for (const o of obstacles) {
    if (o.type !== "foot") continue;
    const wall = footWall(o);
    if (!wall) continue;
    const mb = mouseBox();
    if (!overlaps(mb, wall)) continue;
    const toLeft = mb.x2 - wall.x1;               // how far to move left to be clear
    const toRight = wall.x2 - mb.x1;              // how far to move right to be clear
    const leftX = mouse.x - toLeft, rightX = mouse.x + toRight;
    const goLeft = toLeft <= toRight ? leftX >= MOUSE_MIN_X : rightX > MOUSE_MAX_X;
    mouse.x = clamp(goLeft ? leftX : rightX, MOUSE_MIN_X, MOUSE_MAX_X);
  }
}
