// Mouse Run: all drawing.

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
const rgb = (c) => "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";

// Outline for the mouse and traps so they stand out from the scenery:
// dark by day, light at night.
function outlineColor() {
  return rgb(mix([30, 28, 40], [235, 235, 245], nightness));
}

// Soft shadow on the path under something standing on / above the ground.
function drawGroundShadow(cx, halfW, scale) {
  ctx.fillStyle = "rgba(0,0,0," + (0.28 * scale) + ")";
  ctx.beginPath(); ctx.ellipse(cx, GROUND + 3, halfW * scale, 4 * scale, 0, 0, Math.PI * 2); ctx.fill();
}

// ---------- Scenery ----------
function drawSky() {
  const top = mix([135, 200, 240], [18, 20, 50], nightness);
  const bot = mix([220, 240, 250], [50, 55, 95], nightness);
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, rgb(top));
  g.addColorStop(1, rgb(bot));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Sun fades into the moon
  ctx.globalAlpha = 1 - nightness;
  ctx.fillStyle = "#ffd84a";
  ctx.beginPath(); ctx.arc(600, 62, 24, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = nightness;
  ctx.fillStyle = "#eef0f5";
  ctx.beginPath(); ctx.arc(600, 62, 20, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  if (nightness > 0.05) {
    ctx.globalAlpha = nightness;
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 24; i++) {
      ctx.fillRect((i * 97) % W, 10 + ((i * 53) % 110), 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawFarm() {
  // Distant hills, slow parallax
  const hill = mix([150, 195, 130], [30, 45, 55], nightness);
  ctx.fillStyle = rgb(hill);
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 10) {
    ctx.lineTo(x, GROUND - 40 - Math.sin((x + worldX * 0.15) / 70) * 18 - Math.sin((x + worldX * 0.15) / 29) * 5);
  }
  ctx.lineTo(W, GROUND);
  ctx.fill();

  // Fence posts and rails, medium parallax
  const wood = mix([140, 100, 60], [50, 40, 35], nightness);
  ctx.fillStyle = rgb(wood);
  const off = mod(worldX * 0.5, 60);
  ctx.fillRect(0, GROUND - 26, W, 3);
  ctx.fillRect(0, GROUND - 14, W, 3);
  for (let x = -off; x < W; x += 60) ctx.fillRect(x, GROUND - 34, 6, 34);

  // A red barn, very slow parallax, repeating every 900px
  const bx = mod(300 - worldX * 0.25, 900) - 150;
  ctx.fillStyle = rgb(mix([170, 50, 45], [60, 25, 30], nightness));
  ctx.fillRect(bx, GROUND - 78, 90, 60);
  ctx.beginPath();
  ctx.moveTo(bx - 6, GROUND - 78); ctx.lineTo(bx + 45, GROUND - 108); ctx.lineTo(bx + 96, GROUND - 78);
  ctx.fill();
  ctx.fillStyle = rgb(mix([240, 235, 220], [110, 105, 100], nightness));
  ctx.fillRect(bx + 33, GROUND - 48, 24, 30);

  // The path the mouse runs on
  ctx.fillStyle = rgb(mix([120, 170, 80], [25, 55, 45], nightness));
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = rgb(mix([175, 140, 95], [70, 60, 50], nightness));
  ctx.fillRect(0, GROUND + 6, W, H - GROUND - 6);
  ctx.fillStyle = rgb(mix([150, 118, 80], [55, 48, 40], nightness));
  const po = mod(worldX, 40);
  for (let x = -po; x < W; x += 40) ctx.fillRect(x + 8, GROUND + 18 + ((x / 40) & 1) * 10, 10, 3);
}

// ---------- Sprites ----------
function drawMouse() {
  const x = mouse.x, y = mouse.y;
  const run = mouse.onGround && !gameOver && started;
  const bob = run ? Math.abs(Math.sin(mouse.frame)) * 2 : 0;
  const outline = outlineColor();
  // Shadow on the path: shrinks and fades while the mouse is in the air
  drawGroundShadow(x + 2, 20, clamp(1 - (GROUND - y) / 160, 0.35, 1));
  ctx.save();
  ctx.translate(x, y - bob);
  if (!mouse.onGround && !gameOver) ctx.rotate(clamp(mouse.vy / 40, -0.3, 0.3));

  // tail (a thicker outline line underneath, then the pink tail on top)
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-14, -9);
  ctx.quadraticCurveTo(-24, -4 + Math.sin(mouse.frame * 2) * 4, -30, -14);
  ctx.strokeStyle = outline; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = "#e8a0a8"; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineCap = "butt";

  // legs
  ctx.fillStyle = "#8a8a94";
  ctx.strokeStyle = outline; ctx.lineWidth = 1.5;
  const s = run ? Math.sin(mouse.frame * 2) * 5 : 3;
  ctx.fillRect(-8 + s, -4, 5, 4); ctx.strokeRect(-8 + s, -4, 5, 4);
  ctx.fillRect(6 - s, -4, 5, 4); ctx.strokeRect(6 - s, -4, 5, 4);

  // Outline pass for body, head and ear: one thick stroke, then the fills cover the inner half
  ctx.beginPath();
  ctx.ellipse(0, -11, 16, 10, 0, 0, Math.PI * 2);
  ctx.moveTo(22, -13); ctx.ellipse(14, -13, 8, 7, 0, 0, Math.PI * 2);
  ctx.moveTo(15, -21); ctx.arc(10, -21, 5, 0, Math.PI * 2);
  ctx.strokeStyle = outline; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();

  // body
  ctx.fillStyle = "#a9a9b4";
  ctx.beginPath(); ctx.ellipse(0, -11, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.beginPath(); ctx.ellipse(14, -13, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
  // ear
  ctx.fillStyle = "#e8a0a8";
  ctx.beginPath(); ctx.arc(10, -21, 5, 0, Math.PI * 2); ctx.fill();
  // nose
  ctx.fillStyle = "#d86a7a";
  ctx.beginPath(); ctx.arc(21, -12, 2, 0, Math.PI * 2); ctx.fill();
  // eye
  if (gameOver) {
    ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(14, -17); ctx.lineTo(18, -13); ctx.moveTo(18, -17); ctx.lineTo(14, -13); ctx.stroke();
  } else {
    ctx.fillStyle = "#222";
    ctx.beginPath(); ctx.arc(16, -15, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  // mouth: chews while nibbling
  if (mouse.nibble > 0) {
    ctx.fillStyle = "#6a2a35";
    const open = 1 + Math.abs(Math.sin(mouse.chomp * 0.7)) * 2.5;
    ctx.fillRect(17, -9, 5, open);
  }
  ctx.restore();
}

function drawTrap(o) {
  const outline = outlineColor();
  drawGroundShadow(o.x + o.w / 2, o.w / 2 + 4, 1);
  ctx.fillStyle = "#c9985a";                       // wooden base
  ctx.fillRect(o.x, o.y + 8, o.w, 10);
  ctx.fillStyle = "#8a6330";
  ctx.fillRect(o.x, o.y + 16, o.w, 2);
  ctx.strokeStyle = outline; ctx.lineWidth = 2;    // outline round the base
  ctx.strokeRect(o.x, o.y + 8, o.w, 10);
  // sprung bar: a thicker dark line underneath, then the grey bar on top
  ctx.beginPath(); ctx.moveTo(o.x + 6, o.y + 9); ctx.lineTo(o.x + 6, o.y + 1);
  ctx.lineTo(o.x + o.w - 8, o.y + 1); ctx.lineTo(o.x + o.w - 8, o.y + 9);
  ctx.strokeStyle = outline; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = "#b5b5b5"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#d33";                          // bait / trigger
  ctx.fillRect(o.x + o.w - 14, o.y + 6, 6, 4);
}

function drawCheese(o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.fillStyle = "#ffcf33";
  ctx.beginPath(); ctx.moveTo(0, o.h); ctx.lineTo(0, 8); ctx.lineTo(o.w, 0); ctx.lineTo(o.w, o.h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e5a91a";
  ctx.beginPath(); ctx.arc(9, 17, 3.5, 0, Math.PI * 2); ctx.arc(22, 11, 3, 0, Math.PI * 2); ctx.arc(26, 20, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Hint: sparkle above cheese the mouse is close enough to eat
  const front = mouse.x + 18;
  if (o.x - front <= EAT_REACH && o.x > front - 10) {
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText("EAT!", o.x + o.w / 2, o.y - 6);
  }
}
