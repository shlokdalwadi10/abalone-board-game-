
const board = document.getElementById("board");
const message = document.getElementById("game-message");
const turnIndicator = document.getElementById("turn-indicator");

const whiteScore = document.getElementById("white-score");
const blackScore = document.getElementById("black-score");

const directions = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1]
];

let cells = new Map();
let selected = [];
let currentPlayer = "white";
let captured = {
  white: 0,
  black: 0
};
let gameOver = false;

const key = (q, r) => `${q},${r}`;

function exists(q, r) {
  return (
    Math.max(
      Math.abs(q),
      Math.abs(r),
      Math.abs(q + r)
    ) <= 4
  );
}

function getCell(q, r) {
  return cells.get(key(q, r)) || null;
}

function setCell(q, r, color) {
  cells.set(key(q, r), color);
}

function createBoard() {
  board.innerHTML = "";
  cells.clear();

  for (let r = -4; r <= 4; r++) {
    const minQ = Math.max(-4, -r - 4);
    const maxQ = Math.min(4, -r + 4);

    for (let q = minQ; q <= maxQ; q++) {
      const hole = document.createElement("button");

      hole.className = "hole";
      hole.type = "button";

      const x = ((q + r / 2 + 4) / 8) * 100;
      const y = ((r + 4) / 8) * 100;

      hole.style.left = `${x}%`;
      hole.style.top = `${y}%`;

      hole.dataset.q = q;
      hole.dataset.r = r;

      hole.setAttribute(
        "aria-label",
        `Board position ${q}, ${r}`
      );

      hole.addEventListener("click", () => {
        selectMarble(q, r);
      });

      board.appendChild(hole);
      setCell(q, r, null);
    }
  }
}

function setupPieces() {
  // White: Player 1
  // Bottom two rows and three central marbles.

  for (let r = 3; r <= 4; r++) {
    for (let q = Math.max(-4, -r - 4);
         q <= Math.min(4, -r + 4); q++) {
      setCell(q, r, "white");
    }
  }

  for (let q = -2; q <= 0; q++) {
    setCell(q, 2, "white");
  }

  // Black: Player 2
  // Top two rows and three central marbles.

  for (let r = -4; r <= -3; r++) {
    for (let q = Math.max(-4, -r - 4);
         q <= Math.min(4, -r + 4); q++) {
      setCell(q, r, "black");
    }
  }

  for (let q = 0; q <= 2; q++) {
    setCell(q, -2, "black");
  }
}

function renderBoard() {
  board.querySelectorAll(".hole").forEach(hole => {
    const q = Number(hole.dataset.q);
    const r = Number(hole.dataset.r);
    const color = getCell(q, r);

    hole.innerHTML = "";
    hole.classList.remove("selected");

    if (selected.some(p => p.q === q && p.r === r)) {
      hole.classList.add("selected");
    }

    if (color) {
      const marble = document.createElement("span");
      marble.className = `marble ${color}-marble`;
      hole.appendChild(marble);
    }
  });

  updateScores();
  updateTrays();
  updateTurn();
}

function selectMarble(q, r) {
  if (gameOver) return;

  const color = getCell(q, r);

  if (!color) {
    message.textContent = "Select a marble first.";
    return;
  }

  if (color !== currentPlayer) {
    message.textContent = "Select your own marbles!";
    return;
  }

  const existing = selected.findIndex(
    p => p.q === q && p.r === r
  );

  if (existing !== -1) {
    selected.splice(existing, 1);
    renderBoard();
    return;
  }

  if (selected.length >= 3) {
    message.textContent = "You can select up to 3 marbles.";
    return;
  }

  const candidate = [...selected, { q, r }];

  if (!validSelection(candidate)) {
    message.textContent =
      "Choose adjacent marbles in one straight line.";
    return;
  }

  selected = candidate;
  renderBoard();

  message.textContent =
    `${selected.length} marble(s) selected. Choose a direction.`;
}

