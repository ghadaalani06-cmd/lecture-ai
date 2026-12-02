// ============================================
// Free Lecture Recorder
// - Browser Web Speech API (transcription)
// - Local extractive summarization
// - Optional free LibreTranslate for bilingual
// ============================================

const state = {
  mediaRecorder: null,
  audioChunks: [],
  audioBlob: null,
  audioUrl: null,
  stream: null,
  isRecording: false,
  isPaused: false,
  startTime: null,
  timerInterval: null,
  elapsedBeforePause: 0,
  recognition: null,
  finalTranscript: "",
  interimTranscript: "",
  summary: "",
  bilingual: "",
  history: JSON.parse(localStorage.getItem("freeLectureHistory") || "[]"),
};

const $ = (id) => document.getElementById(id);

const recordBtn = $("recordBtn");
const pauseBtn = $("pauseBtn");
const downloadAudioBtn = $("downloadAudioBtn");
const statusText = $("statusText");
const timerEl = $("timer");
const visualizer = $("visualizer");
const liveTranscript = $("liveTranscript");
const summarizeBtn = $("summarizeBtn");
const resultsSection = $("resultsSection");
const summaryContent = $("summaryContent");
const bilingualContent = $("bilingualContent");
const settingsPanel = $("settingsPanel");
const settingsBtn = $("settingsBtn");
const saveSettingsBtn = $("saveSettings");
const sourceLang = $("sourceLang");
const targetLang = $("targetLang");
const historyList = $("historyList");
const recordingHint = $("recordingHint");

let audioCtx, analyser, dataArray, animationId;

// ---------- Settings ----------
function loadSettings() {
  sourceLang.value = localStorage.getItem("freeSourceLang") || "en-US";
  targetLang.value = localStorage.getItem("freeTargetLang") || "none";
}
function saveSettings() {
  localStorage.setItem("freeSourceLang", sourceLang.value);
  localStorage.setItem("freeTargetLang", targetLang.value);
  settingsPanel.classList.add("hidden");
  statusText.textContent = "Settings saved";
  setTimeout(() => { if (!state.isRecording) statusText.textContent = "Ready"; }, 2000);
}
settingsBtn.addEventListener("click", () => settingsPanel.classList.toggle("hidden"));
saveSettingsBtn.addEventListener("click", saveSettings);

// ---------- Speech Recognition (free) ----------
function initRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Speech recognition is not supported in this browser.\nPlease use Chrome or Edge for best results.");
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.lang = localStorage.getItem("freeSourceLang") || "en-US";

  recognition.onresult = (event) => {
    let interim = "";
    let final = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        final += transcript + " ";
      } else {
        interim += transcript;
      }
    }

    if (final) {
      state.finalTranscript += final;
    }
    state.interimTranscript = interim;

    liveTranscript.textContent = state.finalTranscript + state.interimTranscript;
    liveTranscript.scrollTop = liveTranscript.scrollHeight;
  };

  recognition.onerror = (event) => {
    console.warn("Speech recognition error:", event.error);
    if (event.error === "not-allowed") {
      statusText.textContent = "Microphone permission denied";
    } else if (event.error === "no-speech") {
      // ignore
    } else {
      statusText.textContent = "Recognition error: " + event.error;
    }
  };

  recognition.onend = () => {
    // Auto-restart while recording (Chrome stops after silence)
    if (state.isRecording && !state.isPaused) {
      try {
        recognition.start();
      } catch (e) {}
    }
  };

  return recognition;
}

