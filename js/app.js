const page = document.body.dataset.page;
const VIDEO_PROGRESS_KEY = "info1PortalVideoProgress";
const SURVEY_COMPLETED_KEY = "info1SurveyCompleted2026";

if (page === "hints" && localStorage.getItem(SURVEY_COMPLETED_KEY) !== "true") {
  window.location.replace("survey.html");
}

if (page) {
  const visited = JSON.parse(localStorage.getItem("info1PortalProgress") || "[]");
  if (!visited.includes(page)) {
    visited.push(page);
    localStorage.setItem("info1PortalProgress", JSON.stringify(visited));
  }
}

function getEmbedUrl(url, options = {}) {
  if (!url) return "";

  let videoId = "";
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.slice(1);
    } else {
      videoId = parsed.searchParams.get("v") || parsed.pathname.split("/").pop();
    }
  } catch {
    videoId = url;
  }

  if (!videoId) return "";

  const params = new URLSearchParams({
    enablejsapi: "1",
    rel: "0",
    playsinline: "1"
  });
  if (options.start) params.set("start", String(Math.floor(options.start)));
  if (options.autoplay) params.set("autoplay", "1");
  if (options.muted) params.set("mute", "1");
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params}`;
}

function saveVideoProgress(seconds) {
  if (Number.isFinite(seconds) && seconds >= 0) {
    localStorage.setItem(VIDEO_PROGRESS_KEY, String(Math.floor(seconds)));
  }
}

const youtubeFrame = document.querySelector("[data-youtube-frame]");
const config = window.SITE_CONFIG || {};
const savedProgress = Number(localStorage.getItem(VIDEO_PROGRESS_KEY) || 0);
const embedUrl = getEmbedUrl(config.youtubeEmbedUrl, { start: savedProgress });

if (youtubeFrame && embedUrl) {
  const iframe = youtubeFrame.querySelector("iframe");
  const placeholder = youtubeFrame.querySelector(".video-placeholder");
  iframe.src = embedUrl;
  iframe.hidden = false;
  placeholder.hidden = true;
}

const miniToggle = document.querySelector("[data-mini-toggle]");
if (miniToggle && youtubeFrame) {
  miniToggle.addEventListener("click", () => {
    const isMini = youtubeFrame.classList.toggle("is-mini");
    document.body.classList.toggle("has-mini-player", isMini);
    miniToggle.setAttribute("aria-pressed", String(isMini));
    miniToggle.textContent = isMini
      ? "通常サイズに戻す"
      : "ミニプレーヤーに切り替える";
  });
}

if (["report", "survey", "hints"].includes(page) && embedUrl) {
  const floatingPlayer = document.createElement("aside");
  floatingPlayer.className = "floating-player";
  floatingPlayer.setAttribute("aria-label", "動画をミニ表示");
  document.body.classList.add("has-floating-player");
  floatingPlayer.innerHTML = `
    <div class="floating-player-heading">
      <strong>先生が解いてみた動画</strong>
      <button type="button" data-floating-close aria-label="動画を閉じる">閉じる</button>
    </div>
    <iframe
      src="${embedUrl}"
      title="テスト解説動画"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen>
    </iframe>
  `;
  document.body.appendChild(floatingPlayer);

  floatingPlayer.querySelector("[data-floating-close]").addEventListener("click", () => {
    floatingPlayer.remove();
    document.body.classList.remove("has-floating-player");
  });
}

window.addEventListener("message", (event) => {
  if (event.origin !== "https://www.youtube.com") return;

  try {
    const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    if (data?.info?.currentTime !== undefined) {
      saveVideoProgress(data.info.currentTime);
    }
  } catch {
    // YouTubeからの他のメッセージは無視する。
  }
});

if (youtubeFrame) {
  setInterval(() => {
    const iframe = youtubeFrame.querySelector("iframe");
    iframe?.contentWindow?.postMessage(JSON.stringify({
      event: "command",
      func: "getCurrentTime",
      args: []
    }), "*");
  }, 5000);
}

document.querySelectorAll("[data-form-link]").forEach((link) => {
  const target = document.body.dataset.page === "report"
    ? window.SITE_CONFIG?.reportFormUrl
    : window.SITE_CONFIG?.surveyFormUrl;

  if (target) {
    link.href = target;
    link.target = "_blank";
    link.rel = "noopener";
    link.hidden = false;
  }
});

const openSurvey = document.querySelector("[data-open-survey]");
if (openSurvey) {
  openSurvey.addEventListener("click", () => {
    const completionButton = document.querySelector("[data-survey-complete]");
    if (completionButton) completionButton.hidden = false;
  });
}

const surveyComplete = document.querySelector("[data-survey-complete]");
if (surveyComplete) {
  surveyComplete.addEventListener("click", () => {
    localStorage.setItem(SURVEY_COMPLETED_KEY, "true");
    window.location.href = "hints.html";
  });
}

const quizzes = Array.from(document.querySelectorAll("[data-quiz]"));
const finalReveal = document.querySelector("[data-final-reveal]");

quizzes.forEach((quiz) => {
  quiz.addEventListener("change", () => {
    quiz.dataset.solved = "false";
    quiz.querySelector("[data-quiz-feedback]").hidden = true;
  });

  quiz.addEventListener("submit", (event) => {
    event.preventDefault();
    const feedback = quiz.querySelector("[data-quiz-feedback]");
    const selected = quiz.querySelector('input[type="radio"]:checked');
    const isCorrect = selected?.value === quiz.dataset.answer;
    quiz.dataset.solved = String(isCorrect);
    feedback.hidden = false;
    feedback.classList.toggle("is-correct", isCorrect);
    if (!selected) {
      feedback.textContent = "まずは選択肢を選んでみよう。";
    } else if (isCorrect) {
      const allCorrect = quizzes.every((item) => item.dataset.solved === "true");
      feedback.textContent = allCorrect
        ? "全問正解！この先の答え合わせも見てみよう。"
        : "その通り！答えだけでなく、出題傾向や情報の根拠を見るのがポイント。";
      if (allCorrect && finalReveal) finalReveal.hidden = false;
    } else {
      feedback.textContent = "おしい！出題傾向や情報の根拠にも注目して、もう一度考えてみよう。";
    }
  });
});
