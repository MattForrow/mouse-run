// Mouse Run: boots, kites, the HUD and the main render function.

function drawFoot(o) {
  const ph = footPhase(o);
  const cx = o.x + o.w / 2;
  if (ph === "warn") {
    // A big dark shadow from the very first frame, with an orange outline that pulses
    // faster as the boot gets closer. The sole also hangs at the top of the screen.
    const p = o.t / FOOT_WARN;
    const pulse = 0.5 + 0.5 * Math.sin(o.t * (0.25 + 0.45 * p));
    ctx.fillStyle = "rgba(0,0,0," + (0.35 + 0.25 * p) + ")";
    ctx.beginPath();
    ctx.ellipse(cx, GROUND + 5, o.w / 2 + 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Orange while it follows the mouse, red once it has locked on and will not move any more
    const locked = o.t >= FOOT_WARN - FOOT_FREEZE;
    ctx.strokeStyle = (locked ? "rgba(220,30,30," : "rgba(255,110,20,") + (0.45 + 0.55 * pulse) + ")";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (ph === "idle" || ph === "done") return;

  const b = footBottom(o);
  if (ph === "down") {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath(); ctx.ellipse(cx, GROUND + 4, o.w / 2 + 8, 8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Trouser leg
  ctx.fillStyle = "#3b5a8c";
  ctx.fillRect(o.x + 16, b - o.h, o.w - 32, o.h - 34);
  ctx.fillStyle = "#2f4a75";
  ctx.fillRect(o.x + 16, b - o.h, 6, o.h - 34);
  // Boot: shaft, then a toe that sticks out to the left
  ctx.fillStyle = "#5a3a1c";
  ctx.fillRect(o.x + 14, b - 36, o.w - 28, 22);
  ctx.beginPath();
  ctx.moveTo(o.x + 14, b - 20);
  ctx.lineTo(o.x + 2, b - 14);
  ctx.quadraticCurveTo(o.x - 4, b - 4, o.x + 4, b);
  ctx.lineTo(o.x + o.w - 8, b);
  ctx.lineTo(o.x + o.w - 14, b - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2a1a0c";                         // sole
  ctx.fillRect(o.x + 2, b - 5, o.w - 10, 5);
}

function drawKite(o) {
  // Warning marker on the path while it is locking on
  if (o.state === "lock" || o.state === "dive") {
    const blink = o.state === "lock" ? (Math.floor(o.t / 5) % 2 === 0 ? 0.5 : 0.2) : 0.6;
    ctx.fillStyle = "rgba(220,30,30," + blink + ")";
    ctx.beginPath(); ctx.ellipse(o.tx + 2, GROUND + 4, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(220,30,30," + blink + ")";
    ctx.fillRect(o.tx, GROUND - 4, 4, 4);
  }

  ctx.save();
  ctx.translate(o.x, o.y);
  if (o.state === "dive") ctx.rotate(0.9);
  if (o.state === "up") ctx.rotate(-0.5);
  const flap = Math.sin(o.t * 0.6) * 8;
  // wings
  ctx.fillStyle = "#c0392b";
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-22, -14 - flap); ctx.lineTo(-30, -2 - flap); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(22, -14 - flap); ctx.lineTo(30, -2 - flap); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
  // forked tail
  ctx.fillStyle = "#e0663a";
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-8, 24); ctx.lineTo(0, 18); ctx.lineTo(8, 24); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = "#b8321f";
  ctx.beginPath(); ctx.ellipse(0, 0, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
  // pale head
  ctx.fillStyle = "#d9c9b8";
  ctx.beginPath(); ctx.arc(0, -11, 5, 0, Math.PI * 2); ctx.fill();
  // beak
  ctx.fillStyle = "#f2b630";
  ctx.beginPath(); ctx.moveTo(-3, -11); ctx.lineTo(0, -4); ctx.lineTo(3, -11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.fillRect(-3, -13, 2, 2); ctx.fillRect(1, -13, 2, 2);
  ctx.restore();
}

// ---------- Main render ----------
function render() {
  drawSky();
  drawFarm();

  for (const o of obstacles) {
    if (o.type === "trap") drawTrap(o);
    else if (o.type === "cheese") drawCheese(o);
  }
  drawMouse();
  for (const o of obstacles) {
    if (o.type === "foot") drawFoot(o);
    else if (o.type === "kite") drawKite(o);
  }

  // +1000 popups
  ctx.textAlign = "center";
  ctx.font = "bold 20px 'Courier New', monospace";
  for (const p of popups) {
    ctx.globalAlpha = 1 - p.t / 60;
    ctx.fillStyle = "#fff"; ctx.fillText("+" + CHEESE_POINTS, p.x + 1, p.y + 1);
    ctx.fillStyle = "#e8a000"; ctx.fillText("+" + CHEESE_POINTS, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // HUD
  ctx.fillStyle = nightness > 0.5 ? "#fff" : "#222";
  ctx.font = "bold 18px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText("HI " + String(highScore).padStart(5, "0") + "  " + String(Math.floor(score)).padStart(5, "0"), W - 12, 28);
  ctx.textAlign = "left";
  ctx.font = "14px 'Courier New', monospace";
  ctx.fillText("Cheese: " + cheeseEaten, 12, 24);

  ctx.textAlign = "center";
  ctx.fillStyle = nightness > 0.5 ? "#fff" : "#222";
  if (!started) {
    ctx.font = "bold 22px 'Courier New', monospace";
    ctx.fillText(isTouch ? "Press Jump to start" : "Press an arrow key to start", W / 2, 90);
    ctx.font = "14px 'Courier New', monospace";
    ctx.fillText("Jump traps and dodge boots and kites. Eat cheese for +1000!", W / 2, 115);
  }
  if (gameOver) {
    ctx.font = "bold 36px 'Courier New', monospace";
    ctx.fillText("GAME OVER", W / 2, 110);
    ctx.font = "16px 'Courier New', monospace";
    ctx.fillText(isTouch ? "Tap the screen to restart" : "Press SPACE, R or tap to restart", W / 2, 140);
  }
}
