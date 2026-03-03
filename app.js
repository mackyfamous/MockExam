
// Global exam timer: 3 hours countdown, pauses on Submit, resumes on Next.
// Category ordering: categories sorted A→Z; questions randomized within each category.

const EXAM_DURATION_MS = 3 * 60 * 60 * 1000;
const DATA_SOURCE_MODE = "gdrive"; // "repo" or "gdrive"
const DATA_URL = "https://script.google.com/macros/s/AKfycbyHXEg7p-r4teU0DslPxPOMnhhkGCIZnPCMa_TdkDjWnP5xAExyTGFygUHyBLlE97mAtA/exec";     // used when mode is repo or gdrive

// ----- DOM -----
const screenStart = document.getElementById("screenStart");
const screenExam = document.getElementById("screenExam");
const screenResult = document.getElementById("screenResult");

const btnStart = document.getElementById("btnStart");
const btnShufflePreview = document.getElementById("btnShufflePreview");
const pillCount = document.getElementById("pillCount");
const previewList = document.getElementById("previewList");

const startHint = document.getElementById("startHint");
const startFeedback = document.getElementById("startFeedback");
const startFeedbackTitle = document.getElementById("startFeedbackTitle");
const startFeedbackBody = document.getElementById("startFeedbackBody");

const pillProgress = document.getElementById("pillProgress");
const pillScore = document.getElementById("pillScore");
const pillTimer = document.getElementById("pillTimer");

const pillCategory = document.getElementById("pillCategory");
const directionsText = document.getElementById("directionsText");

const qText = document.getElementById("qText");
const choicesForm = document.getElementById("choicesForm");

const btnPrev = document.getElementById("btnPrev");
const btnSubmit = document.getElementById("btnSubmit");
const btnNext = document.getElementById("btnNext");
const btnRestart = document.getElementById("btnRestart");

const feedbackBox = document.getElementById("feedbackBox");
const feedbackTitle = document.getElementById("feedbackTitle");
const feedbackBody = document.getElementById("feedbackBody");

const resultSummary = document.getElementById("resultSummary");
const reviewList = document.getElementById("reviewList");
const btnRetry = document.getElementById("btnRetry");
const btnBackToStart = document.getElementById("btnBackToStart");

// ----- State -----
let baseQuestions = []; // normalized
let exam = {
  questions: [],
  index: 0,
  userAnswers: [] // { selectedIndex, isCorrect, timeSubmittedMsLeft }
};

// Global exam timer state (countdown)
let examInterval = null;
let examRunning = false;
let examRemainingMs = EXAM_DURATION_MS;
let lastTickAt = null;

