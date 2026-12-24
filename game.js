// River Journey — Phase 19: Restart Functionality

const BASE_WIDTH = 960;
const BASE_HEIGHT = 540;
const BANK_WIDTH = 138;
const LEVEL_1_GOAL = 300;
const LEVEL_2_GOAL = 400;
const LEVEL_2_TARGETS = 5;
const LEVEL_1_TIME = 45;
const LEVEL_2_TIME = 55;
const MAX_HITS = 5;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const stage = document.getElementById("canvas-stage");
const startOverlay = document.getElementById("start-overlay");
const startButton = document.getElementById("start-button");
const completeOverlay = document.getElementById("complete-overlay");
const completeTitle = document.getElementById("complete-title");
const completeSummary = document.getElementById("complete-summary");
const restartButton = document.getElementById("restart-button");
const hudRestartBtn = document.getElementById("hud-restart-btn");
const hudLevel = document.getElementById("hud-level");
const hudScore = document.getElementById("hud-score");
const hudTimer = document.getElementById("hud-timer");
const hudProgressFill = document.getElementById("hud-progress-fill");
const hudProgressPct = document.getElementById("hud-progress-pct");
const hudTargets = document.getElementById("hud-targets");
const hudDistance = document.getElementById("hud-distance");
const hudHits = document.getElementById("hud-hits");
const hudRoutes = document.getElementById("hud-routes");
const hudStatus = document.getElementById("hud-status");
const fpsReadout = document.getElementById("fps-readout");

const state = {
  mode: "title", // "title" | "playing" | "paused" | "complete"
  level: 1,
  goalDistance: LEVEL_1_GOAL,
  time: 0,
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
    speed: 280,
    vx: 0,
    vy: 0,
    accel: 9.5,
    tilt: 0,
  },
  ripples: [],
  sparkles: [],
  lilyPads: [],
  trees: [],
  rocks: [],
  flowers: [],
  obstacles: [],
  obstacleSpawnTimer: 0,
  hazards: [],
  hazardSpawnTimer: 2.8,
  targets: [],
  targetsCollected: 0,
  targetSpawnTimer: 1.8,
  bankBump: null,
  hits: 0,
  score: 0,
  timeLeft: LEVEL_1_TIME,
  routesFound: 0,
  hiddenRoutes: [],
  routeSpawnTimer: 3.2,
  routeToast: null,
  shakeTime: 0,
  hitCooldown: 0,
  showGuide: true,
};

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
};

function getRiverOffset(y) {
  const amp = state.level === 2 ? 42 : 26;
  const subAmp = state.level === 2 ? 16 : 10;
  const wave = Math.sin((y - state.scrollOffset) * (state.level === 2 ? 0.01 : 0.008)) * amp;
  const subWave = Math.sin((y - state.scrollOffset) * 0.019 + 1.4) * subAmp;
  return wave + subWave;
}

function getLeftBankX(y) {
  const extra = state.level === 2 ? 22 : 0;
  return BANK_WIDTH + extra + getRiverOffset(y);
}

function getRightBankX(y) {
  const extra = state.level === 2 ? 22 : 0;
  return BASE_WIDTH - BANK_WIDTH - extra + getRiverOffset(y);
}

function initWorld() {
  state.ripples = [];
  for (let i = 0; i < 34; i += 1) {
    const y = Math.random() * BASE_HEIGHT;
    const leftX = getLeftBankX(y) + 22;
    const rightX = getRightBankX(y) - 22;
    state.ripples.push({
      x: leftX + Math.random() * (rightX - leftX),
      y,
      length: 26 + Math.random() * 52,
      speedFactor: 0.75 + Math.random() * 0.65,
      alpha: 0.14 + Math.random() * 0.24,
      width: 1.5 + Math.random() * 1.8,
    });
  }

  state.sparkles = [];
  for (let i = 0; i < 24; i += 1) {
    state.sparkles.push({
      u: 0.12 + Math.random() * 0.76,
      y: Math.random() * BASE_HEIGHT,
      size: 2 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
      speedFactor: 0.65 + Math.random() * 0.5,
    });
  }

  state.lilyPads = [];
  for (let i = 0; i < 12; i += 1) {
    const onLeft = i % 2 === 0;
    state.lilyPads.push({
      onLeft,
      bankDist: 18 + Math.random() * 44,
      y: Math.random() * BASE_HEIGHT,
      radius: 8 + Math.random() * 7,
      angle: Math.random() * Math.PI * 2,
      hasFlower: Math.random() > 0.55,
    });
  }

  state.trees = [];
  for (let i = 0; i < 26; i += 1) {
    const onLeft = i % 2 === 0;
    state.trees.push({
      onLeft,
      bankDist: 28 + Math.random() * 98,
      y: Math.random() * BASE_HEIGHT,
      radius: 17 + Math.random() * 15,
      kind: Math.random() > 0.4 ? "round" : "pine",
      shade: Math.random(),
    });
  }

  state.rocks = [];
  for (let i = 0; i < 18; i += 1) {
    const onLeft = i % 2 === 0;
    state.rocks.push({
      onLeft,
      bankDist: 4 + Math.random() * 30,
      y: Math.random() * BASE_HEIGHT,
      rx: 6 + Math.random() * 9,
      ry: 5 + Math.random() * 6,
      angle: Math.random() * Math.PI,
      tone: Math.random(),
    });
  }

  state.flowers = [];
  const flowerColors = ["#ffd166", "#ff8fab", "#f7f3e3", "#c8b6ff"];
  for (let i = 0; i < 32; i += 1) {
    const onLeft = i % 2 === 0;
    state.flowers.push({
      onLeft,
      bankDist: 24 + Math.random() * 88,
      y: Math.random() * BASE_HEIGHT,
      size: 2.5 + Math.random() * 2,
      color: flowerColors[i % flowerColors.length],
    });
  }

  state.obstacles = [];
  state.obstacleSpawnTimer = 0.6;
  // Place a couple of initial static obstacles visible ahead of the boat
  spawnObstacle(150, "rock");
  spawnObstacle(285, "log");
  spawnObstacle(-40, "island");
}

