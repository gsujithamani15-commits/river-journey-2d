// River Journey — Phase 1: Game Setup and Canvas

const BASE_WIDTH = 960;
const BASE_HEIGHT = 540;
const BANK_WIDTH = 130;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const stage = document.getElementById("canvas-stage");
const startOverlay = document.getElementById("start-overlay");
const startButton = document.getElementById("start-button");
const hudDistance = document.getElementById("hud-distance");
const hudStatus = document.getElementById("hud-status");
const fpsReadout = document.getElementById("fps-readout");

const state = {
  mode: "title", // "title" | "playing" | "paused"
  distance: 0,
  scrollOffset: 0,
  riverSpeed: 120,
  lastTime: 0,
  fpsAccum: 0,
  fpsFrames: 0,
  boat: {
    x: BASE_WIDTH / 2,
    y: BASE_HEIGHT * 0.72,
    width: 34,
    height: 62,
    speed: 260,
    tilt: 0,
  },
  ripples: [],
  trees: [],
};

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
};

function initWorld() {
  state.ripples = [];
  for (let i = 0; i < 28; i += 1) {
    state.ripples.push({
      x: BANK_WIDTH + 20 + Math.random() * (BASE_WIDTH - BANK_WIDTH * 2 - 40),
      y: Math.random() * BASE_HEIGHT,
      length: 24 + Math.random() * 44,
      speedFactor: 0.75 + Math.random() * 0.6,
      alpha: 0.14 + Math.random() * 0.24,
    });
  }

  state.trees = [];
  for (let i = 0; i < 18; i += 1) {
    const onLeft = i % 2 === 0;
    state.trees.push({
      x: onLeft
        ? 22 + Math.random() * (BANK_WIDTH - 52)
        : BASE_WIDTH - BANK_WIDTH + 30 + Math.random() * (BANK_WIDTH - 52),
      y: Math.random() * BASE_HEIGHT,
      radius: 16 + Math.random() * 14,
      shade: Math.random(),
    });
  }
}

function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const scale = Math.min(rect.width / BASE_WIDTH, rect.height / BASE_HEIGHT);
  const displayWidth = Math.max(1, Math.floor(BASE_WIDTH * scale));
  const displayHeight = Math.max(1, Math.floor(BASE_HEIGHT * scale));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;
  canvas.width = Math.floor(BASE_WIDTH * dpr);
  canvas.height = Math.floor(BASE_HEIGHT * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function setMode(newMode) {
  state.mode = newMode;
  if (newMode === "playing") {
    startOverlay.classList.add("hidden");
    hudStatus.textContent = "Sailing";
  } else if (newMode === "paused") {
    hudStatus.textContent = "Paused";
  } else {
    startOverlay.classList.remove("hidden");
    hudStatus.textContent = "Ready";
  }
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === "p" && state.mode !== "title") {
    setMode(state.mode === "playing" ? "paused" : "playing");
    return;
  }

  if (key === "enter" && state.mode === "title") {
    setMode("playing");
    return;
  }

  if (key === "arrowup" || key === "w") input.up = true;
  if (key === "arrowdown" || key === "s") input.down = true;
  if (key === "arrowleft" || key === "a") input.left = true;
  if (key === "arrowright" || key === "d") input.right = true;
}

function handleKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === "w") input.up = false;
  if (key === "arrowdown" || key === "s") input.down = false;
  if (key === "arrowleft" || key === "a") input.left = false;
  if (key === "arrowright" || key === "d") input.right = false;
}

function handleInput() {
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  startButton.addEventListener("click", () => setMode("playing"));
  window.addEventListener("resize", resizeCanvas);
}

function update(dt) {
  if (state.mode === "paused") return;

  const isPlaying = state.mode === "playing";
  const currentSpeed = isPlaying ? state.riverSpeed : state.riverSpeed * 0.45;

  state.scrollOffset = (state.scrollOffset + currentSpeed * dt) % BASE_HEIGHT;

  if (isPlaying) {
    state.distance += (currentSpeed * dt) / 10;
    hudDistance.textContent = `${Math.floor(state.distance)}m`;

    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    state.boat.x += moveX * state.boat.speed * dt;
    state.boat.y += moveY * state.boat.speed * 0.85 * dt;

    const minX = BANK_WIDTH + state.boat.width * 0.65;
    const maxX = BASE_WIDTH - BANK_WIDTH - state.boat.width * 0.65;
    const minY = 70;
    const maxY = BASE_HEIGHT - 60;

    state.boat.x = Math.max(minX, Math.min(maxX, state.boat.x));
    state.boat.y = Math.max(minY, Math.min(maxY, state.boat.y));

    const targetTilt = moveX * 0.16;
    state.boat.tilt += (targetTilt - state.boat.tilt) * Math.min(1, dt * 10);
  } else {
    state.boat.tilt += (0 - state.boat.tilt) * Math.min(1, dt * 6);
  }

  for (const ripple of state.ripples) {
    ripple.y += currentSpeed * ripple.speedFactor * dt;
    if (ripple.y > BASE_HEIGHT + ripple.length) {
      ripple.y = -ripple.length;
      ripple.x = BANK_WIDTH + 20 + Math.random() * (BASE_WIDTH - BANK_WIDTH * 2 - 40);
    }
  }

  for (const tree of state.trees) {
    tree.y += currentSpeed * dt;
    if (tree.y > BASE_HEIGHT + tree.radius + 10) {
      tree.y = -tree.radius - 10;
    }
  }
}