// ----- Utils -----
function show(screen) {
  screenStart.classList.add("hidden");
  screenExam.classList.add("hidden");
  screenResult.classList.add("hidden");
  screen.classList.remove("hidden");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shuffle(array) {
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatHMS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function setStartMessage(type, title, body) {
  startFeedback.style.display = "block";
  startFeedback.classList.remove("ok", "no", "warn");
  startFeedback.classList.add(type);
  startFeedbackTitle.textContent = title;
  startFeedbackBody.textContent = body;
}

function clearStartMessage() {
  startFeedback.style.display = "none";
  startFeedback.classList.remove("ok", "no", "warn");
  startFeedbackTitle.textContent = "";
  startFeedbackBody.textContent = "";
}

function normalizeQuestion(q, idx) {
  const text = (typeof q.text === "string") ? q.text : "";
  if (!q || !Array.isArray(q.choices) || q.choices.length < 2) {
    throw new Error(`Invalid question at index ${idx}. Needs choices[] (>=2).`);
  }

  const answerNum = Number(q.answer);
  if (!Number.isFinite(answerNum) || answerNum < 1 || answerNum > q.choices.length) {
    throw new Error(`Invalid answer at index ${idx}: answer="${q.answer}". Expected "1".."${q.choices.length}".`);
  }

  return {
    id: q.id ?? `${idx + 1}`,
    category: q.category ?? "Uncategorized",
    directions: q.directions ?? "",
    text,
    choices: q.choices,
    answerIndex: answerNum - 1,
    explanation: q.explanation ?? ""
  };
}

function computeScore() {
  let score = 0;
  for (const a of exam.userAnswers) if (a?.isCorrect) score++;
  return score;
}

function getSelectedIndex() {
  const checked = choicesForm.querySelector('input[name="choice"]:checked');
  return checked ? Number(checked.value) : null;
}

function groupAndRandomizeByCategory(questions) {
  const groups = {};
  for (const q of questions) {
    const cat = (q.category && String(q.category).trim()) ? String(q.category).trim() : "Uncategorized";
    (groups[cat] ??= []).push(q);
  }
  const cats = Object.keys(groups).sort((a,b)=>a.localeCompare(b));
  const out = [];
  for (const cat of cats) out.push(...shuffle(groups[cat]));
  return out;
}

// ----- Timer -----
function renderExamTimer() {
  pillTimer.textContent = `Time left: ${formatHMS(examRemainingMs)}`;
}

function startExamTimer() {
  if (examRunning) return;
  examRunning = true;
  lastTickAt = Date.now();

  if (examInterval) clearInterval(examInterval);
  examInterval = setInterval(() => {
    const now = Date.now();
    const delta = now - lastTickAt;
    lastTickAt = now;

    examRemainingMs -= delta;
    if (examRemainingMs <= 0) {
      examRemainingMs = 0;
      renderExamTimer();
      stopExamTimer();
      renderResults(true);
      return;
    }
    renderExamTimer();
  }, 250);

  renderExamTimer();
}

function pauseExamTimer() {
  if (!examRunning) return;
  const now = Date.now();
  examRemainingMs -= (now - lastTickAt);
  if (examRemainingMs < 0) examRemainingMs = 0;

  examRunning = false;
  lastTickAt = null;

  if (examInterval) {
    clearInterval(examInterval);
    examInterval = null;
  }
  renderExamTimer();
}

function stopExamTimer() {
  examRunning = false;
  lastTickAt = null;
  if (examInterval) {
    clearInterval(examInterval);
    examInterval = null;
  }
  renderExamTimer();
}

function resetExamTimer() {
  stopExamTimer();
  examRemainingMs = EXAM_DURATION_MS;
  renderExamTimer();
}

// ----- Rendering -----
function renderQuestion() {
  const q = exam.questions[exam.index];
  const total = exam.questions.length;

  pillProgress.textContent = `Question ${exam.index + 1} / ${total}`;
  pillScore.textContent = `Score: ${computeScore()}`;

  pillCategory.textContent = `Category: ${q.category}`;
  directionsText.textContent = q.directions ? `Directions: ${q.directions}` : `Directions: —`;

  qText.textContent = q.text && q.text.trim().length ? q.text : "(Choose the best option below)";

  choicesForm.innerHTML = "";
  const saved = exam.userAnswers[exam.index]?.selectedIndex ?? null;

  q.choices.forEach((choice, i) => {
    const id = `q_${exam.index}_c_${i}`;
    const label = document.createElement("label");
    label.className = "choice";
    label.setAttribute("for", id);

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "choice";
    radio.id = id;
    radio.value = String(i);
    if (saved === i) radio.checked = true;

    const span = document.createElement("div");
    span.textContent = choice;

    label.appendChild(radio);
    label.appendChild(span);
    choicesForm.appendChild(label);
  });

  btnPrev.disabled = exam.index === 0;
  btnNext.disabled = true;

  feedbackBox.style.display = "none";
  feedbackBox.classList.remove("ok", "no");
  feedbackTitle.textContent = "";
  feedbackBody.textContent = "";
}

function submitAnswer() {
  const q = exam.questions[exam.index];
  const selectedIndex = getSelectedIndex();

  if (selectedIndex === null) {
    alert("Please select an answer.");
    return;
  }

  // Pause timer on Submit (requirement)
  pauseExamTimer();

  const isCorrect = selectedIndex === q.answerIndex;
  exam.userAnswers[exam.index] = { selectedIndex, isCorrect, timeSubmittedMsLeft: examRemainingMs };

  feedbackBox.style.display = "block";
  feedbackBox.classList.add(isCorrect ? "ok" : "no");
  feedbackTitle.textContent = isCorrect ? "Correct ✅" : "Incorrect ❌";

  const correct = q.choices[q.answerIndex];
  let msg = `Correct answer: ${correct}`;
  if (q.explanation) msg += `\n\nExplanation: ${q.explanation}`;
  feedbackBody.textContent = msg;

  pillScore.textContent = `Score: ${computeScore()}`;
  btnNext.disabled = false;
}

function nextQuestion() {
  if (exam.index < exam.questions.length - 1) {
    exam.index++;
    renderQuestion();
    // Resume timer on Next (requirement)
    startExamTimer();
  } else {
    renderResults(false);
  }
}

function prevQuestion() {
  pauseExamTimer();
  if (exam.index > 0) {
    exam.index--;
    renderQuestion();
  }
}

function renderResults(timeUp) {
  pauseExamTimer();
  show(screenResult);

  const total = exam.questions.length;
  const score = computeScore();
  const reason = timeUp ? "Time is up. " : "";
  resultSummary.textContent = `${reason}You scored ${score} out of ${total}.`;

  reviewList.innerHTML = "";
  exam.questions.forEach((q, i) => {
    const ua = exam.userAnswers[i];
    const selected = ua?.selectedIndex;
    const isCorrect = ua?.isCorrect;

    const yourAns = (selected === null || selected === undefined) ? "(no answer)" : q.choices[selected];

    const item = document.createElement("div");
    item.className = "review-item";

    const top = document.createElement("div");
    top.className = "top";

    const title = document.createElement("div");
    title.style.fontWeight = "900";
    title.textContent = `Q${i + 1}: ${q.text && q.text.trim().length ? q.text : "(No question text)"}`;

    const badge = document.createElement("span");
    badge.className = `badge ${isCorrect ? "ok" : "no"}`;
    badge.textContent = isCorrect ? "Correct" : "Incorrect";

    top.appendChild(title);
    top.appendChild(badge);

    const body = document.createElement("div");
    body.style.marginTop = "8px";
    body.innerHTML = `
      <div><b>Category:</b> ${escapeHtml(q.category)}</div>
      <div><b>Your answer:</b> ${escapeHtml(yourAns)}</div>
      <div><b>Correct answer:</b> ${escapeHtml(q.choices[q.answerIndex])}</div>
      ${q.explanation ? `<div style="margin-top:6px;"><b>Explanation:</b> ${escapeHtml(q.explanation)}</div>` : ""}
    `;

    item.appendChild(top);
    item.appendChild(body);
    reviewList.appendChild(item);
  });
}

// ----- Start / Preview -----
function startExam() {
  exam.questions = groupAndRandomizeByCategory(baseQuestions);
  exam.index = 0;
  exam.userAnswers = Array(exam.questions.length).fill(null);

  resetExamTimer();
  show(screenExam);
  renderQuestion();
  startExamTimer();
}

function shufflePreview() {
  const s = groupAndRandomizeByCategory(baseQuestions);
  previewList.classList.remove("hidden");
  previewList.innerHTML = "";

  s.slice(0, 8).forEach((q, idx) => {
    const div = document.createElement("div");
    div.className = "review-item";
    div.innerHTML = `
      <div class="top">
        <div style="font-weight:900;">${idx + 1}. ${escapeHtml(q.text || "(No question text)")}</div>
        <span class="badge">preview</span>
      </div>`;
    previewList.appendChild(div);
  });

  if (s.length > 8) {
    const more = document.createElement("div");
    more.className = "muted";
    more.textContent = `…and ${s.length - 8} more`;
    previewList.appendChild(more);
  }
}

// ----- Data loading -----
function extractQuestions(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && Array.isArray(raw.questions)) return raw.questions;
  return null;
}

function toGoogleDriveUcUrl(urlOrId) {
  const s = String(urlOrId || "").trim();
  if (!s) return "";
  if (!s.includes("/") && /^[a-zA-Z0-9_-]{15,}$/.test(s)) {
    return `https://drive.google.com/uc?export=download&id=${s}`;
  }
  const m1 = s.match(/[?&]id=([^&]+)/);
  if (m1) return `https://drive.google.com/uc?export=download&id=${m1[1]}`;
  const m2 = s.match(/\/d\/([^\/]+)/);
  if (m2) return `https://drive.google.com/uc?export=download&id=${m2[1]}`;
  return s;
}

async function loadData() {
  clearStartMessage();
  pillCount.textContent = "Loading…";
  btnStart.disabled = true;
  btnShufflePreview.disabled = true;

  try {
    let url = DATA_URL;

    if (DATA_SOURCE_MODE === "gdrive") {
      url = toGoogleDriveUcUrl(DATA_URL);
      startHint.textContent =
        "Data source: Google Drive. If loading fails, see README for the recommended Apps Script method (avoids CORS).";
    } else {
      startHint.textContent = "Data source: data.json in the same repo folder (GitHub Pages ready).";
    }

    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);

    const raw = await res.json();
    const arr = extractQuestions(raw);
    if (!arr) throw new Error('Unsupported JSON shape. Use either an array [...] or { "questions": [...] }.');

    baseQuestions = arr.map(normalizeQuestion);

    pillCount.textContent = `${baseQuestions.length} question${baseQuestions.length === 1 ? "" : "s"} loaded`;
    btnStart.disabled = baseQuestions.length === 0;
    btnShufflePreview.disabled = baseQuestions.length === 0;

    setStartMessage("ok", "Loaded ✅", "Questions loaded successfully. Click Start to begin.");
  } catch (err) {
    console.error(err);
    pillCount.textContent = "Load failed";
    setStartMessage(
      "no",
      "Could not load questions",
      String(err.message || err) + "\n\nTip: If Google Drive fails, use the Apps Script JSON endpoint method in README."
    );
  }
}

// ----- Events -----
btnStart.addEventListener("click", startExam);
btnShufflePreview.addEventListener("click", shufflePreview);

btnSubmit.addEventListener("click", submitAnswer);
btnNext.addEventListener("click", nextQuestion);
btnPrev.addEventListener("click", prevQuestion);

btnRestart.addEventListener("click", () => {
  pauseExamTimer();
  if (confirm("Restart and randomize questions again?")) startExam();
});

btnRetry.addEventListener("click", () => startExam());
btnBackToStart.addEventListener("click", () => {
  pauseExamTimer();
  show(screenStart);
});

// Init
show(screenStart);
renderExamTimer();
loadData();