function spawnObstacle(y = -80, forcedType = null) {
  const types = ["rock", "log", "island"];
  const type = forcedType || types[Math.floor(Math.random() * types.length)];
  const leftX = getLeftBankX(y);
  const rightX = getRightBankX(y);
  const margin = type === "island" ? 95 : 70;
  const span = Math.max(80, rightX - leftX - margin * 2);
  const x = leftX + margin + Math.random() * span;

  if (type === "rock") {
    state.obstacles.push({
      type,
      x,
      y,
      radius: 20 + Math.random() * 10,
      angle: Math.random() * Math.PI * 2,
    });
  } else if (type === "log") {
    state.obstacles.push({
      type,
      x,
      y,
      width: 66 + Math.random() * 26,
      height: 18 + Math.random() * 6,
      radius: 26,
      angle: (Math.random() - 0.5) * 0.5,
    });
  } else {
    state.obstacles.push({
      type,
      x,
      y,
      rx: 42 + Math.random() * 14,
      ry: 28 + Math.random() * 10,
      radius: 34,
      angle: (Math.random() - 0.5) * 0.25,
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

function addScore(points) {
  state.score = Math.max(0, state.score + points);
  hudScore.textContent = String(Math.floor(state.score));
}

function registerHit(bumpX, bumpY, cooldown = 0.65, shake = 0.2) {
  state.hits += 1;
  state.hitCooldown = cooldown;
  state.shakeTime = shake;
  hudHits.textContent = `${state.hits} / ${MAX_HITS}`;
  hudHits.style.color = state.hits >= MAX_HITS - 1 ? "#ff7b6b" : "";
  state.bankBump = { x: bumpX, y: bumpY, life: 0.32, maxLife: 0.32 };

  if (state.hits >= MAX_HITS) {
    setMode("gameover");
  }
}

function setMode(newMode) {
  state.mode = newMode;
  const card = completeOverlay.querySelector(".overlay-card");
  if (card) {
    card.classList.remove("victory", "gameover");
  }

  if (newMode === "playing") {
    startOverlay.classList.add("hidden");
    completeOverlay.classList.add("hidden");
    hudStatus.textContent = "Sailing";
  } else if (newMode === "paused") {
    hudStatus.textContent = "Paused";
  } else if (newMode === "complete") {
    const cleanBonus = Math.max(0, 500 - state.hits * 50);
    addScore(cleanBonus);
    const totalScore = Math.floor(state.score);
    if (card) card.classList.add("victory");
    completeOverlay.classList.remove("hidden");
    if (state.level === 1) {
      completeTitle.textContent = "Victory — Level 1 Complete!";
      completeSummary.textContent = `Score: ${totalScore} | Hits: ${state.hits}/${MAX_HITS} | Hidden Routes: ${state.routesFound}. Ready for Level 2?`;
      restartButton.textContent = "Start Level 2";
    } else {
      completeTitle.textContent = "Victory — Journey Complete!";
      completeSummary.textContent = `Final Score: ${totalScore} | Beacons: ${LEVEL_2_TARGETS}/${LEVEL_2_TARGETS} | Hits: ${state.hits}/${MAX_HITS} | Hidden Routes: ${state.routesFound}.`;
      restartButton.textContent = "Play Level 1 Again";
    }
    hudStatus.textContent = "Victory";
  } else if (newMode === "timeout") {
    if (card) card.classList.add("gameover");
    completeOverlay.classList.remove("hidden");
    completeTitle.textContent = "Game Over — Time's Up!";
    completeSummary.textContent = `You reached ${Math.floor(state.distance)}m / ${state.goalDistance}m with score ${Math.floor(state.score)}. Try again!`;
    restartButton.textContent = `Retry Level ${state.level}`;
    hudStatus.textContent = "Game Over";
  } else if (newMode === "gameover") {
    if (card) card.classList.add("gameover");
    completeOverlay.classList.remove("hidden");
    completeTitle.textContent = "Game Over — Boat Damaged!";
    completeSummary.textContent = `Too many collisions (${state.hits}/${MAX_HITS}) at ${Math.floor(state.distance)}m. Score: ${Math.floor(state.score)}.`;
    restartButton.textContent = `Retry Level ${state.level}`;
    hudStatus.textContent = "Game Over";
  } else {
    startOverlay.classList.remove("hidden");
    completeOverlay.classList.add("hidden");
    hudStatus.textContent = "Ready";
  }
}

function startLevel(levelNum) {
  state.level = levelNum;
  state.goalDistance = levelNum === 2 ? LEVEL_2_GOAL : LEVEL_1_GOAL;
  state.riverSpeed = levelNum === 2 ? 158 : 120;
  state.distance = 0;
  state.score = levelNum === 1 ? 0 : state.score;
  state.timeLeft = levelNum === 2 ? LEVEL_2_TIME : LEVEL_1_TIME;
  state.hits = 0;
  state.routesFound = 0;
  state.hiddenRoutes = [];
  state.hazards = [];
  state.hazardSpawnTimer = levelNum === 2 ? 1.8 : 3.4;
  state.targets = [];
  state.targetsCollected = 0;
  state.targetSpawnTimer = 1.6;
  state.routeSpawnTimer = 3.2;
  state.routeToast = null;
  state.hitCooldown = 0;
  state.shakeTime = 0;
  state.bankBump = null;
  state.boat.x = BASE_WIDTH / 2;
  state.boat.y = BASE_HEIGHT * 0.72;
  state.boat.vx = 0;
  state.boat.vy = 0;
  state.boat.tilt = 0;
  hudLevel.textContent = String(levelNum);
  hudScore.textContent = String(Math.floor(state.score));
  hudTimer.textContent = `${Math.ceil(state.timeLeft)}s`;
  hudTimer.style.color = "";
  hudProgressFill.style.width = "0%";
  hudProgressPct.textContent = "0%";
  hudDistance.textContent = `0m / ${state.goalDistance}m`;
  hudTargets.textContent = levelNum === 2 ? `0 / ${LEVEL_2_TARGETS}` : "-";
  hudHits.textContent = `0 / ${MAX_HITS}`;
  hudHits.style.color = "";
  hudRoutes.textContent = "0";
  initWorld();
  setMode("playing");
}

function resetGame() {
  if (state.mode === "timeout" || state.mode === "gameover") {
    startLevel(state.level);
  } else {
    startLevel(state.level === 1 ? 2 : 1);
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

  if (key === "g") {
    state.showGuide = !state.showGuide;
    return;
  }

  if (key === "r" && state.mode !== "title") {
    startLevel(state.level);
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

function resetInput() {
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
}

function handleInput() {
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", resetInput);
  startButton.addEventListener("click", () => setMode("playing"));
  restartButton.addEventListener("click", resetGame);
  hudRestartBtn.addEventListener("click", () => startLevel(state.level));
  window.addEventListener("resize", resizeCanvas);
}

function enforceRiverBoundaries() {
  const boat = state.boat;
  const minY = 70;
  const maxY = BASE_HEIGHT - 60;

  if (boat.y < minY) {
    boat.y = minY;
    boat.vy = Math.max(0, boat.vy);
  } else if (boat.y > maxY) {
    boat.y = maxY;
    boat.vy = Math.min(0, boat.vy);
  }

  // Sample the curving banks at the bow, center, and stern of the boat
  const halfH = boat.height * 0.42;
  const sampleYs = [boat.y - halfH, boat.y, boat.y + halfH];
  const clearance = boat.width * 0.78;

  const leftLimit = Math.max(...sampleYs.map(getLeftBankX)) + clearance;
  const rightLimit = Math.min(...sampleYs.map(getRightBankX)) - clearance;

  if (boat.x < leftLimit) {
    boat.x = leftLimit;
    if (boat.vx < -40) {
      state.bankBump = { x: leftLimit - clearance * 0.65, y: boat.y, life: 0.28, maxLife: 0.28 };
    }
    boat.vx = Math.max(0, boat.vx * -0.2);
  } else if (boat.x > rightLimit) {
    boat.x = rightLimit;
    if (boat.vx > 40) {
      state.bankBump = { x: rightLimit + clearance * 0.65, y: boat.y, life: 0.28, maxLife: 0.28 };
    }
    boat.vx = Math.min(0, boat.vx * -0.2);
  }
}

function detectObstacleCollision(boat, obs) {
  const boatRadius = boat.width * 0.44;
  const dx = boat.x - obs.x;
  const dy = boat.y - obs.y;

  if (obs.type === "rock") {
    const minDist = boatRadius + obs.radius * 0.9;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return null;
    const dist = Math.sqrt(distSq) || 0.001;
    return { nx: dx / dist, ny: dy / dist, overlap: minDist - dist };
  }

  if (obs.type === "island") {
    const rx = obs.rx + boatRadius * 0.72;
    const ry = obs.ry + boatRadius * 0.72;
    const cos = Math.cos(-obs.angle);
    const sin = Math.sin(-obs.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const normDist = Math.sqrt((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry));
    if (normDist >= 1) return null;
    const inv = normDist || 0.001;
    const lnx = lx / (rx * inv);
    const lny = ly / (ry * inv);
    const nx = lnx * Math.cos(obs.angle) - lny * Math.sin(obs.angle);
    const ny = lnx * Math.sin(obs.angle) + lny * Math.cos(obs.angle);
    const nLen = Math.hypot(nx, ny) || 1;
    const overlap = (1 - normDist) * Math.min(rx, ry);
    return { nx: nx / nLen, ny: ny / nLen, overlap };
  }

  // Log: rotated capsule distance check
  const cos = Math.cos(-obs.angle);
  const sin = Math.sin(-obs.angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const halfLen = Math.max(0, obs.width * 0.5 - obs.height * 0.4);
  const clampedX = Math.max(-halfLen, Math.min(halfLen, lx));
  const cdx = lx - clampedX;
  const cdy = ly;
  const minDist = boatRadius + obs.height * 0.48;
  const distSq = cdx * cdx + cdy * cdy;
  if (distSq >= minDist * minDist) return null;
  const dist = Math.sqrt(distSq) || 0.001;
  const lnx = cdx / dist;
  const lny = cdy / dist;
  return {
    nx: lnx * Math.cos(obs.angle) - lny * Math.sin(obs.angle),
    ny: lnx * Math.sin(obs.angle) + lny * Math.cos(obs.angle),
    overlap: minDist - dist,
  };
}

function resolveObstacleCollisions() {
  const boat = state.boat;

  for (const obs of state.obstacles) {
    const hit = detectObstacleCollision(boat, obs);
    if (!hit) continue;

    boat.x += hit.nx * hit.overlap;
    boat.y += hit.ny * hit.overlap;
    boat.vx += hit.nx * 140;
    boat.vy += hit.ny * 100;

    if (state.hitCooldown <= 0) {
      registerHit(
        boat.x - hit.nx * (boat.width * 0.4),
        boat.y - hit.ny * (boat.width * 0.4),
        0.65,
        0.18
      );
    }
  }
}

function spawnHiddenRoute(y = -180) {
  const side = Math.random() > 0.5 ? "left" : "right";
  state.hiddenRoutes.push({
    side,
    y,
    length: 170 + Math.random() * 50,
    depth: 44 + Math.random() * 14,
    discovered: false,
    reveal: 0, // 0 = faint mist, 1 = brightly revealed
  });
}

function updateHiddenRoutes(dt, currentSpeed, isPlaying) {
  if (isPlaying) {
    state.routeSpawnTimer -= dt;
    if (state.routeSpawnTimer <= 0) {
      spawnHiddenRoute(-190);
      state.routeSpawnTimer = 6.5 + Math.random() * 3.5;
    }
  }

  for (let i = state.hiddenRoutes.length - 1; i >= 0; i -= 1) {
    const route = state.hiddenRoutes[i];
    route.y += currentSpeed * dt;

    const midY = route.y + route.length * 0.5;
    const bankX = route.side === "left" ? getLeftBankX(midY) : getRightBankX(midY);
    const entryX = route.side === "left" ? bankX + 18 : bankX - 18;
    const dist = Math.hypot(state.boat.x - entryX, state.boat.y - midY);

    if (isPlaying && !route.discovered && dist < 84) {
      route.discovered = true;
      state.routesFound += 1;
      addScore(250);
      hudRoutes.textContent = String(state.routesFound);
      state.routeToast = {
        text: "Hidden Route Discovered! +250",
        life: 2.0,
        maxLife: 2.0,
      };
    }

    const targetReveal = route.discovered ? 1 : dist < 135 ? 0.5 : 0.15;
    route.reveal += (targetReveal - route.reveal) * Math.min(1, dt * 4);

    if (route.y > BASE_HEIGHT + 80) {
      state.hiddenRoutes.splice(i, 1);
    }
  }

  if (state.routeToast) {
    state.routeToast.life -= dt;
    if (state.routeToast.life <= 0) state.routeToast = null;
  }
}

function spawnTargetBeacon(y = -50) {
  const leftX = getLeftBankX(y) + 54;
  const rightX = getRightBankX(y) - 54;
  const span = Math.max(60, rightX - leftX);
  state.targets.push({
    x: leftX + Math.random() * span,
    y,
    radius: 15,
    phase: Math.random() * Math.PI * 2,
  });
}

function updateTargets(dt, currentSpeed, isPlaying) {
  if (state.level !== 2) return;

  if (isPlaying && state.targetsCollected + state.targets.length < LEVEL_2_TARGETS + 2) {
    state.targetSpawnTimer -= dt;
    if (state.targetSpawnTimer <= 0) {
      spawnTargetBeacon(-45);
      state.targetSpawnTimer = 2.6 + Math.random() * 1.4;
    }
  }

  for (let i = state.targets.length - 1; i >= 0; i -= 1) {
    const t = state.targets[i];
    t.y += currentSpeed * dt;

    if (isPlaying) {
      const dist = Math.hypot(state.boat.x - t.x, state.boat.y - t.y);
      if (dist < state.boat.width * 0.55 + t.radius) {
        state.targets.splice(i, 1);
        state.targetsCollected = Math.min(LEVEL_2_TARGETS, state.targetsCollected + 1);
        addScore(200);
        hudTargets.textContent = `${state.targetsCollected} / ${LEVEL_2_TARGETS}`;
        state.routeToast = {
          text: `Beacon Collected! +200 (${state.targetsCollected}/${LEVEL_2_TARGETS})`,
          life: 1.5,
          maxLife: 1.5,
        };
        continue;
      }
    }

    if (t.y > BASE_HEIGHT + 40) {
      state.targets.splice(i, 1);
    }
  }
}

function spawnHazard(y = -70) {
  const type = Math.random() > 0.45 ? "drifter" : "whirlpool";
  const leftX = getLeftBankX(y) + 65;
  const rightX = getRightBankX(y) - 65;
  const span = Math.max(60, rightX - leftX);
  const x = leftX + Math.random() * span;

  if (type === "drifter") {
    state.hazards.push({
      type,
      x,
      y,
      width: 58,
      height: 16,
      vx: (Math.random() > 0.5 ? 1 : -1) * (state.level === 2 ? 95 : 65),
      angle: 0,
    });
  } else {
    state.hazards.push({
      type,
      x,
      y,
      radius: 34,
      pullRadius: 88,
      angle: 0,
    });
  }
}

function detectHazardCollision(boat, hazard) {
  const boatRadius = boat.width * 0.44;
  const dx = boat.x - hazard.x;
  const dy = boat.y - hazard.y;

  if (hazard.type === "drifter") {
    // Rotated capsule collision matching the drifting log's exact shape & angle
    const cos = Math.cos(-hazard.angle);
    const sin = Math.sin(-hazard.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const halfLen = Math.max(0, hazard.width * 0.5 - hazard.height * 0.4);
    const clampedX = Math.max(-halfLen, Math.min(halfLen, lx));
    const cdx = lx - clampedX;
    const cdy = ly;
    const minDist = boatRadius + hazard.height * 0.5;
    const distSq = cdx * cdx + cdy * cdy;
    if (distSq >= minDist * minDist) return null;
    const dist = Math.sqrt(distSq) || 0.001;
    const lnx = cdx / dist;
    const lny = cdy / dist;
    return {
      nx: lnx * Math.cos(hazard.angle) - lny * Math.sin(hazard.angle),
      ny: lnx * Math.sin(hazard.angle) + lny * Math.cos(hazard.angle),
      overlap: minDist - dist,
    };
  }

  // Whirlpool inner eye collision
  const minDist = boatRadius * 0.65 + hazard.radius * 0.42;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return null;
  const dist = Math.sqrt(distSq) || 0.001;
  return { nx: dx / dist, ny: dy / dist, overlap: minDist - dist };
}

function updateHazards(dt, currentSpeed, isPlaying) {
  if (isPlaying) {
    state.hazardSpawnTimer -= dt;
    if (state.hazardSpawnTimer <= 0) {
      spawnHazard(-70);
      state.hazardSpawnTimer =
        state.level === 2 ? 2.4 + Math.random() * 1.4 : 4.2 + Math.random() * 2.0;
    }
  }

  const boat = state.boat;
  for (let i = state.hazards.length - 1; i >= 0; i -= 1) {
    const h = state.hazards[i];
    h.y += currentSpeed * dt;

    if (h.type === "drifter") {
      h.x += h.vx * dt;
      const minX = getLeftBankX(h.y) + h.width * 0.6;
      const maxX = getRightBankX(h.y) - h.width * 0.6;
      if (h.x < minX) {
        h.x = minX;
        h.vx = Math.abs(h.vx);
      } else if (h.x > maxX) {
        h.x = maxX;
        h.vx = -Math.abs(h.vx);
      }
      h.angle = Math.sin(state.time * 3 + i) * 0.12;
    } else {
      // Swirling whirlpool: gently pulls boat toward its center
      h.angle += dt * 4.5;
      if (isPlaying) {
        const dx = h.x - boat.x;
        const dy = h.y - boat.y;
        const dist = Math.hypot(dx, dy);
        if (dist < h.pullRadius && dist > 1) {
          const pull = (1 - dist / h.pullRadius) * (state.level === 2 ? 210 : 150);
          boat.vx += (dx / dist) * pull * dt;
          boat.vy += (dy / dist) * pull * dt;
        }
      }
    }

    if (isPlaying) {
      const hit = detectHazardCollision(boat, h);
      if (hit) {
        boat.x += hit.nx * hit.overlap;
        boat.y += hit.ny * hit.overlap;
        boat.vx += hit.nx * 165;
        boat.vy += hit.ny * 115;

        if (state.hitCooldown <= 0) {
          registerHit(
            boat.x - hit.nx * (boat.width * 0.4),
            boat.y - hit.ny * (boat.width * 0.4),
            0.68,
            0.22
          );
        }
      }
    }

    if (h.y > BASE_HEIGHT + 90) {
      state.hazards.splice(i, 1);
    }
  }
}

function update(dt) {
  if (state.mode === "paused") return;

  const isPlaying = state.mode === "playing";
  const currentSpeed = isPlaying ? state.riverSpeed : state.riverSpeed * 0.45;

  state.time += dt;
  state.scrollOffset += currentSpeed * dt;

  if (state.hitCooldown > 0) state.hitCooldown = Math.max(0, state.hitCooldown - dt);
  if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);

  updateHiddenRoutes(dt, currentSpeed, isPlaying);
  updateTargets(dt, currentSpeed, isPlaying);
  updateHazards(dt, currentSpeed, isPlaying);

  if (state.bankBump) {
    state.bankBump.life -= dt;
    state.bankBump.y += currentSpeed * 0.3 * dt;
    if (state.bankBump.life <= 0) state.bankBump = null;
  }

  for (let i = state.obstacles.length - 1; i >= 0; i -= 1) {
    const obs = state.obstacles[i];
    obs.y += currentSpeed * dt;
    if (obs.y > BASE_HEIGHT + 110) {
      state.obstacles.splice(i, 1);
    }
  }

  if (isPlaying) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    hudTimer.textContent = `${Math.ceil(state.timeLeft)}s`;
    hudTimer.style.color = state.timeLeft <= 10 ? "#ff7b6b" : "";
    if (state.timeLeft <= 0) {
      setMode("timeout");
      return;
    }

    state.obstacleSpawnTimer -= dt;
    if (state.obstacleSpawnTimer <= 0) {
      spawnObstacle(-85);
      state.obstacleSpawnTimer =
        state.level === 2 ? 0.95 + Math.random() * 0.75 : 1.45 + Math.random() * 1.1;
    }

    state.distance += (currentSpeed * dt) / 10;
    addScore(currentSpeed * dt);
    const clampedDist = Math.min(state.goalDistance, Math.floor(state.distance));
    const distDone = state.distance >= state.goalDistance;
    const targetsDone = state.level === 1 || state.targetsCollected >= LEVEL_2_TARGETS;

    const distPct = Math.min(1, state.distance / state.goalDistance);
    const totalPct =
      state.level === 2
        ? Math.round((distPct * 0.5 + (state.targetsCollected / LEVEL_2_TARGETS) * 0.5) * 100)
        : Math.round(distPct * 100);
    hudProgressFill.style.width = `${totalPct}%`;
    hudProgressPct.textContent = `${totalPct}%`;

    hudDistance.textContent =
      distDone && state.level === 2
        ? `${state.goalDistance}m / ${state.goalDistance}m ✓`
        : `${clampedDist}m / ${state.goalDistance}m`;

    if (state.level === 2) {
      hudTargets.textContent = targetsDone
        ? `${state.targetsCollected} / ${LEVEL_2_TARGETS} ✓`
        : `${state.targetsCollected} / ${LEVEL_2_TARGETS}`;

      if (distDone && !targetsDone && !state.routeToast) {
        const remaining = LEVEL_2_TARGETS - state.targetsCollected;
        state.routeToast = {
          text: `Target 1 done! Collect ${remaining} more beacon${remaining === 1 ? "" : "s"}.`,
          life: 2.2,
          maxLife: 2.2,
        };
      }
    }

    if (distDone && targetsDone) {
      state.distance = state.goalDistance;
      setMode("complete");
      return;
    }

    let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    // Normalize diagonal movement so speed is consistent in all directions
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    // Smooth water inertia toward target velocity
    const targetVx = moveX * state.boat.speed;
    const targetVy = moveY * state.boat.speed * 0.85;
    const blend = Math.min(1, dt * state.boat.accel);
    state.boat.vx += (targetVx - state.boat.vx) * blend;
    state.boat.vy += (targetVy - state.boat.vy) * blend;

    state.boat.x += state.boat.vx * dt;
    state.boat.y += state.boat.vy * dt;

    resolveObstacleCollisions();
    enforceRiverBoundaries();

    const targetTilt = (state.boat.vx / state.boat.speed) * 0.22;
    state.boat.tilt += (targetTilt - state.boat.tilt) * Math.min(1, dt * 10);
  } else {
    state.boat.vx = 0;
    state.boat.vy = 0;
    const targetX = (getLeftBankX(state.boat.y) + getRightBankX(state.boat.y)) / 2;
    state.boat.x += (targetX - state.boat.x) * Math.min(1, dt * 4);
    state.boat.tilt += (0 - state.boat.tilt) * Math.min(1, dt * 6);
  }

  for (const ripple of state.ripples) {
    ripple.y += currentSpeed * ripple.speedFactor * dt;
    if (ripple.y > BASE_HEIGHT + ripple.length) {
      ripple.y = -ripple.length;
      const leftX = getLeftBankX(0) + 24;
      const rightX = getRightBankX(0) - 24;
      ripple.x = leftX + Math.random() * (rightX - leftX);
    }
  }

  for (const sparkle of state.sparkles) {
    sparkle.y += currentSpeed * sparkle.speedFactor * dt;
    if (sparkle.y > BASE_HEIGHT + 10) {
      sparkle.y = -10;
      sparkle.u = 0.12 + Math.random() * 0.76;
    }
  }

  for (const pad of state.lilyPads) {
    pad.y += currentSpeed * 0.88 * dt;
    if (pad.y > BASE_HEIGHT + 24) {
      pad.y = -24;
      pad.bankDist = 18 + Math.random() * 44;
    }
  }

  for (const tree of state.trees) {
    tree.y += currentSpeed * dt;
    if (tree.y > BASE_HEIGHT + tree.radius + 16) {
      tree.y = -tree.radius - 16;
    }
  }

  for (const rock of state.rocks) {
    rock.y += currentSpeed * dt;
    if (rock.y > BASE_HEIGHT + 20) {
      rock.y = -20;
    }
  }

  for (const flower of state.flowers) {
    flower.y += currentSpeed * dt;
    if (flower.y > BASE_HEIGHT + 12) {
      flower.y = -12;
    }
  }
}

function renderWater() {
  // Base deep blue river gradient
  const waterGrad = ctx.createLinearGradient(0, 0, BASE_WIDTH, 0);
  waterGrad.addColorStop(0, "#0b4254");
  waterGrad.addColorStop(0.28, "#146e87");
  waterGrad.addColorStop(0.5, "#1f8fae");
  waterGrad.addColorStop(0.72, "#146e87");
  waterGrad.addColorStop(1, "#0b4254");

  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

  // Flowing current ribbons following the river curve
  ctx.save();
  ctx.lineCap = "round";
  const ribbons = [0.22, 0.38, 0.54, 0.7, 0.82];
  for (let i = 0; i < ribbons.length; i += 1) {
    const t = ribbons[i];
    ctx.strokeStyle = i % 2 === 0 ? "rgba(130, 224, 240, 0.14)" : "rgba(18, 92, 114, 0.2)";
    ctx.lineWidth = 10 + (i % 2) * 8;
    ctx.beginPath();
    for (let y = -10; y <= BASE_HEIGHT + 10; y += 18) {
      const leftX = getLeftBankX(y);
      const rightX = getRightBankX(y);
      const x = leftX + (rightX - leftX) * t + Math.sin((y - state.scrollOffset) * 0.012 + i) * 6;
      if (y === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Animated water ripples
  ctx.lineCap = "round";
  for (const ripple of state.ripples) {
    ctx.strokeStyle = `rgba(215, 248, 255, ${ripple.alpha})`;
    ctx.lineWidth = ripple.width;
    ctx.beginPath();
    ctx.moveTo(ripple.x, ripple.y);
    ctx.quadraticCurveTo(
      ripple.x + Math.sin(state.time * 2 + ripple.y * 0.04) * 3,
      ripple.y + ripple.length * 0.5,
      ripple.x,
      ripple.y + ripple.length
    );
    ctx.stroke();
  }

  // Sunlight sparkles on water
  for (const s of state.sparkles) {
    const leftX = getLeftBankX(s.y);
    const rightX = getRightBankX(s.y);
    const x = leftX + (rightX - leftX) * s.u;
    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(state.time * 4 + s.phase));
    ctx.fillStyle = `rgba(255, 252, 232, ${0.42 * pulse})`;
    ctx.beginPath();
    ctx.arc(x, s.y, s.size * (0.7 + pulse * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating lily pads near the riverbanks
  for (const pad of state.lilyPads) {
    const x = pad.onLeft
      ? getLeftBankX(pad.y) + pad.bankDist
      : getRightBankX(pad.y) - pad.bankDist;
    ctx.save();
    ctx.translate(x, pad.y);
    ctx.rotate(pad.angle + Math.sin(state.time + pad.y * 0.02) * 0.08);
    ctx.fillStyle = "#2f8f5b";
    ctx.beginPath();
    ctx.arc(0, 0, pad.radius, 0.3, Math.PI * 2 - 0.3);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    if (pad.hasFlower) {
      ctx.fillStyle = "#ffd6e0";
      ctx.beginPath();
      ctx.arc(-pad.radius * 0.2, 0, pad.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(-pad.radius * 0.2, 0, pad.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function traceLeftBankPath(offsetX) {
  ctx.beginPath();
  ctx.moveTo(0, -10);
  for (let y = -10; y <= BASE_HEIGHT + 16; y += 16) {
    ctx.lineTo(getLeftBankX(y) + offsetX, y);
  }
  ctx.lineTo(0, BASE_HEIGHT + 16);
  ctx.closePath();
}

function traceRightBankPath(offsetX) {
  ctx.beginPath();
  ctx.moveTo(BASE_WIDTH, -10);
  for (let y = -10; y <= BASE_HEIGHT + 16; y += 16) {
    ctx.lineTo(getRightBankX(y) + offsetX, y);
  }
  ctx.lineTo(BASE_WIDTH, BASE_HEIGHT + 16);
  ctx.closePath();
}

function renderBanks() {
  // Subtle water foam along shoreline
  ctx.strokeStyle = "rgba(225, 250, 255, 0.38)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let y = -10; y <= BASE_HEIGHT + 16; y += 16) {
    const x = getLeftBankX(y) + 2;
    if (y === -10) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let y = -10; y <= BASE_HEIGHT + 16; y += 16) {
    const x = getRightBankX(y) - 2;
    if (y === -10) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Sandy shoreline layer
  ctx.fillStyle = "#c9b07a";
  traceLeftBankPath(0);
  ctx.fill();
  traceRightBankPath(0);
  ctx.fill();

  // Lush green meadow banks
  const leftGrass = ctx.createLinearGradient(0, 0, BANK_WIDTH + 30, 0);
  leftGrass.addColorStop(0, "#1c4028");
  leftGrass.addColorStop(0.6, "#2c6139");
  leftGrass.addColorStop(1, "#4c8c4a");
  ctx.fillStyle = leftGrass;
  traceLeftBankPath(-14);
  ctx.fill();

  const rightGrass = ctx.createLinearGradient(BASE_WIDTH - BANK_WIDTH - 30, 0, BASE_WIDTH, 0);
  rightGrass.addColorStop(0, "#4c8c4a");
  rightGrass.addColorStop(0.4, "#2c6139");
  rightGrass.addColorStop(1, "#1c4028");
  ctx.fillStyle = rightGrass;
  traceRightBankPath(14);
  ctx.fill();

  // Smooth river rocks along banks
  for (const rock of state.rocks) {
    const x = rock.onLeft
      ? getLeftBankX(rock.y) - rock.bankDist
      : getRightBankX(rock.y) + rock.bankDist;
    ctx.save();
    ctx.translate(x, rock.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.tone > 0.5 ? "#7a8580" : "#626d68";
    ctx.beginPath();
    ctx.ellipse(0, 0, rock.rx, rock.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.ellipse(-rock.rx * 0.25, -rock.ry * 0.25, rock.rx * 0.45, rock.ry * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wildflowers scattered on the grass
  for (const flower of state.flowers) {
    const x = flower.onLeft
      ? getLeftBankX(flower.y) - flower.bankDist
      : getRightBankX(flower.y) + flower.bankDist;
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(x, flower.y, flower.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trees (oak/round & pine) with layered foliage and shadows
  for (const tree of state.trees) {
    const x = tree.onLeft
      ? getLeftBankX(tree.y) - tree.bankDist
      : getRightBankX(tree.y) + tree.bankDist;

    // Ground shadow
    ctx.fillStyle = "rgba(10, 24, 15, 0.34)";
    ctx.beginPath();
    ctx.arc(x + 6, tree.y + 7, tree.radius, 0, Math.PI * 2);
    ctx.fill();

    if (tree.kind === "pine") {
      ctx.fillStyle = "#1d4f32";
      ctx.beginPath();
      ctx.arc(x, tree.y, tree.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2b7045";
      ctx.beginPath();
      ctx.arc(x - 1, tree.y - 1, tree.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#489960";
      ctx.beginPath();
      ctx.arc(x - 2, tree.y - 2, tree.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = tree.shade > 0.5 ? "#2d6e3f" : "#245c36";
      ctx.beginPath();
      ctx.arc(x, tree.y, tree.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(148, 219, 134, 0.24)";
      ctx.beginPath();
      ctx.arc(
        x - tree.radius * 0.26,
        tree.y - tree.radius * 0.26,
        tree.radius * 0.48,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
}

function renderBoat() {
  const { x, y, width, height, tilt } = state.boat;
  const hw = width / 2;
  const hh = height / 2;
  const oarSwing = state.mode === "playing" ? Math.sin(state.time * 7) * 0.28 : Math.sin(state.time * 2) * 0.08;
  const flagWave = Math.sin(state.time * 8) * 3;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Twin animated stern wake ribbons
  ctx.strokeStyle = "rgba(225, 250, 255, 0.42)";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-hw * 0.55, hh * 0.55);
  ctx.quadraticCurveTo(-hw * 1.15, hh * 1.1, -hw * 1.55, hh * 1.55);
  ctx.moveTo(hw * 0.55, hh * 0.55);
  ctx.quadraticCurveTo(hw * 1.15, hh * 1.1, hw * 1.55, hh * 1.55);
  ctx.stroke();

  // Bow foam V-ripple (highlights forward direction)
  ctx.strokeStyle = "rgba(240, 253, 255, 0.58)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.85, -hh * 0.3);
  ctx.quadraticCurveTo(-hw * 0.45, -hh * 0.9, 0, -hh * 1.08);
  ctx.quadraticCurveTo(hw * 0.45, -hh * 0.9, hw * 0.85, -hh * 0.3);
  ctx.stroke();

  // Soft water shadow under the hull
  ctx.fillStyle = "rgba(6, 28, 36, 0.38)";
  ctx.beginPath();
  ctx.moveTo(4, -hh + 6);
  ctx.quadraticCurveTo(hw + 6, -hh * 0.15 + 6, hw * 0.86 + 4, hh * 0.82 + 6);
  ctx.quadraticCurveTo(4, hh + 8, -hw * 0.86 + 4, hh * 0.82 + 6);
  ctx.quadraticCurveTo(-hw + 2, -hh * 0.15 + 6, 4, -hh + 6);
  ctx.closePath();
  ctx.fill();

  // Wooden oars on both sides
  const drawOar = (side) => {
    ctx.save();
    ctx.translate(side * hw * 0.72, -2);
    ctx.rotate(side * (0.28 + oarSwing));
    ctx.strokeStyle = "#5c341a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 22, 6);
    ctx.stroke();
    ctx.fillStyle = "#c98b52";
    ctx.beginPath();
    ctx.ellipse(side * 24, 6.5, 6, 2.8, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawOar(-1);
  drawOar(1);

  // Outer hull (pointed bow, rounded stern)
  const hullGrad = ctx.createLinearGradient(-hw, 0, hw, 0);
  hullGrad.addColorStop(0, "#8f4924");
  hullGrad.addColorStop(0.5, "#c46d3a");
  hullGrad.addColorStop(1, "#8f4924");
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.quadraticCurveTo(hw * 1.15, -hh * 0.2, hw * 0.84, hh * 0.8);
  ctx.quadraticCurveTo(0, hh * 1.05, -hw * 0.84, hh * 0.8);
  ctx.quadraticCurveTo(-hw * 1.15, -hh * 0.2, 0, -hh);
  ctx.closePath();
  ctx.fill();

  // Crisp cream gunwale trim
  ctx.strokeStyle = "#f2dfc4";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner wooden deck
  ctx.fillStyle = "#dfa76e";
  ctx.beginPath();
  ctx.moveTo(0, -hh * 0.78);
  ctx.quadraticCurveTo(hw * 0.82, -hh * 0.12, hw * 0.6, hh * 0.68);
  ctx.quadraticCurveTo(0, hh * 0.85, -hw * 0.6, hh * 0.68);
  ctx.quadraticCurveTo(-hw * 0.82, -hh * 0.12, 0, -hh * 0.78);
  ctx.closePath();
  ctx.fill();

  // Subtle plank lines
  ctx.strokeStyle = "rgba(112, 62, 28, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -hh * 0.74);
  ctx.lineTo(0, hh * 0.78);
  ctx.moveTo(-hw * 0.3, -hh * 0.42);
  ctx.lineTo(-hw * 0.3, hh * 0.7);
  ctx.moveTo(hw * 0.3, -hh * 0.42);
  ctx.lineTo(hw * 0.3, hh * 0.7);
  ctx.stroke();

  // Cross bench seats
  ctx.fillStyle = "#7a411f";
  ctx.fillRect(-hw * 0.56, -8, hw * 1.12, 5.5);
  ctx.fillRect(-hw * 0.54, 11, hw * 1.08, 5.5);

  // Small forward direction chevron on the bow
  ctx.fillStyle = "#f4b961";
  ctx.beginPath();
  ctx.moveTo(0, -hh * 0.78);
  ctx.lineTo(5.5, -hh * 0.48);
  ctx.lineTo(-5.5, -hh * 0.48);
  ctx.closePath();
  ctx.fill();

  // Adventurer seated in the middle with sun hat facing forward
  ctx.fillStyle = "#2d7d8f";
  ctx.beginPath();
  ctx.ellipse(0, 6, 6.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8c488";
  ctx.beginPath();
  ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c79a56";
  ctx.beginPath();
  ctx.arc(0, 2, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering red pennant at the stern
  ctx.strokeStyle = "#4d2b16";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, hh * 0.65);
  ctx.lineTo(0, hh * 0.36);
  ctx.stroke();

  ctx.fillStyle = "#e05a47";
  ctx.beginPath();
  ctx.moveTo(0, hh * 0.36);
  ctx.lineTo(10, hh * 0.44 + flagWave * 0.5);
  ctx.lineTo(0, hh * 0.52);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function getSafePathX(y) {
  const leftX = getLeftBankX(y) + 56;
  const rightX = getRightBankX(y) - 56;
  let targetX = (leftX + rightX) * 0.5;

  // Gently push the guide path away from any nearby obstacle
  for (const obs of state.obstacles) {
    const dy = y - obs.y;
    const influenceY = obs.radius + 78;
    if (Math.abs(dy) >= influenceY) continue;

    const falloff = 1 - Math.abs(dy) / influenceY;
    const smooth = falloff * falloff;
    const obsRightClear = rightX - obs.x;
    const obsLeftClear = obs.x - leftX;
    const pushDir = obsRightClear >= obsLeftClear ? 1 : -1;
    const pushAmount = (obs.radius + 64) * smooth;

    if (Math.abs(targetX - obs.x) < obs.radius + 54) {
      targetX = obs.x + pushDir * pushAmount;
    }
  }

  return Math.max(leftX, Math.min(rightX, targetX));
}

function renderNavigationPath() {
  if (!state.showGuide) return;

  const step = 18;
  const points = [];
  for (let y = -18; y <= BASE_HEIGHT + 18; y += step) {
    points.push({ x: getSafePathX(y), y });
  }

  // Soft glowing river guide corridor
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = "rgba(110, 245, 228, 0.14)";
  ctx.lineWidth = 22;
  ctx.beginPath();
  points.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  // Animated dashed center line
  ctx.strokeStyle = "rgba(244, 214, 128, 0.62)";
  ctx.lineWidth = 2.6;
  ctx.setLineDash([12, 14]);
  ctx.lineDashOffset = state.scrollOffset * 0.65;
  ctx.beginPath();
  points.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Small forward-pointing chevrons along the safe path
  ctx.strokeStyle = "rgba(244, 228, 165, 0.72)";
  ctx.lineWidth = 2;
  for (let i = 4; i < points.length - 4; i += 6) {
    const p = points[i];
    const prev = points[i - 1];
    const angle = Math.atan2(prev.y - p.y, prev.x - p.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-6, 5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function renderObstacles() {
  for (const obs of state.obstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.angle);

    if (obs.type === "rock") {
      // Water foam ring around boulder
      ctx.strokeStyle = "rgba(225, 250, 255, 0.4)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, obs.radius + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Shadow
      ctx.fillStyle = "rgba(8, 28, 36, 0.35)";
      ctx.beginPath();
      ctx.ellipse(4, 5, obs.radius, obs.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boulder body
      ctx.fillStyle = "#6c7572";
      ctx.beginPath();
      ctx.ellipse(0, 0, obs.radius, obs.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Highlight & moss patch
      ctx.fillStyle = "rgba(220, 232, 226, 0.25)";
      ctx.beginPath();
      ctx.ellipse(-obs.radius * 0.28, -obs.radius * 0.22, obs.radius * 0.45, obs.radius * 0.32, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(74, 138, 72, 0.55)";
      ctx.beginPath();
      ctx.ellipse(obs.radius * 0.26, obs.radius * 0.18, obs.radius * 0.32, obs.radius * 0.22, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "log") {
      const hw = obs.width / 2;
      const hh = obs.height / 2;

      // Shadow
      ctx.fillStyle = "rgba(8, 28, 36, 0.32)";
      ctx.beginPath();
      ctx.roundRect(-hw + 3, -hh + 5, obs.width, obs.height, hh);
      ctx.fill();

      // Log bark
      ctx.fillStyle = "#7a4d2b";
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, obs.width, obs.height, hh);
      ctx.fill();

      // Bark lines
      ctx.strokeStyle = "rgba(56, 32, 14, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw + 12, -hh * 0.35);
      ctx.lineTo(hw - 12, -hh * 0.25);
      ctx.moveTo(-hw + 16, hh * 0.3);
      ctx.lineTo(hw - 16, hh * 0.38);
      ctx.stroke();

      // Cut end rings
      ctx.fillStyle = "#cfa06c";
      ctx.beginPath();
      ctx.ellipse(-hw + 4, 0, 5, hh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Small island foam edge
      ctx.strokeStyle = "rgba(225, 250, 255, 0.45)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, obs.rx + 4, obs.ry + 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sandy shore
      ctx.fillStyle = "#d1b77d";
      ctx.beginPath();
      ctx.ellipse(0, 0, obs.rx, obs.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grass center
      ctx.fillStyle = "#3f8746";
      ctx.beginPath();
      ctx.ellipse(-2, -1, obs.rx * 0.72, obs.ry * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();

      // Small island tree/shrub
      ctx.fillStyle = "rgba(10, 28, 16, 0.3)";
      ctx.beginPath();
      ctx.arc(4, 3, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#26633b";
      ctx.beginPath();
      ctx.arc(-1, -2, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(148, 222, 134, 0.3)";
      ctx.beginPath();
      ctx.arc(-5, -5, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function renderHiddenRoutes() {
  for (const route of state.hiddenRoutes) {
    const startY = route.y;
    const endY = route.y + route.length;
    const midY = (startY + endY) * 0.5;
    const isLeft = route.side === "left";
    const bankTop = isLeft ? getLeftBankX(startY) : getRightBankX(startY);
    const bankMid = isLeft ? getLeftBankX(midY) : getRightBankX(midY);
    const bankBot = isLeft ? getLeftBankX(endY) : getRightBankX(endY);
    const dir = isLeft ? -1 : 1;
    const depth = route.depth;

    ctx.save();

    // Carve an alternative glowing side-channel into the riverbank
    ctx.beginPath();
    ctx.moveTo(bankTop, startY);
    ctx.bezierCurveTo(
      bankTop + dir * depth,
      startY + route.length * 0.25,
      bankBot + dir * depth,
      endY - route.length * 0.25,
      bankBot,
      endY
    );
    ctx.closePath();

    const waterColor = route.discovered
      ? `rgba(78, 224, 214, ${0.55 + route.reveal * 0.3})`
      : `rgba(56, 178, 178, ${0.35 + route.reveal * 0.35})`;
    ctx.fillStyle = waterColor;
    ctx.fill();

    // Soft shimmering outline hinting at the hidden path
    ctx.strokeStyle = route.discovered
      ? `rgba(255, 230, 140, ${0.65 + 0.2 * Math.sin(state.time * 6)})`
      : `rgba(190, 250, 246, ${0.28 + route.reveal * 0.45})`;
    ctx.lineWidth = route.discovered ? 3.5 : 2.5;
    ctx.stroke();

    // Subtle floating firefly/sparkle marker at the entrance
    const markerX = bankMid + dir * (depth * 0.42);
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 5 + route.y * 0.05);
    ctx.fillStyle = route.discovered
      ? `rgba(255, 230, 130, ${0.75 * pulse})`
      : `rgba(165, 252, 244, ${(0.25 + route.reveal * 0.5) * pulse})`;
    ctx.beginPath();
    ctx.arc(markerX, midY, route.discovered ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderTargets() {
  for (const t of state.targets) {
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 6 + t.phase);
    ctx.save();
    ctx.translate(t.x, t.y);

    // Outer glowing ring
    ctx.strokeStyle = `rgba(255, 224, 120, ${0.45 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, t.radius + 5 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Floating lantern / beacon body
    ctx.fillStyle = "#f4b961";
    ctx.beginPath();
    ctx.arc(0, 0, t.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff6d6";
    ctx.beginPath();
    ctx.arc(-2, -2, t.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderFinishLine() {
  const remainingMeters = state.goalDistance - state.distance;
  const finishY = state.boat.y - remainingMeters * 10;
  if (finishY < -40 || finishY > BASE_HEIGHT + 40) return;

  const leftX = getLeftBankX(finishY);
  const rightX = getRightBankX(finishY);
  const width = rightX - leftX;
  const cols = Math.max(8, Math.floor(width / 22));
  const cellW = width / cols;
  const rowH = 12;

  ctx.save();
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "rgba(255, 255, 255, 0.88)" : "rgba(16, 35, 41, 0.85)";
      ctx.fillRect(leftX + c * cellW, finishY - rowH + r * rowH, cellW, rowH);
    }
  }
  ctx.fillStyle = "#f4b961";
  ctx.fillRect(leftX - 6, finishY - 22, 8, 44);
  ctx.fillRect(rightX - 2, finishY - 22, 8, 44);
  ctx.restore();
}

function renderHazards() {
  for (const h of state.hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    if (h.type === "drifter") {
      const hw = h.width / 2;
      const hh = h.height / 2;
      // Moving wake around drifting hazard
      ctx.strokeStyle = "rgba(255, 196, 150, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-hw - 3, -hh - 3, h.width + 6, h.height + 6, hh + 3);
      ctx.stroke();

      ctx.fillStyle = "#5c3419";
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, h.width, h.height, hh);
      ctx.fill();

      // Warning stripe bands so players recognize it moves
      ctx.fillStyle = "rgba(224, 90, 71, 0.8)";
      ctx.fillRect(-10, -hh + 1, 6, h.height - 2);
      ctx.fillRect(6, -hh + 1, 6, h.height - 2);
    } else {
      // Swirling whirlpool rings
      for (let r = 3; r >= 1; r -= 1) {
        ctx.strokeStyle = `rgba(180, 244, 255, ${0.18 + (3 - r) * 0.16})`;
        ctx.lineWidth = r * 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * (r / 3), r * 1.1, r * 1.1 + Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(6, 36, 48, 0.72)";
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function render() {
  ctx.clearRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
  ctx.save();
  if (state.shakeTime > 0) {
    const mag = (state.shakeTime / 0.18) * 5;
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }
  renderWater();
  renderNavigationPath();
  renderFinishLine();
  renderHazards();
  renderObstacles();
  renderTargets();
  renderBanks();
  renderHiddenRoutes();
  if (state.bankBump) {
    const t = 1 - state.bankBump.life / state.bankBump.maxLife;
    ctx.strokeStyle = `rgba(235, 252, 255, ${(1 - t) * 0.65})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.bankBump.x, state.bankBump.y, 10 + t * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.hitCooldown <= 0 || Math.floor(state.hitCooldown * 18) % 2 === 0) {
    renderBoat();
  }
  ctx.restore();

  if (state.routeToast) {
    const t = state.routeToast.life / state.routeToast.maxLife;
    const alpha = Math.min(1, t * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(16, 35, 41, 0.88)";
    ctx.beginPath();
    ctx.roundRect(BASE_WIDTH / 2 - 135, 24, 270, 38, 19);
    ctx.fill();
    ctx.strokeStyle = "rgba(244, 214, 128, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffe699";
    ctx.font = "600 15px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.routeToast.text, BASE_WIDTH / 2, 43);
    ctx.restore();
  }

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