function validSelection(group) {
  if (group.length <= 1) return true;

  let axis = null;

  for (let i = 0; i < group.length; i++) {
    for (let j = i + 1; j < group.length; j++) {
      const dq = group[j].q - group[i].q;
      const dr = group[j].r - group[i].r;

      const distance = Math.max(
        Math.abs(dq),
        Math.abs(dr),
        Math.abs(dq + dr)
      );

      if (distance === 1) {
        const candidate = [dq, dr];

        if (axis && !sameAxis(axis, candidate)) {
          return false;
        }

        axis = candidate;
      }
    }
  }

  if (!axis) return false;

  // All pieces must lie on the same straight line.
  for (const p of group) {
    const dq = p.q - group[0].q;
    const dr = p.r - group[0].r;

    if (dq * axis[1] !== dr * axis[0]) {
      return false;
    }
  }

  // No gaps are allowed.
  const sorted = [...group].sort((a, b) => {
    return (a.q - b.q) * axis[0] +
           (a.r - b.r) * axis[1];
  });

  for (let i = 1; i < sorted.length; i++) {
    const dq = sorted[i].q - sorted[i - 1].q;
    const dr = sorted[i].r - sorted[i - 1].r;

    const distance = Math.max(
      Math.abs(dq),
      Math.abs(dr),
      Math.abs(dq + dr)
    );

    if (distance !== 1) return false;
  }

  return true;
}

function sameAxis(a, b) {
  return (
    (a[0] === b[0] && a[1] === b[1]) ||
    (a[0] === -b[0] && a[1] === -b[1])
  );
}

function moveGroup(directionIndex) {
  if (gameOver) return;

  if (selected.length === 0) {
    message.textContent = "Select your marbles first.";
    return;
  }

  const [dq, dr] = directions[directionIndex];

  const group = [...selected];

  const inline = group.length === 1 ||
    isInline(group, dq, dr);

  const result = inline
    ? performInline(group, dq, dr)
    : performBroadside(group, dq, dr);

  if (!result.success) {
    message.textContent = result.message;
    return;
  }

  selected = [];

  renderBoard();

  if (result.capturedPiece) {
    animateCapture(
      result.capturedPiece.from,
      result.capturedPiece.color,
      result.captureIndex
    );
  }

  if (captured.white >= 6 || captured.black >= 6) {
    gameOver = true;

    const winner = captured.white >= 6
      ? "WHITE PLAYER"
      : "BLACK PLAYER";

    message.textContent = `${winner} WINS!`;
    turnIndicator.innerHTML = `🏆 ${winner} WINS!`;
    return;
  }

  currentPlayer =
    currentPlayer === "white" ? "black" : "white";

  renderBoard();

  message.textContent =
    `${currentPlayer.toUpperCase()} PLAYER'S TURN`;
}

function isInline(group, dq, dr) {
  if (group.length === 1) return true;

  const first = group[0];
  const second = group[1];

  return sameAxis(
    [second.q - first.q, second.r - first.r],
    [dq, dr]
  );
}

function performInline(group, dq, dr) {
  const sorted = [...group].sort((a, b) => {
    return (b.q - a.q) * dq +
           (b.r - a.r) * dr;
  });

  const front = sorted[0];

  let q = front.q + dq;
  let r = front.r + dr;

  const opponent = currentPlayer === "white"
    ? "black"
    : "white";

  const opponentPieces = [];

  while (exists(q, r) && getCell(q, r) === opponent) {
    opponentPieces.push({ q, r });
    q += dq;
    r += dr;
  }

  // An opponent line must be smaller than our group.
  if (opponentPieces.length > 0) {
    if (
      opponentPieces.length >= group.length ||
      opponentPieces.length > 2
    ) {
      return {
        success: false,
        message: "You need more marbles to push that line."
      };
    }

    // An own marble cannot be pushed.
    if (exists(q, r) && getCell(q, r)) {
      return {
        success: false,
        message: "The opponent's line is blocked."
      };
    }
  } else if (exists(q, r) && getCell(q, r)) {
    return {
      success: false,
      message: "That position is occupied."
    };
  }

  // Save the capture animation source.
  let capturedPiece = null;
  let captureIndex = null;

  if (opponentPieces.length > 0) {
    const last = opponentPieces[opponentPieces.length - 1];
    const beyondQ = last.q + dq;
    const beyondR = last.r + dr;

    if (!exists(beyondQ, beyondR)) {
      capturedPiece = {
        from: { q: last.q, r: last.r },
        color: opponent
      };

      captureIndex = captured[currentPlayer];
      captured[currentPlayer]++;
    }
  }

  // Remove the opponent line.
  for (const p of opponentPieces) {
    setCell(p.q, p.r, null);
  }

  // Move opponent pieces from front to back.
  for (let i = opponentPieces.length - 1; i >= 0; i--) {
    const p = opponentPieces[i];
    const nq = p.q + dq;
    const nr = p.r + dr;

    if (exists(nq, nr)) {
      setCell(nq, nr, opponent);
    }
  }

  // Move own marbles, front first.
  for (const p of sorted) {
    setCell(p.q, p.r, null);
  }

  for (const p of sorted) {
    setCell(p.q + dq, p.r + dr, currentPlayer);
  }

  return {
    success: true,
    capturedPiece,
    captureIndex
  };
}