// ---------- Recording + Recognition ----------
async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    state.stream = stream;
    state.audioChunks = [];
    state.elapsedBeforePause = 0;
    state.finalTranscript = liveTranscript.textContent.trim() ? liveTranscript.textContent + "\n\n" : "";
    state.interimTranscript = "";

    // Audio recording
    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";
    state.mediaRecorder = new MediaRecorder(stream, { mimeType });
    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) state.audioChunks.push(e.data);
    };
    state.mediaRecorder.onstop = () => {
      state.audioBlob = new Blob(state.audioChunks, { type: state.mediaRecorder.mimeType });
      state.audioUrl = URL.createObjectURL(state.audioBlob);
      downloadAudioBtn.classList.remove("hidden");
    };
    state.mediaRecorder.start(1000);

    // Speech recognition
    state.recognition = initRecognition();
    if (state.recognition) {
      state.recognition.lang = localStorage.getItem("freeSourceLang") || "en-US";
      state.recognition.start();
    }

    state.isRecording = true;
    state.isPaused = false;
    state.startTime = Date.now();

    // UI
    recordBtn.classList.add("recording");
    pauseBtn.classList.remove("hidden");
    downloadAudioBtn.classList.add("hidden");
    resultsSection.classList.add("hidden");
    recordingHint.textContent = "Recording + live transcription... Tap to stop";
    statusText.textContent = "Recording";
    startTimer();
    startVisualizer(stream);
  } catch (err) {
    console.error(err);
    alert("Microphone access denied.\nPlease allow microphone permission and try again.");
  }
}

function pauseRecording() {
  if (!state.isRecording) return;

  if (state.isPaused) {
    // Resume
    if (state.mediaRecorder && state.mediaRecorder.state === "paused") {
      state.mediaRecorder.resume();
    }
    if (state.recognition) {
      try { state.recognition.start(); } catch (e) {}
    }
    state.isPaused = false;
    state.startTime = Date.now();
    pauseBtn.textContent = "⏸️";
    statusText.textContent = "Recording";
    startTimer();
  } else {
    // Pause
    if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
      state.mediaRecorder.pause();
    }
    if (state.recognition) {
      try { state.recognition.stop(); } catch (e) {}
    }
    state.isPaused = true;
    state.elapsedBeforePause += Date.now() - state.startTime;
    clearInterval(state.timerInterval);
    pauseBtn.textContent = "▶️";
    statusText.textContent = "Paused";
  }
}

function stopRecording() {
  if (!state.isRecording) return;

  if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
    state.mediaRecorder.stop();
  }
  if (state.recognition) {
    try { state.recognition.stop(); } catch (e) {}
  }
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
  }

  state.isRecording = false;
  state.isPaused = false;
  clearInterval(state.timerInterval);
  stopVisualizer();

  // Finalize transcript
  state.finalTranscript = (state.finalTranscript + " " + state.interimTranscript).trim();
  liveTranscript.textContent = state.finalTranscript;

  recordBtn.classList.remove("recording");
  pauseBtn.classList.add("hidden");
  recordingHint.textContent = "Recording stopped. You can edit the transcript above, then generate a summary.";
  statusText.textContent = "Stopped";
}

// Timer
function startTimer() {
  clearInterval(state.timerInterval);
  state.timerInterval = setInterval(() => {
    const elapsed = state.elapsedBeforePause + (Date.now() - state.startTime);
    timerEl.textContent = formatTime(elapsed);
  }, 250);
}
function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

