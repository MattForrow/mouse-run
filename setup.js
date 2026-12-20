// Mouse Run: constants, state and input.
// The game is split over plain script files that share one global scope.
// index.html loads them in this order: setup, world (spawning), update, draw, main (touch + loop).

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const GROUND = 252;               // y of the top of the path the mouse runs on
const MOUSE_MIN_X = 40;           // how far back / forward the mouse can run in the window
const MOUSE_MAX_X = 560;
const MOUSE_SPEED = 4;            // sideways px per frame
const GRAVITY = 0.62;
const JUMP_V = -11.8;
const JUMP_BUFFER = 7;            // frames a jump press is remembered, so early presses still work
const START_SPEED = 5;
const MAX_SPEED = 11;
const EAT_REACH = 100;            // cheese this close in front of the mouse can be eaten
const EAT_LEVEL = 60;             // how far above / below the mouse's middle the cheese can be and still be eaten
const EAT_BUFFER = 18;            // an early press is remembered this many frames and eats as soon as cheese is in reach
const EAT_COOLDOWN = 20;          // frames before you can try again after a press that found no cheese
const NIBBLE_FRAMES = 20;         // chewing time: no jumping
const CHEESE_POINTS = 1000;
const FOOT_W = 74;
const FOOT_H = 150;
const FOOT_WARN = 80, FOOT_FALL = 7, FOOT_DOWN = 34, FOOT_RISE = 26;   // stomp phases, in frames
const FOOT_HANG = 30;             // how low the sole hangs at the top of the screen while the warning shows
const FOOT_CLEAR = 150;           // a boot only lands where no trap or cheese is within this many px
const FOOT_FREEZE = 30;           // a boot follows the mouse, then stops this many frames before it lands
const KITE_LOCK = 40;             // frames the kite hovers over its target before diving

// ---------- State ----------
const mouse = { x: 110, y: GROUND, vy: 0, onGround: true, air: 0, frame: 0, nibble: 0, cooldown: 0, chomp: 0 };
let obstacles = [];               // traps, cheese, feet and kites
let popups = [];                  // floating "+1000" texts
let speed, score, distanceToNext, cheeseTimer, cheeseSpawned, cheeseEaten;
let gameOver, lastTime, nightness, worldX;
let started = false;
let gameOverAt = 0;
let jumpBuffer = 0;
let eatQueued = false;
let eatBuffer = 0;                // frames left on a remembered EAT press
let highScore = Number(localStorage.getItem("mouseHighScore") || 0);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (a, n) => ((a % n) + n) % n;

function reset() {
  obstacles = [];
  popups = [];
  speed = START_SPEED;
  score = 0;
  distanceToNext = 420;
  cheeseTimer = 420;              // the first cheese comes after about 7 seconds
  cheeseSpawned = 0;
  cheeseEaten = 0;
  worldX = 0;
  nightness = 0;
  gameOver = false;
  jumpBuffer = 0;
  eatQueued = false;
  eatBuffer = 0;
  mouse.x = 110;
  mouse.y = GROUND;
  mouse.vy = 0;
  mouse.onGround = true;
  mouse.air = 0;
  mouse.nibble = 0;
  mouse.cooldown = 0;
  mouse.chomp = 0;
}

// ---------- Keyboard ----------
const LEFT_KEYS = ["ArrowLeft", "KeyA"];
const RIGHT_KEYS = ["ArrowRight", "KeyD"];
const JUMP_KEYS = ["ArrowUp", "KeyW", "Space"];
const EAT_KEYS = ["ArrowDown", "KeyS", "KeyE"];
const GAME_KEYS = [...LEFT_KEYS, ...RIGHT_KEYS, ...JUMP_KEYS, ...EAT_KEYS];
const keys = {};

function restartIfReady() {
  if (performance.now() - gameOverAt > 400) {
    reset();
    started = true;
  }
}

window.addEventListener("keydown", (e) => {
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  const fresh = !keys[e.code];
  keys[e.code] = true;
  if (gameOver) {
    if (fresh && ["Space", "KeyR", "Enter", "ArrowUp"].includes(e.code)) restartIfReady();
    return;
  }
  if (GAME_KEYS.includes(e.code)) started = true;
  if (!fresh) return;                                  // ignore key auto-repeat
  if (JUMP_KEYS.includes(e.code)) jumpBuffer = JUMP_BUFFER;
  if (EAT_KEYS.includes(e.code)) eatQueued = true;
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

// ---------- Mouse / touch ----------
const isTouch = document.documentElement.classList.contains("touch");
const touch = { dx: 0, jumpHeld: false };       // dx is -1..1 from the on-screen stick

// Clicking the game area: starts / restarts, and on desktop also jumps
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (gameOver) { restartIfReady(); return; }
  started = true;
  if (!isTouch) jumpBuffer = JUMP_BUFFER;
});