function renderWater() {
  const waterGrad = ctx.createLinearGradient(BANK_WIDTH, 0, BASE_WIDTH - BANK_WIDTH, 0);
  waterGrad.addColorStop(0, "#104c5c");
  waterGrad.addColorStop(0.2, "#197285");
  waterGrad.addColorStop(0.5, "#238da1");
  waterGrad.addColorStop(0.8, "#197285");
  waterGrad.addColorStop(1, "#104c5c");

  ctx.fillStyle = waterGrad;
  ctx.fillRect(BANK_WIDTH, 0, BASE_WIDTH - BANK_WIDTH * 2, BASE_HEIGHT);

  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const ripple of state.ripples) {
    ctx.strokeStyle = `rgba(210, 248, 250, ${ripple.alpha})`;
    ctx.beginPath();
    ctx.moveTo(ripple.x, ripple.y);
    ctx.lineTo(ripple.x, ripple.y + ripple.length);
    ctx.stroke();
  }
}

function renderBanks() {
  // Left & right grass banks
  const bankGradLeft = ctx.createLinearGradient(0, 0, BANK_WIDTH, 0);
  bankGradLeft.addColorStop(0, "#1c3b2c");
  bankGradLeft.addColorStop(0.85, "#2d5c40");
  bankGradLeft.addColorStop(1, "#b89f6d");
  ctx.fillStyle = bankGradLeft;
  ctx.fillRect(0, 0, BANK_WIDTH, BASE_HEIGHT);

  const bankGradRight = ctx.createLinearGradient(BASE_WIDTH - BANK_WIDTH, 0, BASE_WIDTH, 0);
  bankGradRight.addColorStop(0, "#b89f6d");
  bankGradRight.addColorStop(0.15, "#2d5c40");
  bankGradRight.addColorStop(1, "#1c3b2c");
  ctx.fillStyle = bankGradRight;
  ctx.fillRect(BASE_WIDTH - BANK_WIDTH, 0, BANK_WIDTH, BASE_HEIGHT);

  // Subtle shoreline foam
  ctx.fillStyle = "rgba(225, 250, 250, 0.25)";
  ctx.fillRect(BANK_WIDTH, 0, 5, BASE_HEIGHT);
  ctx.fillRect(BASE_WIDTH - BANK_WIDTH - 5, 0, 5, BASE_HEIGHT);

  // Trees along both banks
  for (const tree of state.trees) {
    ctx.fillStyle = "rgba(8, 20, 14, 0.35)";
    ctx.beginPath();
    ctx.arc(tree.x + 5, tree.y + 6, tree.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tree.shade > 0.5 ? "#2e6f4a" : "#255d3d";
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(140, 210, 150, 0.2)";
    ctx.beginPath();
    ctx.arc(tree.x - tree.radius * 0.25, tree.y - tree.radius * 0.25, tree.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderBoat() {
  const { x, y, width, height, tilt } = state.boat;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Wake
  ctx.strokeStyle = "rgba(225, 250, 255, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-width * 0.35, height * 0.35);
  ctx.lineTo(-width * 0.85, height * 0.95);
  ctx.moveTo(width * 0.35, height * 0.35);
  ctx.lineTo(width * 0.85, height * 0.95);
  ctx.stroke();

  // Hull shadow
  ctx.fillStyle = "rgba(6, 24, 30, 0.38)";
  ctx.beginPath();
  ctx.ellipse(4, 6, width * 0.52, height * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boat hull
  ctx.fillStyle = "#b5693d";
  ctx.beginPath();
  ctx.moveTo(0, -height / 2);
  ctx.quadraticCurveTo(width / 2, -height * 0.12, width * 0.42, height * 0.42);
  ctx.quadraticCurveTo(0, height * 0.54, -width * 0.42, height * 0.42);
  ctx.quadraticCurveTo(-width / 2, -height * 0.12, 0, -height / 2);
  ctx.closePath();
  ctx.fill();

  // Inner deck
  ctx.fillStyle = "#d9a06b";
  ctx.beginPath();
  ctx.ellipse(0, 2, width * 0.28, height * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bench slats
  ctx.fillStyle = "#7a4424";
  ctx.fillRect(-width * 0.26, -6, width * 0.52, 5);
  ctx.fillRect(-width * 0.24, 10, width * 0.48, 5);

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
  renderWater();
  renderBanks();
  renderBoat();

  if (state.mode === "paused") {
    ctx.fillStyle = "rgba(7, 16, 19, 0.45)";
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    ctx.fillStyle = "#eef7f6";
    ctx.font = "700 32px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", BASE_WIDTH / 2, BASE_HEIGHT / 2);
  }
}

function gameLoop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const rawDt = (timestamp - state.lastTime) / 1000;
  const dt = Math.min(rawDt, 0.05);
  state.lastTime = timestamp;

  state.fpsAccum += rawDt;
  state.fpsFrames += 1;
  if (state.fpsAccum >= 0.5) {
    const fps = Math.round(state.fpsFrames / state.fpsAccum);
    fpsReadout.textContent = `FPS: ${fps}`;
    state.fpsAccum = 0;
    state.fpsFrames = 0;
  }

  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function init() {
  initWorld();
  handleInput();
  resizeCanvas();
  requestAnimationFrame(gameLoop);
}

init();
