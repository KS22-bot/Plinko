const canvas = document.getElementById("plinkoCanvas");
const ctx = canvas.getContext("2d");

const balanceEl = document.getElementById("balance");
const lastWinEl = document.getElementById("lastWin");
const streakEl = document.getElementById("streak");
const betInput = document.getElementById("bet");
const dropButton = document.getElementById("dropBall");
const autoButton = document.getElementById("autoDrop");
const resetButton = document.getElementById("reset");
const halveButton = document.getElementById("halveBet");
const doubleButton = document.getElementById("doubleBet");
const riskButtons = [...document.querySelectorAll("[data-risk]")];

const board = {
  width: 840,
  height: 960,
  rows: 11,
  pegRadius: 6,
  ballRadius: 13,
  gravity: 0.28,
  friction: 0.997,
  bounce: 0.72,
};

const palettes = {
  pegs: ["#ffffff", "#d9c4ff", "#97ead2", "#f7d27d"],
  slots: ["#ff9fb7", "#f7d27d", "#97ead2", "#b996f6", "#8f61d8"],
};

const multipliers = {
  low: [1.6, 1.3, 1.1, 0.8, 0.5, 0.3, 0.5, 0.8, 1.1, 1.3, 1.6],
  medium: [4, 2, 1.5, 1, 0.6, 0.2, 0.6, 1, 1.5, 2, 4],
  high: [12, 5, 2, 0.8, 0.3, 0.1, 0.3, 0.8, 2, 5, 12],
};

let state = {
  balance: 1000,
  lastWin: 0,
  streak: 0,
  risk: "low",
  balls: [],
  particles: [],
  auto: false,
  lastAutoDrop: 0,
};

let pegs = [];
let slots = [];

