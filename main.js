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

// Full screen button. Android and iPad can go full screen from a button. iPhone Safari can't
// for web pages, so the button stays hidden there (use Share > Add to Home Screen instead;
// see manifest.webmanifest).
function setupFullscreen() {
  const btn = document.getElementById("fs");
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const allowed = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  const installed = window.matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches
    || navigator.standalone;
  if (!btn || !request || !exit || !allowed || installed) return;

  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const sync = () => { btn.textContent = isFull() ? "EXIT" : "FULL"; };
  btn.hidden = false;
  sync();
  btn.addEventListener("click", () => {
    if (isFull()) { exit.call(document); return; }
    // (No screen-orientation lock: a locked screen could never turn to portrait, and then
    // the "leave full screen in portrait" below would never run.)
    try { request.call(root); } catch (err) { /* not allowed right now */ }
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);

  // Turning the device to portrait leaves full screen (the game is paused there anyway)
  // Listens to several events because browsers differ in which ones fire while in full screen.
  const portrait = window.matchMedia("(orientation: portrait)");
  const onTurn = () => {
    if ((portrait.matches || window.innerHeight > window.innerWidth) && isFull()) exit.call(document);
  };
  if (portrait.addEventListener) portrait.addEventListener("change", onTurn);
  else if (portrait.addListener) portrait.addListener(onTurn);
  window.addEventListener("resize", onTurn);
  window.addEventListener("orientationchange", onTurn);
}
if (isTouch) setupFullscreen();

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
