// Mouse Run: on-screen touch buttons and the main loop.

// Each button tracks its own finger, so you can hold "right" and tap "jump" together.
function bindButton(id, onDown, onUp) {
  const el = document.getElementById(id);
  if (!el) return;
  let pid = null;
  const release = () => { if (pid !== null) { pid = null; el.classList.remove("down"); onUp(); } };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (pid !== null) return;
    pid = e.pointerId;
    try { el.setPointerCapture(pid); } catch (err) { /* capture is only a convenience */ }
    el.classList.add("down");
    if (gameOver) restartIfReady(); else started = true;
    onDown();
  });
  const end = (e) => { if (e.pointerId === pid) release(); };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  window.addEventListener("blur", release);
}

let leftHeld = false, rightHeld = false;
const syncDx = () => { touch.dx = (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0); };

if (isTouch) {
  bindButton("bLeft",  () => { leftHeld = true;  syncDx(); }, () => { leftHeld = false;  syncDx(); });
  bindButton("bRight", () => { rightHeld = true; syncDx(); }, () => { rightHeld = false; syncDx(); });
  bindButton("bJump",  () => { jumpBuffer = JUMP_BUFFER; touch.jumpHeld = true; }, () => { touch.jumpHeld = false; });
  bindButton("bEat",   () => { eatQueued = true; }, () => {});

  // Swap sides (remembered for next time)
  const swapBtn = document.getElementById("swap");
  const applySide = (swapped) => document.body.classList.toggle("swap", swapped);
  applySide(localStorage.getItem("mouseControlsSide") === "swapped");
  swapBtn.addEventListener("click", () => {
    const swapped = !document.body.classList.contains("swap");
    applySide(swapped);
    localStorage.setItem("mouseControlsSide", swapped ? "swapped" : "normal");
  });

  // Stop iOS pinch-zoom and double-tap zoom
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("dblclick", (e) => e.preventDefault());
}

// Clear held keys when the window loses focus so the mouse doesn't keep running sideways
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

// The game is paused while a touch device is held in portrait (the page shows a rotate hint)
const portraitQuery = window.matchMedia("(orientation: portrait)");
const isPaused = () => isTouch && portraitQuery.matches;

function loop(t) {
  if (!lastTime) lastTime = t;
  const dt = Math.min((t - lastTime) / (1000 / 60), 3);     // clamp after tab switches
  lastTime = t;
  if (!isPaused()) update(dt);
  render();
  requestAnimationFrame(loop);
}

reset();
requestAnimationFrame(loop);
