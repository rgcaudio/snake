const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreValue = document.getElementById("scoreValue");
const bestValue = document.getElementById("bestValue");
const speedValue = document.getElementById("speedValue");
const statusText = document.getElementById("statusText");
const footerStatus = document.getElementById("footerStatus");
const headlineStatus = document.getElementById("headlineStatus");
const toggleButton = document.getElementById("toggleButton");
const restartButton = document.getElementById("restartButton");
const directionButtons = document.querySelectorAll("[data-dir]");

const gridCount = 20;
const tileSize = canvas.width / gridCount;
const storageKey = "signal-snake-best-score";
const baseStep = 150;
const minStep = 72;

const directionMap = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const oppositeMap = {
  up: "down",
  down: "up",
  left: "right",
  right: "left"
};

const state = {
  snake: [],
  direction: "right",
  pendingDirection: "right",
  food: null,
  running: false,
  gameOver: false,
  score: 0,
  best: Number(localStorage.getItem(storageKey) || 0),
  lastTick: 0,
  accumulator: 0,
  swipeStart: null
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function cellsOverlap(a, b) {
  return a.x === b.x && a.y === b.y;
}

function getCurrentStep() {
  return Math.max(minStep, baseStep - state.score * 5);
}

function updateLabels(message, headline = message, footer = message) {
  statusText.textContent = message;
  headlineStatus.textContent = headline;
  footerStatus.textContent = footer;
}

function updateHud() {
  scoreValue.textContent = String(state.score);
  bestValue.textContent = String(state.best);
  speedValue.textContent = (baseStep / getCurrentStep()).toFixed(1) + "x";
}

function createInitialSnake() {
  state.snake = [
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 }
  ];
  state.direction = "right";
  state.pendingDirection = "right";
}

function placeFood() {
  let nextFood;
  do {
    nextFood = {
      x: Math.floor(Math.random() * gridCount),
      y: Math.floor(Math.random() * gridCount)
    };
  } while (state.snake.some((segment) => cellsOverlap(segment, nextFood)));

  state.food = nextFood;
}

function persistBest() {
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(storageKey, String(state.best));
  }
}

function resetGame() {
  createInitialSnake();
  placeFood();
  state.running = false;
  state.gameOver = false;
  state.score = 0;
  state.lastTick = 0;
  state.accumulator = 0;
  toggleButton.textContent = "Start Run";
  updateHud();
  updateLabels("Press Start Run to begin.", "Stand by", "Ready for launch");
}

function startGame() {
  if (state.gameOver) {
    resetGame();
  }
  state.running = true;
  toggleButton.textContent = "Pause";
  updateLabels("Signal live. Stay ahead of your tail.", "Running", "Run active");
}

function pauseGame() {
  state.running = false;
  toggleButton.textContent = "Resume";
  updateLabels("Paused. Space or Start Run resumes play.", "Paused", "Run paused");
}

function endGame() {
  state.running = false;
  state.gameOver = true;
  persistBest();
  updateHud();
  toggleButton.textContent = "Play Again";
  updateLabels("Collision detected. Press Play Again or R to restart.", "Signal lost", "Run terminated");
}

function queueDirection(nextDirection) {
  if (!directionMap[nextDirection]) {
    return;
  }

  const basis = state.pendingDirection || state.direction;
  if (oppositeMap[basis] === nextDirection) {
    return;
  }

  state.pendingDirection = nextDirection;
}

function moveSnake() {
  state.direction = state.pendingDirection;
  const head = state.snake[0];
  const delta = directionMap[state.direction];
  const nextHead = {
    x: head.x + delta.x,
    y: head.y + delta.y
  };

  const hitsWall =
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= gridCount ||
    nextHead.y >= gridCount;

  const grows = cellsOverlap(nextHead, state.food);
  const collisionBody = grows ? state.snake : state.snake.slice(0, -1);
  const hitsSelf = collisionBody.some((segment) => cellsOverlap(segment, nextHead));

  if (hitsWall || hitsSelf) {
    endGame();
    return;
  }

  state.snake.unshift(nextHead);

  if (grows) {
    state.score += 1;
    persistBest();
    placeFood();
    updateHud();
    updateLabels("Signal core collected. Pace increased.", "Hot streak", "Core captured");
    return;
  }

  state.snake.pop();
  updateHud();
}

function roundRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const fieldGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  fieldGradient.addColorStop(0, "#143538");
  fieldGradient.addColorStop(1, "#071114");
  ctx.fillStyle = fieldGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;

  for (let index = 1; index < gridCount; index += 1) {
    const offset = index * tileSize;
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, offset);
    ctx.lineTo(canvas.width, offset);
    ctx.stroke();
  }
}

