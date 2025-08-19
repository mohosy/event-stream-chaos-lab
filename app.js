const epsInput = document.getElementById("epsInput");
const consumersInput = document.getElementById("consumersInput");
const retryInput = document.getElementById("retryInput");

const epsValue = document.getElementById("epsValue");
const consumersValue = document.getElementById("consumersValue");
const retryValue = document.getElementById("retryValue");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const brokerBtn = document.getElementById("brokerBtn");
const consumerBtn = document.getElementById("consumerBtn");
const resetBtn = document.getElementById("resetBtn");

const backlogText = document.getElementById("backlogText");
const processedText = document.getElementById("processedText");
const retryQueueText = document.getElementById("retryQueueText");
const lossText = document.getElementById("lossText");

const canvas = document.getElementById("viz");
const ctx = canvas.getContext("2d");

let running = false;
let backlog = 0;
let retryQueue = 0;
let processed = 0;
let loss = 0;
let brokerDownTicks = 0;
let consumerSlowTicks = 0;

function reset() {
  backlog = 0;
  retryQueue = 0;
  processed = 0;
  loss = 0;
  brokerDownTicks = 0;
  consumerSlowTicks = 0;
  draw();
  updateMetrics();
}

function step() {
  if (!running) return;

  const eps = Number(epsInput.value);
  const consumers = Number(consumersInput.value);
  const retryBudget = Number(retryInput.value);

  const ingress = eps / 12;
  backlog += ingress;

  let capacity = consumers * 9;
  if (consumerSlowTicks > 0) {
    capacity *= 0.45;
    consumerSlowTicks -= 1;
  }
  if (brokerDownTicks > 0) {
    capacity *= 0.1;
    brokerDownTicks -= 1;
  }

  const transientFail = Math.max(0, Math.round((capacity * 0.08 + Math.random() * 3) * (brokerDownTicks > 0 ? 2 : 1)));
  retryQueue += transientFail;

  let work = Math.min(backlog, capacity);
  backlog -= work;

  const retriable = Math.min(retryQueue, Math.round(capacity * 0.35));
  retryQueue -= retriable;
  work += retriable;

  const hardFail = Math.round(work * 0.03);
  const maxRetry = Math.max(0, retryBudget - 1);

  if (maxRetry <= 0) {
    loss += hardFail;
  } else {
    retryQueue += hardFail;
    if (retryQueue > 1600) {
      const overflow = retryQueue - 1600;
      retryQueue = 1600;
      loss += overflow;
    }
  }

  processed += Math.max(0, work - hardFail);

  if (backlog > 5000) {
    const dropped = backlog - 5000;
    backlog = 5000;
    loss += dropped;
  }

  draw();
  updateMetrics();
  requestAnimationFrame(step);
}

function updateMetrics() {
  backlogText.textContent = Math.round(backlog).toString();
  processedText.textContent = Math.round(processed).toString();
  retryQueueText.textContent = Math.round(retryQueue).toString();
  lossText.textContent = Math.round(loss).toString();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0a1217";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const vals = [backlog, processed * 0.1, retryQueue * 2.2, loss * 3.2];
  const labels = ["Backlog", "Processed", "RetryQ", "Loss"];
  const colors = ["#9ad7ff", "#8cf7c5", "#ffd166", "#ff8da5"];

  const max = Math.max(1, ...vals);

  vals.forEach((v, i) => {
    const x = 120 + i * 190;
    const h = (v / max) * 280;
    const y = 520 - h;

    ctx.fillStyle = colors[i];
    ctx.fillRect(x, y, 120, h);

    ctx.fillStyle = "#deedf7";
    ctx.font = "12px monospace";
    ctx.fillText(labels[i], x + 24, 545);
    ctx.fillText(Math.round(v).toString(), x + 26, y - 8);
  });

  if (brokerDownTicks > 0 || consumerSlowTicks > 0) {
    ctx.fillStyle = "#ff8da5";
    ctx.font = "bold 13px monospace";
    const msg = brokerDownTicks > 0 ? "BROKER FAULT ACTIVE" : "CONSUMER SLOWDOWN ACTIVE";
    ctx.fillText(msg, 20, 28);
  }
}

function syncLabels() {
  epsValue.textContent = epsInput.value;
  consumersValue.textContent = consumersInput.value;
  retryValue.textContent = retryInput.value;
}

[epsInput, consumersInput, retryInput].forEach((el) => el.addEventListener("input", syncLabels));

startBtn.addEventListener("click", () => {
  if (running) return;
  running = true;
  step();
});

pauseBtn.addEventListener("click", () => {
  running = false;
});

brokerBtn.addEventListener("click", () => {
  brokerDownTicks = 180;
});

consumerBtn.addEventListener("click", () => {
  consumerSlowTicks = 220;
});

resetBtn.addEventListener("click", () => {
  running = false;
  reset();
});

syncLabels();
reset();
