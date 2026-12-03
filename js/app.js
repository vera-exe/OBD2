import { buildPrompt } from "./prompt.js";
import { callProxy } from "./api.js";
import {
  localDiagnose,
  LABELS,
  RECOMMENDATIONS,
  DANGER
} from "./local-diagnosis.js";

function renderVotes(input) {
  const scores = localDiagnose(input);
  const votesBlock = document.getElementById("votes-block");
  const votesList = document.getElementById("votes-list");
  votesList.innerHTML = "";

  const maxScore = Math.max(...Object.values(scores), 1);
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);

  sorted.forEach(([key, value]) => {
    const row = document.createElement("div");
    row.className = "vote-row";

    const label = document.createElement("div");
    label.className = "vote-label";
    label.textContent = LABELS[key];

    const bar = document.createElement("div");
    bar.className = "vote-bar";
    const fill = document.createElement("div");
    fill.className = "vote-fill";
    fill.style.width = (value / maxScore) * 100 + "%";
    bar.appendChild(fill);

    const score = document.createElement("div");
    score.className = "vote-score";
    score.textContent = value;

    row.appendChild(label);
    row.appendChild(bar);
    row.appendChild(score);
    votesList.appendChild(row);
  });

  votesBlock.style.display = "block";
}

function renderLocalFallback(input, reason) {
  const scores = localDiagnose(input);
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const key = best[0];
  const isOk = best[1] === 0;
  const diagnosisKey = isOk ? "ok" : key;

  const diagnosis = document.getElementById("diagnosis-text");
  diagnosis.textContent = LABELS[diagnosisKey];
  diagnosis.className = "diagnosis";
  if (isOk) diagnosis.classList.add("ok");
  else if (DANGER.includes(diagnosisKey)) diagnosis.classList.add("danger");
  else diagnosis.classList.add("warn");

  document.getElementById("recommendation").textContent = RECOMMENDATIONS[diagnosisKey];

  const note = document.getElementById("source-note");
  note.textContent = "Прокси недоступен, показано локальное заключение. " + (reason || "");
  note.className = "source-note error";

  renderVotes(input);
}

async function showResult(input) {
  const resultCard = document.getElementById("result");
  const diagnosis = document.getElementById("diagnosis-text");
  const recommendation = document.getElementById("recommendation");
  const note = document.getElementById("source-note");
  const loader = document.getElementById("loader");
  const votesBlock = document.getElementById("votes-block");
  const buttons = document.querySelectorAll(".example-btn");

  resultCard.classList.add("visible");
  loader.classList.add("visible");
  diagnosis.textContent = "";
  diagnosis.className = "diagnosis";
  recommendation.textContent = "";
  note.textContent = "";
  note.className = "source-note";
  votesBlock.style.display = "none";
  buttons.forEach((button) => { button.disabled = true; });

  try {
    const prompt = await buildPrompt(input);
    const answer = await callProxy(prompt);

    loader.classList.remove("visible");
    diagnosis.textContent = "Заключение ИИ";
    diagnosis.className = "diagnosis";
    recommendation.textContent = answer;
    renderVotes(input);
  } catch (error) {
    loader.classList.remove("visible");
    renderLocalFallback(input, error.message);
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }

  resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function init() {
  const response = await fetch("../data/examples.json");
  if (!response.ok) {
    throw new Error("Не удалось загрузить примеры: HTTP " + response.status);
  }
  const examples = await response.json();
  const examplesDiv = document.getElementById("examples");

  examples.forEach((example) => {
    const button = document.createElement("button");
    button.className = "example-btn";

    const label = document.createElement("span");
    label.className = "label";
    label.textContent = example.name;

    const description = document.createElement("span");
    description.className = "desc";
    description.textContent = example.desc;

    button.appendChild(label);
    button.appendChild(description);
    button.addEventListener("click", () => showResult(example.input));
    examplesDiv.appendChild(button);
  });
}

init().catch((error) => {
  const examplesDiv = document.getElementById("examples");
  examplesDiv.textContent = "Не удалось загрузить примеры: " + error.message;
});
