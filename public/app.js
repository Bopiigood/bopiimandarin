const lessons = [
  {
    category: "Pinyin Dasar",
    title: "Final a",
    pinyin: "a",
    simplified: "啊",
    traditional: "啊",
    indonesian: "Suara dasar untuk membuka mulut. Dipakai untuk melatih bunyi vokal awal.",
    example: "a - 啊 / 啊 - partikel seru seperti 'ah!'"
  },
  {
    category: "Pinyin Dasar",
    title: "Final i",
    pinyin: "i",
    simplified: "衣",
    traditional: "衣",
    indonesian: "Bunyi vokal sempit seperti 'i' pada kata Indonesia 'ini'.",
    example: "yi - 衣 / 衣 - pakaian"
  },
  {
    category: "Nada",
    title: "Nada 1",
    pinyin: "mā",
    simplified: "妈",
    traditional: "媽",
    indonesian: "Nada tinggi dan rata. Cocok untuk mulai mengenal perbedaan nada.",
    example: "māma - 妈妈 / 媽媽 - ibu"
  },
  {
    category: "Nada",
    title: "Nada 2",
    pinyin: "má",
    simplified: "麻",
    traditional: "麻",
    indonesian: "Nada naik seperti ketika bertanya dengan nada ringan.",
    example: "máfán - 麻烦 / 麻煩 - merepotkan"
  },
  {
    category: "Nada",
    title: "Nada 3",
    pinyin: "mǎ",
    simplified: "马",
    traditional: "馬",
    indonesian: "Nada turun lalu naik. Biasanya paling terasa saat diucapkan perlahan.",
    example: "mǎlù - 马路 / 馬路 - jalan raya"
  },
  {
    category: "Nada",
    title: "Nada 4",
    pinyin: "mà",
    simplified: "骂",
    traditional: "罵",
    indonesian: "Nada jatuh cepat dan tegas. Sering terdengar seperti nada perintah.",
    example: "màren - 骂人 / 罵人 - memarahi orang"
  },
  {
    category: "Kosakata Dasar",
    title: "Salam Pagi",
    pinyin: "zǎo ān",
    simplified: "早安",
    traditional: "早安",
    indonesian: "Ucapan selamat pagi yang sopan dan umum dipakai.",
    example: "zǎo ān, lǎoshī - 早安，老师 / 早安，老師 - selamat pagi, guru"
  },
  {
    category: "Kosakata Dasar",
    title: "Terima Kasih",
    pinyin: "xiè xie",
    simplified: "谢谢",
    traditional: "謝謝",
    indonesian: "Ungkapan dasar untuk berterima kasih.",
    example: "xiè xie nǐ - 谢谢你 / 謝謝你 - terima kasih"
  },
  {
    category: "Kosakata Dasar",
    title: "Belajar",
    pinyin: "xué xí",
    simplified: "学习",
    traditional: "學習",
    indonesian: "Kata kerja umum untuk belajar atau mempelajari sesuatu.",
    example: "xué xí zhōng wén - 学习中文 / 學習中文 - belajar bahasa Mandarin"
  },
  {
    category: "Kalimat Harian",
    title: "Perkenalan Diri",
    pinyin: "wǒ jiào Bopii",
    simplified: "我叫Bopii",
    traditional: "我叫Bopii",
    indonesian: "Kalimat paling dasar untuk memperkenalkan nama diri.",
    example: "wǒ jiào Bopii, hěn gāo xìng rèn shi nǐ - 我叫Bopii，很高兴认识你 / 我叫Bopii，很高興認識你"
  },
  {
    category: "Kalimat Harian",
    title: "Saya Mau Belajar Mandarin",
    pinyin: "wǒ xiǎng xué zhōng wén",
    simplified: "我想学中文",
    traditional: "我想學中文",
    indonesian: "Kalimat motivasi yang cocok untuk pemula.",
    example: "wǒ xiǎng xué zhōng wén, yīn wèi hěn yǒu yòng - 我想学中文，因为很有用 / 我想學中文，因為很有用"
  },
  {
    category: "Kalimat Harian",
    title: "Tolong Ulangi",
    pinyin: "qǐng zài shuō yí cì",
    simplified: "请再说一次",
    traditional: "請再說一次",
    indonesian: "Kalimat praktis saat belum menangkap ucapan lawan bicara.",
    example: "qǐng zài shuō yí cì, wǒ méi tīng dǒng - 请再说一次，我没听懂 / 請再說一次，我沒聽懂"
  }
];

const state = {
  script: "simplified",
  query: "",
  filter: "all",
  practiceIndex: null
};

let cachedMandarinVoice = null;

const lessonList = document.querySelector("#lesson-list");
const lessonTemplate = document.querySelector("#lesson-template");
const lessonCount = document.querySelector("#lesson-count");
const writingModeLabel = document.querySelector("#writing-mode-label");
const searchInput = document.querySelector("#search-input");
const scriptButtons = Array.from(document.querySelectorAll("[data-script]"));
const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
const practicePrompt = document.querySelector("#practice-prompt");
const practiceOptions = document.querySelector("#practice-options");
const practiceFeedback = document.querySelector("#practice-feedback");
const newQuestionButton = document.querySelector("#new-question-button");
const revealAnswerButton = document.querySelector("#reveal-answer-button");

function normalizeText(value) {
  return String(value).toLowerCase().trim();
}

function getMandarinVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredVoice =
    voices.find((voice) => /zh[-_](cn|sg|hk|tw)/i.test(voice.lang)) ||
    voices.find((voice) => /chinese|mandarin/i.test(voice.name)) ||
    null;

  cachedMandarinVoice = preferredVoice;
  return preferredVoice;
}

function createMandarinUtterance(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = cachedMandarinVoice || getMandarinVoice();
  utterance.lang = voice?.lang || "zh-CN";
  utterance.voice = voice;
  utterance.rate = 0.78;
  utterance.pitch = 1;
  return utterance;
}

function getVisibleLessons() {
  return lessons.filter((lesson) => {
    const matchesFilter = state.filter === "all" || lesson.category === state.filter;
    const haystack = [
      lesson.title,
      lesson.pinyin,
      lesson.indonesian,
      lesson.simplified,
      lesson.traditional
    ]
      .map(normalizeText)
      .join(" ");
    const matchesQuery = haystack.includes(normalizeText(state.query));
    return matchesFilter && matchesQuery;
  });
}

function speakLesson(lesson) {
  if (!("speechSynthesis" in window)) {
    alert("Browser ini belum mendukung audio TTS.");
    return;
  }

  window.speechSynthesis.cancel();

  const pinyinUtterance = createMandarinUtterance(lesson.pinyin);
  const characterUtterance = createMandarinUtterance(lesson[state.script]);

  window.speechSynthesis.speak(pinyinUtterance);
  window.speechSynthesis.speak(characterUtterance);
}

function renderLessons() {
  const visibleLessons = getVisibleLessons();
  lessonCount.textContent = String(visibleLessons.length);
  writingModeLabel.textContent = state.script === "simplified" ? "简体" : "繁體";
  lessonList.innerHTML = "";

  if (visibleLessons.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "Belum ada hasil yang cocok. Coba kata kunci lain.";
    lessonList.appendChild(emptyState);
    return;
  }

  for (const lesson of visibleLessons) {
    const fragment = lessonTemplate.content.cloneNode(true);
    fragment.querySelector(".lesson-category").textContent = lesson.category;
    fragment.querySelector(".lesson-title").textContent = lesson.title;
    fragment.querySelector(".lesson-pinyin").textContent = lesson.pinyin;
    fragment.querySelector(".lesson-character").textContent = lesson[state.script];
    fragment.querySelector(".lesson-indonesian").textContent = lesson.indonesian;
    fragment.querySelector(".lesson-simplified").textContent = lesson.simplified;
    fragment.querySelector(".lesson-traditional").textContent = lesson.traditional;
    fragment.querySelector(".lesson-example-text").textContent = lesson.example;
    fragment.querySelector(".audio-button").addEventListener("click", () => speakLesson(lesson));
    lessonList.appendChild(fragment);
  }
}

function buildPracticeQuestion() {
  const visibleLessons = getVisibleLessons();
  if (visibleLessons.length < 3) {
    practicePrompt.textContent = "Tambahkan lebih banyak hasil pencarian agar latihan muncul.";
    practiceOptions.innerHTML = "";
    practiceFeedback.textContent = "";
    state.practiceIndex = null;
    return;
  }

  const answerIndex = Math.floor(Math.random() * visibleLessons.length);
  const answer = visibleLessons[answerIndex];
  const distractors = visibleLessons
    .filter((_, index) => index !== answerIndex)
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);

  const options = [answer, ...distractors].sort(() => Math.random() - 0.5);
  state.practiceIndex = answerIndex;

  practicePrompt.textContent = `Arti dari "${answer.pinyin}" adalah...`;
  practiceOptions.innerHTML = "";
  practiceFeedback.textContent = "";

  for (const option of options) {
    const button = document.createElement("button");
    button.className = "practice-option";
    button.type = "button";
    button.textContent = `${option[state.script]} - ${option.indonesian}`;
    button.addEventListener("click", () => {
      const isCorrect = option === answer;
      button.classList.add(isCorrect ? "correct" : "wrong");
      practiceFeedback.textContent = isCorrect
        ? "Benar. Lanjutkan ke soal berikutnya."
        : `Belum tepat. Jawaban yang benar: ${answer[state.script]} - ${answer.indonesian}`;
    });
    practiceOptions.appendChild(button);
  }
}

scriptButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.script = button.dataset.script;
    scriptButtons.forEach((item) =>
      item.classList.toggle("is-active", item.dataset.script === state.script)
    );
    renderLessons();
    buildPracticeQuestion();
  });
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    filterButtons.forEach((item) =>
      item.classList.toggle("is-active", item.dataset.filter === state.filter)
    );
    renderLessons();
    buildPracticeQuestion();
  });
});

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  renderLessons();
  buildPracticeQuestion();
});

newQuestionButton.addEventListener("click", buildPracticeQuestion);

revealAnswerButton.addEventListener("click", () => {
  const visibleLessons = getVisibleLessons();
  if (state.practiceIndex === null || !visibleLessons[state.practiceIndex]) return;
  const answer = visibleLessons[state.practiceIndex];
  practiceFeedback.textContent = `Jawaban: ${answer[state.script]} - ${answer.indonesian}`;
});

renderLessons();
buildPracticeQuestion();

if ("speechSynthesis" in window) {
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    getMandarinVoice();
  });
  getMandarinVoice();
}