function performBroadside(group, dq, dr) {
  const destinations = group.map(p => ({
    q: p.q + dq,
    r: p.r + dr
  }));

  for (const p of destinations) {
    if (!exists(p.q, p.r) || getCell(p.q, p.r)) {
      return {
        success: false,
        message: "Broadside movement is blocked."
      };
    }
  }

  for (const p of group) {
    setCell(p.q, p.r, null);
  }

  for (const p of destinations) {
    setCell(p.q, p.r, currentPlayer);
  }

  return { success: true };
}

/* CAPTURE ANIMATION */

function animateCapture(from, color, index) {
  const source = board.querySelector(
    `.hole[data-q="${from.q}"][data-r="${from.r}"] .marble`
  );

  const destination = document.querySelector(
    `#${currentPlayer}-tray .capture-slot[data-index="${index}"]`
  );

  if (!source || !destination) return;

  const sourceRect = source.getBoundingClientRect();
  const destinationRect = destination.getBoundingClientRect();

  const flying = document.createElement("span");

  flying.className = `marble ${color}-marble`;
  flying.style.position = "fixed";
  flying.style.left = `${sourceRect.left}px`;
  flying.style.top = `${sourceRect.top}px`;
  flying.style.width = `${sourceRect.width}px`;
  flying.style.height = `${sourceRect.height}px`;
  flying.style.zIndex = "9999";
  flying.style.pointerEvents = "none";

  document.body.appendChild(flying);

  const dx =
    destinationRect.left + destinationRect.width / 2 -
    (sourceRect.left + sourceRect.width / 2);

  const dy =
    destinationRect.top + destinationRect.height / 2 -
    (sourceRect.top + sourceRect.height / 2);

  const animation = flying.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 45}px) scale(1.2)`,
        offset: 0.5
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(.65)`
      }
    ],
    {
      duration: 650,
      easing: "ease-in-out"
    }
  );

  animation.onfinish = () => flying.remove();
}

/* SCORE AND TRAYS */

function updateScores() {
  whiteScore.textContent = `${captured.white} / 6`;
  blackScore.textContent = `${captured.black} / 6`;
}

function createTray(containerId, count, color) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";

  for (let i = 0; i < 6; i++) {
    const slot = document.createElement("div");
    slot.className = "capture-slot";
    slot.dataset.index = i;

    if (i < count) {
      const marble = document.createElement("span");
      marble.className = `marble ${color}-marble`;
      slot.appendChild(marble);
    }

    container.appendChild(slot);
  }
}

function updateTrays() {
  // White player's tray contains captured black marbles.
  createTray("white-tray", captured.white, "black");
  // Black player's tray contains captured white marbles.
  createTray("black-tray", captured.black, "white");

  createTray("white-mobile-tray", captured.white, "black");
  createTray("black-mobile-tray", captured.black, "white");
}

function updateTurn() {
  const isWhite = currentPlayer === "white";

  turnIndicator.innerHTML = `
    <span class="turn-marble ${currentPlayer}-marble"></span>
    ${isWhite ? "WHITE" : "BLACK"} PLAYER'S TURN
  `;
}

/* BUTTON EVENTS */

document.querySelectorAll("[data-direction]").forEach(button => {
  button.addEventListener("click", () => {
    moveGroup(Number(button.dataset.direction));
  });
});

document.getElementById("clear-selection").addEventListener(
  "click",
  () => {
    selected = [];
    renderBoard();
    message.textContent = "Selection cleared.";
  }
);

document.getElementById("new-game").addEventListener(
  "click",
  () => {
    if (!confirm("Start a new Abalone game?")) return;
    startGame();
  }
);

/* START GAME */

function startGame() {
  selected = [];

  currentPlayer = "white";

  captured = {
    white: 0,
    black: 0
  };

  gameOver = false;

  createBoard();
  setupPieces();
  renderBoard();

  message.textContent =
    "Select 1 to 3 connected marbles.";

}

startGame();