// Visualizer
function startVisualizer(stream) {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(stream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  dataArray = new Uint8Array(analyser.frequencyBinCount);
  draw();
}
function draw() {
  animationId = requestAnimationFrame(draw);
  analyser.getByteFrequencyData(dataArray);
  const ctx = visualizer.getContext("2d");
  const w = visualizer.width;
  const h = visualizer.height;
  ctx.clearRect(0, 0, w, h);
  const barW = (w / dataArray.length) * 2.5;
  let x = 0;
  for (let i = 0; i < dataArray.length; i++) {
    const barH = (dataArray[i] / 255) * h * 0.9;
    const g = ctx.createLinearGradient(0, h, 0, h - barH);
    g.addColorStop(0, "#3b82f6");
    g.addColorStop(1, "#ef4444");
    ctx.fillStyle = g;
    ctx.fillRect(x, h - barH, barW, barH);
    x += barW + 1;
  }
}
function stopVisualizer() {
  cancelAnimationFrame(animationId);
  if (audioCtx) try { audioCtx.close(); } catch (e) {}
  const ctx = visualizer.getContext("2d");
  ctx.clearRect(0, 0, visualizer.width, visualizer.height);
}

// Record button
recordBtn.addEventListener("click", () => {
  if (state.isRecording) stopRecording();
  else startRecording();
});
pauseBtn.addEventListener("click", pauseRecording);

// Clear transcript
$("clearTranscript").addEventListener("click", () => {
  liveTranscript.textContent = "";
  state.finalTranscript = "";
  state.interimTranscript = "";
});

// Download audio
downloadAudioBtn.addEventListener("click", () => {
  if (!state.audioBlob) return;
  const a = document.createElement("a");
  a.href = state.audioUrl;
  a.download = `lecture-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.webm`;
  a.click();
});

// ---------- Free Extractive Summarization ----------
function extractiveSummary(text, maxSentences = 12) {
  if (!text || text.trim().length < 40) {
    return "Not enough text to summarize. Please record or type more content.";
  }

  // Simple sentence split
  const sentences = text
    .replace(/([.!?])\s+/g, "$1|")
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  if (sentences.length <= maxSentences) {
    return "• " + sentences.join("\n• ");
  }

  // Word frequency (very basic TF)
  const wordCount = {};
  const stopwords = new Set([
    "the","a","an","and","or","but","in","on","at","to","for","of","with","by",
    "is","are","was","were","be","been","being","have","has","had","do","does",
    "did","will","would","could","should","may","might","must","shall","can",
    "this","that","these","those","i","you","he","she","it","we","they","me",
    "him","her","us","them","my","your","his","its","our","their","what","which",
    "who","whom","whose","where","when","why","how","all","each","every","both",
    "few","more","most","other","some","such","no","nor","not","only","own","same",
    "so","than","too","very","just","also","now","from","up","out","about","into",
    "over","after","before","between","under","again","further","then","once"
  ]);

  sentences.forEach((s) => {
    s.toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .forEach((w) => {
        if (w.length > 2 && !stopwords.has(w)) {
          wordCount[w] = (wordCount[w] || 0) + 1;
        }
      });
  });

  // Score sentences
  const scored = sentences.map((s, idx) => {
    let score = 0;
    s.toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .forEach((w) => {
        if (wordCount[w]) score += wordCount[w];
      });
    // Prefer earlier sentences a bit (intro often important)
    score = score * (1 + (1 - idx / sentences.length) * 0.15);
    return { sentence: s, score, idx };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, maxSentences).sort((a, b) => a.idx - b.idx);

  return "• " + top.map((t) => t.sentence).join("\n• ");
}

// ---------- Free Translation (LibreTranslate public instances) ----------
async function translateText(text, target) {
  if (!text || target === "none") return null;

  // Public LibreTranslate instances (no key required, may have rate limits)
  const endpoints = [
    "https://libretranslate.com/translate",
    "https://translate.argosopentech.com/translate",
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: text.slice(0, 4500), // keep request reasonable
          source: "auto",
          target: target,
          format: "text",
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data.translatedText) return data.translatedText;
    } catch (e) {
      console.warn("Translation endpoint failed:", url, e);
    }
  }
  return null; // all failed
}