function drawFood() {
  const centerX = state.food.x * tileSize + tileSize / 2;
  const centerY = state.food.y * tileSize + tileSize / 2;
  const glow = ctx.createRadialGradient(centerX, centerY, 3, centerX, centerY, tileSize / 2);
  glow.addColorStop(0, "#fff6c9");
  glow.addColorStop(0.4, "#ffd447");
  glow.addColorStop(1, "#ff7b72");

  ctx.fillStyle = glow;
  ctx.shadowBlur = 18;
  ctx.shadowColor = "rgba(255, 212, 71, 0.55)";
  ctx.beginPath();
  ctx.arc(centerX, centerY, tileSize * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawHeadDetails(x, y) {
  const eyeX = state.direction === "left" ? 10 : state.direction === "right" ? tileSize - 16 : 13;
  const eyeTop = state.direction === "up" ? 9 : 12;
  const eyeBottom = state.direction === "down" ? tileSize - 15 : tileSize - 18;

  ctx.fillStyle = "#081310";
  ctx.beginPath();
  ctx.arc(x + eyeX, y + eyeTop, 3, 0, Math.PI * 2);
  ctx.arc(x + eyeX, y + eyeBottom, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnake() {
  state.snake.forEach((segment, index) => {
    const x = segment.x * tileSize;
    const y = segment.y * tileSize;
    const isHead = index === 0;
    const radius = isHead ? 12 : 10;
    const fill = ctx.createLinearGradient(x, y, x + tileSize, y + tileSize);

    fill.addColorStop(0, isHead ? "#7df6d2" : "#49f4c7");
    fill.addColorStop(1, isHead ? "#d8fff4" : "#1ba985");

    ctx.fillStyle = fill;
    ctx.shadowBlur = isHead ? 20 : 12;
    ctx.shadowColor = "rgba(73, 244, 199, 0.34)";
    roundRect(x + 3, y + 3, tileSize - 6, tileSize - 6, radius);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (isHead) {
      drawHeadDetails(x, y);
    }
  });
}

function drawOverlay() {
  if (state.running) {
    return;
  }

  ctx.fillStyle = "rgba(2, 6, 10, 0.38)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f5f2e8";
  ctx.font = "700 48px 'Avenir Next Condensed', 'Trebuchet MS', sans-serif";
  ctx.fillText(state.gameOver ? "Signal Lost" : "Stand By", canvas.width / 2, canvas.height / 2 - 18);

  ctx.fillStyle = "#9db0b5";
  ctx.font = "22px 'Avenir Next Condensed', 'Trebuchet MS', sans-serif";
  const prompt = state.gameOver ? "Press Play Again or R to re-arm." : "Press Start Run or Space to begin.";
  ctx.fillText(prompt, canvas.width / 2, canvas.height / 2 + 24);
}

function draw() {
  drawGrid();
  drawFood();
  drawSnake();
  drawOverlay();
}

function tick(timestamp) {
  if (!state.lastTick) {
    state.lastTick = timestamp;
  }

  const delta = clamp(timestamp - state.lastTick, 0, 40);
  state.lastTick = timestamp;

  if (state.running) {
    state.accumulator += delta;
    const step = getCurrentStep();

    while (state.accumulator >= step && state.running) {
      moveSnake();
      state.accumulator -= step;
    }
  }

  draw();
  requestAnimationFrame(tick);
}

function toggleGame() {
  if (state.running) {
    pauseGame();
  } else {
    startGame();
  }
}

function handleKeydown(event) {
  const key = event.key.toLowerCase();

  if (key === "arrowup" || key === "w") {
    event.preventDefault();
    queueDirection("up");
  }
  if (key === "arrowdown" || key === "s") {
    event.preventDefault();
    queueDirection("down");
  }
  if (key === "arrowleft" || key === "a") {
    event.preventDefault();
    queueDirection("left");
  }
  if (key === "arrowright" || key === "d") {
    event.preventDefault();
    queueDirection("right");
  }
  if (event.code === "Space") {
    event.preventDefault();
    toggleGame();
  }
  if (key === "r") {
    event.preventDefault();
    resetGame();
  }
}

function startSwipe(event) {
  const touch = event.changedTouches[0];
  state.swipeStart = { x: touch.clientX, y: touch.clientY };
}

function finishSwipe(event) {
  if (!state.swipeStart) {
    return;
  }

  const touch = event.changedTouches[0];
  const dx = touch.clientX - state.swipeStart.x;
  const dy = touch.clientY - state.swipeStart.y;
  state.swipeStart = null;

  if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    queueDirection(dx > 0 ? "right" : "left");
  } else {
    queueDirection(dy > 0 ? "down" : "up");
  }

  if (!state.running && !state.gameOver) {
    startGame();
  }
}

directionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    queueDirection(button.dataset.dir);
    if (!state.running && !state.gameOver) {
      startGame();
    }
  });
});

window.addEventListener("keydown", handleKeydown, { passive: false });
canvas.addEventListener("touchstart", startSwipe, { passive: true });
canvas.addEventListener("touchend", finishSwipe, { passive: true });
toggleButton.addEventListener("click", toggleGame);
restartButton.addEventListener("click", resetGame);

resetGame();
draw();
requestAnimationFrame(tick);