function money(value) {
  return `$${Math.round(value).toLocaleString()}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildBoard() {
  pegs = [];
  const top = 130;
  const rowGap = 58;
  const colGap = 66;

  for (let row = 0; row < board.rows; row += 1) {
    const count = row + 3;
    const rowWidth = (count - 1) * colGap;
    const startX = board.width / 2 - rowWidth / 2;
    const y = top + row * rowGap;

    for (let col = 0; col < count; col += 1) {
      pegs.push({
        x: startX + col * colGap,
        y,
        r: board.pegRadius,
        color: palettes.pegs[(row + col) % palettes.pegs.length],
      });
    }
  }

  const values = multipliers[state.risk];
  const slotTop = 805;
  const slotWidth = board.width / values.length;
  slots = values.map((value, index) => ({
    x: index * slotWidth,
    y: slotTop,
    width: slotWidth,
    height: 118,
    value,
    color: palettes.slots[index % palettes.slots.length],
  }));
}

function updateHud() {
  balanceEl.textContent = money(state.balance);
  lastWinEl.textContent = money(state.lastWin);
  streakEl.textContent = state.streak;
}

function getBet() {
  const value = Number.parseInt(betInput.value, 10) || 5;
  return clamp(value, 5, 500);
}

function setBet(value) {
  betInput.value = clamp(Math.round(value / 5) * 5, 5, 500);
}

function dropBall() {
  const bet = getBet();
  setBet(bet);

  if (state.balance < bet || state.balls.length > 14) return;

  state.balance -= bet;
  state.balls.push({
    x: board.width / 2 + (Math.random() - 0.5) * 44,
    y: 58,
    vx: (Math.random() - 0.5) * 1.3,
    vy: 0,
    r: board.ballRadius,
    bet,
    settled: false,
    color: Math.random() > 0.5 ? "#ff9fb7" : "#f7d27d",
  });
  updateHud();
}

function settleBall(ball) {
  const slotIndex = clamp(Math.floor(ball.x / (board.width / slots.length)), 0, slots.length - 1);
  const slot = slots[slotIndex];
  const win = ball.bet * slot.value;

  state.balance += win;
  state.lastWin = win;
  state.streak = win > ball.bet ? state.streak + 1 : 0;

  for (let i = 0; i < 20; i += 1) {
    state.particles.push({
      x: ball.x,
      y: slot.y + 24,
      vx: (Math.random() - 0.5) * 6,
      vy: -Math.random() * 6 - 2,
      life: 42,
      color: slot.color,
    });
  }

  updateHud();
}

function tick(timestamp) {
  if (state.auto && timestamp - state.lastAutoDrop > 680) {
    dropBall();
    state.lastAutoDrop = timestamp;
  }

  for (const ball of state.balls) {
    ball.vy += board.gravity;
    ball.vx *= board.friction;
    ball.vy *= board.friction;
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x < ball.r) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx) * board.bounce;
    }
    if (ball.x > board.width - ball.r) {
      ball.x = board.width - ball.r;
      ball.vx = -Math.abs(ball.vx) * board.bounce;
    }

    for (const peg of pegs) {
      const dx = ball.x - peg.x;
      const dy = ball.y - peg.y;
      const distance = Math.hypot(dx, dy);
      const minDistance = ball.r + peg.r;

      if (distance < minDistance && distance > 0) {
        const nx = dx / distance;
        const ny = dy / distance;
        const overlap = minDistance - distance;
        const impact = ball.vx * nx + ball.vy * ny;

        ball.x += nx * overlap;
        ball.y += ny * overlap;
        ball.vx -= (1 + board.bounce) * impact * nx;
        ball.vy -= (1 + board.bounce) * impact * ny;
        ball.vx += nx * 0.42 + (Math.random() - 0.5) * 0.28;
      }
    }

    if (ball.y > 790 && !ball.settled) {
      ball.settled = true;
      settleBall(ball);
    }
  }

  state.balls = state.balls.filter((ball) => ball.y < board.height + 80);

  for (const particle of state.particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.18;
    particle.life -= 1;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  draw();
  requestAnimationFrame(tick);
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, board.width, board.height);
  gradient.addColorStop(0, "#fbf8ff");
  gradient.addColorStop(0.45, "#efe6ff");
  gradient.addColorStop(1, "#f7fff9");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, board.width, board.height);

  ctx.strokeStyle = "rgba(143, 97, 216, 0.14)";
  ctx.lineWidth = 1;
  for (let y = 36; y < board.height; y += 42) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(board.width - 28, y);
    ctx.stroke();
  }
}

function drawSlots() {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 22px Inter, system-ui, sans-serif";

  slots.forEach((slot) => {
    ctx.fillStyle = slot.color;
    roundedRect(slot.x + 5, slot.y, slot.width - 10, slot.height, 8);
    ctx.fill();

    ctx.fillStyle = "rgba(38, 26, 61, 0.88)";
    ctx.fillText(`${slot.value}x`, slot.x + slot.width / 2, slot.y + 48);

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(slot.x + slot.width - 2, slot.y + 10, 2, slot.height - 20);
  });
}

function drawPegs() {
  for (const peg of pegs) {
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r + 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(143, 97, 216, 0.16)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
    ctx.fillStyle = peg.color;
    ctx.fill();
  }
}

function drawBalls() {
  for (const ball of state.balls) {
    const shine = ctx.createRadialGradient(ball.x - 5, ball.y - 6, 2, ball.x, ball.y, ball.r + 5);
    shine.addColorStop(0, "#ffffff");
    shine.addColorStop(0.34, ball.color);
    shine.addColorStop(1, "#8f61d8");

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = shine;
    ctx.shadowColor = "rgba(38, 26, 61, 0.28)";
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawParticles() {
  for (const particle of state.particles) {
    ctx.globalAlpha = particle.life / 42;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = particle.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLauncher() {
  ctx.fillStyle = "rgba(38, 26, 61, 0.82)";
  ctx.font = "800 18px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("DROP ZONE", board.width / 2, 42);

  ctx.strokeStyle = "rgba(143, 97, 216, 0.52)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(board.width / 2 - 58, 70);
  ctx.lineTo(board.width / 2 + 58, 70);
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, board.width, board.height);
  drawBackground();
  drawLauncher();
  drawPegs();
  drawSlots();
  drawParticles();
  drawBalls();
}

dropButton.addEventListener("click", dropBall);
autoButton.addEventListener("click", () => {
  state.auto = !state.auto;
  autoButton.classList.toggle("active", state.auto);
});
resetButton.addEventListener("click", () => {
  state = { ...state, balance: 1000, lastWin: 0, streak: 0, balls: [], particles: [], auto: false };
  autoButton.classList.remove("active");
  updateHud();
});
halveButton.addEventListener("click", () => setBet(getBet() / 2));
doubleButton.addEventListener("click", () => setBet(getBet() * 2));
betInput.addEventListener("change", () => setBet(getBet()));

riskButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.risk = button.dataset.risk;
    riskButtons.forEach((item) => item.classList.toggle("active", item === button));
    buildBoard();
  });
});

buildBoard();
updateHud();
requestAnimationFrame(tick);