// ---------- Summarize button ----------
summarizeBtn.addEventListener("click", async () => {
  // Use current content of the editable box
  const text = liveTranscript.textContent.trim();
  if (!text || text.length < 30) {
    alert("Please record some speech or type/paste text first.");
    return;
  }

  statusText.textContent = "Creating summary...";
  summarizeBtn.disabled = true;

  // Local extractive summary (instant + free)
  const summary = extractiveSummary(text);
  state.summary = summary;
  summaryContent.textContent = summary;

  // Optional translation
  const target = localStorage.getItem("freeTargetLang") || "none";
  let bilingual = summary;

  if (target !== "none") {
    statusText.textContent = "Translating summary...";
    const translated = await translateText(summary, target);
    if (translated) {
      bilingual =
        "=== ORIGINAL SUMMARY ===\n\n" +
        summary +
        "\n\n=== TRANSLATED SUMMARY ===\n\n" +
        translated;
    } else {
      bilingual =
        summary +
        "\n\n[Translation unavailable right now – free servers may be busy. Try again later.]";
    }
  }

  state.bilingual = bilingual;
  bilingualContent.textContent = bilingual;

  resultsSection.classList.remove("hidden");
  document.querySelector('.tab[data-tab="summary"]').click();

  // Save to history
  addToHistory({
    id: Date.now(),
    title: `Lecture ${new Date().toLocaleString()}`,
    duration: timerEl.textContent,
    transcript: text,
    summary: state.summary,
    bilingual: state.bilingual,
    date: new Date().toISOString(),
  });

  statusText.textContent = "Summary ready";
  summarizeBtn.disabled = false;
  setTimeout(() => { if (!state.isRecording) statusText.textContent = "Ready"; }, 2500);
});

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    tab.classList.add("active");
    $(tab.dataset.tab + "Tab").classList.add("active");
  });
});

// Copy buttons
$("copySummary").addEventListener("click", () => {
  navigator.clipboard.writeText(state.summary).then(() => {
    statusText.textContent = "Copied!";
    setTimeout(() => (statusText.textContent = "Ready"), 1500);
  });
});
$("copyBilingual").addEventListener("click", () => {
  navigator.clipboard.writeText(state.bilingual).then(() => {
    statusText.textContent = "Copied!";
    setTimeout(() => (statusText.textContent = "Ready"), 1500);
  });
});

// Download all text
$("downloadAllBtn").addEventListener("click", () => {
  const text = liveTranscript.textContent.trim();
  if (!text) {
    alert("Nothing to download yet.");
    return;
  }
  const content =
    "=== TRANSCRIPT ===\n\n" +
    text +
    "\n\n=== SUMMARY ===\n\n" +
    (state.summary || "(not generated)") +
    "\n\n=== BILINGUAL ===\n\n" +
    (state.bilingual || "(not generated)");

  const blob = new Blob([content], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `lecture-notes-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
});

// ---------- History ----------
function addToHistory(item) {
  state.history.unshift(item);
  if (state.history.length > 15) state.history.pop();
  localStorage.setItem("freeLectureHistory", JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  if (state.history.length === 0) {
    historyList.innerHTML = `<p class="empty">No saved lectures yet</p>`;
    return;
  }
  historyList.innerHTML = state.history
    .map(
      (item) => `
    <div class="history-item" data-id="${item.id}">
      <div class="info">
        <div class="title">${escapeHtml(item.title)}</div>
        <div class="meta">${item.duration || ""} · ${new Date(item.date).toLocaleDateString()}</div>
      </div>
      <div class="actions">
        <button class="small-btn load-btn">Load</button>
        <button class="small-btn delete-btn">✕</button>
      </div>
    </div>`
    )
    .join("");

  historyList.querySelectorAll(".load-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = +e.target.closest(".history-item").dataset.id;
      const item = state.history.find((h) => h.id === id);
      if (!item) return;
      liveTranscript.textContent = item.transcript || "";
      state.finalTranscript = item.transcript || "";
      state.summary = item.summary || "";
      state.bilingual = item.bilingual || "";
      summaryContent.textContent = state.summary;
      bilingualContent.textContent = state.bilingual;
      resultsSection.classList.remove("hidden");
      statusText.textContent = "Loaded from history";
    });
  });

  historyList.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = +e.target.closest(".history-item").dataset.id;
      state.history = state.history.filter((h) => h.id !== id);
      localStorage.setItem("freeLectureHistory", JSON.stringify(state.history));
      renderHistory();
    });
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Init
loadSettings();
renderHistory();

function resizeCanvas() {
  const container = visualizer.parentElement;
  visualizer.width = container.clientWidth - 20;
  visualizer.height = 80;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
