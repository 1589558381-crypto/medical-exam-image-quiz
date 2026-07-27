"use strict";

const FALLBACK_DATA = {
  title: "知答示例题库",
  papers: [
    {
      id: "sample-basic",
      name: "示例卷 · 基础知识",
      questions: [
        {
          number: 1,
          stem: "人体内运输氧气的血细胞主要是？",
          options: [
            { label: "A", text: "红细胞" },
            { label: "B", text: "白细胞" },
            { label: "C", text: "血小板" },
            { label: "D", text: "淋巴细胞" }
          ],
          answer: "A",
          explanation:
            "红细胞富含血红蛋白。血红蛋白能够与氧结合，因此红细胞承担血液中大部分氧气的运输任务。"
        },
        {
          number: 2,
          stem: "正常情况下，人体心脏中壁最厚的腔室是？",
          options: [
            { label: "A", text: "右心房" },
            { label: "B", text: "左心房" },
            { label: "C", text: "右心室" },
            { label: "D", text: "左心室" }
          ],
          answer: "D",
          explanation:
            "左心室需要将血液泵入体循环，克服的阻力最大，因此心肌最发达、室壁最厚。"
        },
        {
          number: 3,
          stem: "DNA 的基本组成单位是？",
          options: [
            { label: "A", text: "氨基酸" },
            { label: "B", text: "脱氧核糖核苷酸" },
            { label: "C", text: "核糖核苷酸" },
            { label: "D", text: "脂肪酸" }
          ],
          answer: "B",
          explanation:
            "DNA 即脱氧核糖核酸，其基本组成单位是脱氧核糖核苷酸；RNA 的基本组成单位是核糖核苷酸。"
        }
      ]
    },
    {
      id: "sample-format",
      name: "示例卷 · 功能体验",
      questions: [
        {
          number: "1",
          stem: "以下哪项是本答题网页的题库文件格式？",
          options: ["A. PDF", "B. JSON", "C. DOCX", "D. XLSX"],
          answer: "B",
          explanation:
            "网页使用 JSON 作为结构化题库格式。你可以点击右上角“导入题库”，选择按模板整理的本地 .json 文件。"
        },
        {
          number: "2",
          stem: "提交答案后，系统会立即展示哪些内容？",
          options: ["A. 仅显示分数", "B. 仅显示答案", "C. 判定结果、标准答案和解析", "D. 自动关闭页面"],
          answer: "C",
          explanation:
            "提交后会锁定本题选择，显示直观的正确或错误提示，并展示标准答案与完整解析。"
        }
      ]
    }
  ]
};

const STORAGE_PREFIX = "zhida-quiz-v1";
const INITIAL_DATA = window.PDF_QUIZ_DATA || FALLBACK_DATA;

const elements = {
  paperSelect: document.querySelector("#paper-select"),
  fileInput: document.querySelector("#file-input"),
  resetButton: document.querySelector("#reset-button"),
  modeTabs: [...document.querySelectorAll(".mode-tab")],
  wrongCountBadge: document.querySelector("#wrong-count-badge"),
  positionText: document.querySelector("#position-text"),
  doneText: document.querySelector("#done-text"),
  progressTrack: document.querySelector("#progress-track"),
  progressBar: document.querySelector("#progress-bar"),
  questionCard: document.querySelector("#question-card"),
  questionNumber: document.querySelector("#question-number"),
  questionStatus: document.querySelector("#question-status"),
  questionStem: document.querySelector("#question-stem"),
  questionMedia: document.querySelector("#question-media"),
  answerForm: document.querySelector("#answer-form"),
  optionsList: document.querySelector("#options-list"),
  submitButton: document.querySelector("#submit-button"),
  resultPanel: document.querySelector("#result-panel"),
  resultIcon: document.querySelector("#result-icon"),
  resultTitle: document.querySelector("#result-title"),
  answerLine: document.querySelector("#answer-line"),
  explanationText: document.querySelector("#explanation-text"),
  explanationMedia: document.querySelector("#explanation-media"),
  emptyState: document.querySelector("#empty-state"),
  backToAll: document.querySelector("#back-to-all"),
  previousButton: document.querySelector("#previous-button"),
  nextButton: document.querySelector("#next-button"),
  nextUnansweredButton: document.querySelector("#next-unanswered-button"),
  dataSourceLabel: document.querySelector("#data-source-label"),
  toastRegion: document.querySelector("#toast-region"),
  confirmDialog: document.querySelector("#confirm-dialog")
};

const state = {
  data: normalizeData(INITIAL_DATA),
  dataKey: createDataKey(INITIAL_DATA),
  paperIndex: 0,
  questionIndex: 0,
  mode: "all",
  selectedAnswer: "",
  sourceLabel: window.PDF_QUIZ_DATA ? "PDF 原题题库" : "内置示例题库"
};

function cleanText(value, fallback = "") {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

function createDataKey(data) {
  const compact = JSON.stringify(data);
  let hash = 2166136261;
  for (let index = 0; index < compact.length; index += 1) {
    hash ^= compact.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0).toString(36);
}

function normalizeAnswer(value) {
  const answers = Array.isArray(value) ? value : cleanText(value).split(/[，,、\s]+/);
  return answers
    .map((item) => cleanText(item).replace(/[.。]/g, "").toUpperCase())
    .filter(Boolean)
    .sort()
    .join("");
}

function normalizeOption(option, index) {
  const defaultLabel = String.fromCharCode(65 + index);
  if (typeof option === "string") {
    const match = option.match(/^\s*([A-Z])[\s.、．:：）)]*(.*)$/i);
    return {
      label: match ? match[1].toUpperCase() : defaultLabel,
      text: cleanText(match ? match[2] : option)
    };
  }

  if (option && typeof option === "object") {
    return {
      label: cleanText(option.label || option.key || option["标识"] || defaultLabel).toUpperCase(),
      text: cleanText(option.text ?? option.content ?? option.value ?? option["内容"])
    };
  }

  throw new Error(`第 ${index + 1} 个选项格式无效`);
}

function normalizeCrop(crop, fieldName, questionLabel) {
  if (!crop || typeof crop !== "object") {
    throw new Error(`${questionLabel}的 ${fieldName} 格式无效`);
  }

  const src = cleanText(crop.src);
  const x = Number(crop.x);
  const y = Number(crop.y);
  const width = Number(crop.width);
  const height = Number(crop.height);
  if (
    !src ||
    ![x, y, width, height].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error(`${questionLabel}的 ${fieldName} 缺少有效图像路径或裁剪坐标`);
  }

  return { src, x, y, width, height };
}

function normalizeQuestion(question, index, paperName) {
  if (!question || typeof question !== "object") {
    throw new Error(`“${paperName}”第 ${index + 1} 题格式无效`);
  }

  const stem = cleanText(
    question.stem ?? question.question ?? question.title ?? question["题干"]
  );
  const explanation = cleanText(question.explanation ?? question.analysis ?? question["解析"]);
  const rawOptions = question.options ?? question["选项数组"] ?? question["选项"];

  if (!stem) throw new Error(`“${paperName}”第 ${index + 1} 题缺少题干`);
  if (!Array.isArray(rawOptions) || rawOptions.length < 2) {
    throw new Error(`“${paperName}”第 ${index + 1} 题至少需要 2 个选项`);
  }

  const options = rawOptions.map(normalizeOption);
  const optionLabels = new Set(options.map((option) => option.label));
  if (optionLabels.size !== options.length) {
    throw new Error(`“${paperName}”第 ${index + 1} 题存在重复选项标识`);
  }

  const answer = normalizeAnswer(
    question.answer ??
      question.correctAnswer ??
      question.correct_answer ??
      question["正确答案"] ??
      question["标准答案"]
  );
  if (!answer) throw new Error(`“${paperName}”第 ${index + 1} 题缺少标准答案`);

  for (const label of answer) {
    if (!optionLabels.has(label)) {
      throw new Error(`“${paperName}”第 ${index + 1} 题的答案“${label}”不在选项中`);
    }
  }

  const questionLabel = `“${paperName}”第 ${index + 1} 题`;
  const questionImages = Array.isArray(question.questionImages)
    ? question.questionImages.map((crop) => normalizeCrop(crop, "questionImages", questionLabel))
    : [];
  const explanationImages = Array.isArray(question.explanationImages)
    ? question.explanationImages.map((crop) =>
        normalizeCrop(crop, "explanationImages", questionLabel)
      )
    : [];

  return {
    number: cleanText(question.number ?? question.id ?? question["题号"] ?? index + 1),
    stem,
    options,
    answer,
    explanation: explanation || "本题暂未提供解析。",
    questionImages,
    explanationImages,
    source: question.source && typeof question.source === "object" ? question.source : null
  };
}

function normalizeData(rawData) {
  const data = Array.isArray(rawData) ? { papers: rawData } : rawData;
  const rawPapers = data?.papers ?? data?.["试卷列表"] ?? data?.["试卷"];
  if (!data || !Array.isArray(rawPapers) || rawPapers.length === 0) {
    throw new Error("题库必须包含非空的 papers 数组");
  }

  const paperIds = new Set();
  const papers = rawPapers.map((paper, paperIndex) => {
    if (!paper || typeof paper !== "object") {
      throw new Error(`第 ${paperIndex + 1} 套试卷格式无效`);
    }

    const name = cleanText(
      paper.name ?? paper.title ?? paper["套名"],
      `第 ${paperIndex + 1} 套试卷`
    );
    const id = cleanText(paper.id, `paper-${paperIndex + 1}`);
    if (paperIds.has(id)) throw new Error(`试卷 id“${id}”重复`);
    paperIds.add(id);

    const rawQuestions = paper.questions ?? paper["题目列表"];
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      throw new Error(`“${name}”必须包含至少 1 道题目`);
    }

    return {
      id,
      name,
      questions: rawQuestions.map((question, index) => normalizeQuestion(question, index, name))
    };
  });

  return { title: cleanText(data.title ?? data["题库名称"], "本地题库"), papers };
}

function getCurrentPaper() {
  return state.data.papers[state.paperIndex];
}

function getPaperState(paper = getCurrentPaper()) {
  const defaultValue = { currentIndex: 0, answers: {} };
  try {
    const saved = localStorage.getItem(`${STORAGE_PREFIX}:${state.dataKey}:${paper.id}`);
    if (!saved) return defaultValue;
    const parsed = JSON.parse(saved);
    return {
      currentIndex: Number.isInteger(parsed.currentIndex) ? parsed.currentIndex : 0,
      answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {}
    };
  } catch {
    return defaultValue;
  }
}

function getResumeStateKey() {
  return `${STORAGE_PREFIX}:${state.dataKey}:resume`;
}

function saveResumeState() {
  const paper = getCurrentPaper();
  if (!paper) return;

  try {
    localStorage.setItem(
      getResumeStateKey(),
      JSON.stringify({
        paperId: paper.id,
        questionIndex: state.questionIndex,
        mode: state.mode,
        selectedAnswer: state.selectedAnswer,
        updatedAt: new Date().toISOString()
      })
    );
  } catch {
    // The quiz remains usable when private browsing or storage policies block localStorage.
  }
}

function restoreResumeState() {
  try {
    const saved = localStorage.getItem(getResumeStateKey());
    if (!saved) return;

    const parsed = JSON.parse(saved);
    const paperIndex = state.data.papers.findIndex((paper) => paper.id === parsed.paperId);
    if (paperIndex < 0) return;

    state.paperIndex = paperIndex;
    const paper = getCurrentPaper();
    const paperState = getPaperState(paper);
    const savedQuestionIndex = Number.isInteger(parsed.questionIndex)
      ? parsed.questionIndex
      : paperState.currentIndex;
    state.questionIndex = Math.min(Math.max(0, savedQuestionIndex), paper.questions.length - 1);

    const wrongIndices = Object.entries(paperState.answers)
      .filter(([, record]) => record?.correct === false)
      .map(([index]) => Number(index));
    state.mode =
      parsed.mode === "wrong" && wrongIndices.includes(state.questionIndex) ? "wrong" : "all";

    const validLabels = new Set(paper.questions[state.questionIndex].options.map((option) => option.label));
    const selectedAnswer = normalizeAnswer(parsed.selectedAnswer);
    state.selectedAnswer =
      !paperState.answers[state.questionIndex] &&
      [...selectedAnswer].every((label) => validLabels.has(label))
        ? selectedAnswer
        : "";
  } catch {
    // Ignore invalid or unavailable saved state and start from the first question.
  }
}

function savePaperState(paperState) {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}:${state.dataKey}:${getCurrentPaper().id}`,
      JSON.stringify(paperState)
    );
    saveResumeState();
  } catch {
    showToast("浏览器未能保存进度，本次答题仍可继续。", "error");
  }
}

function getVisibleIndices() {
  const paper = getCurrentPaper();
  if (state.mode === "all") return paper.questions.map((_, index) => index);

  const paperState = getPaperState();
  return paper.questions
    .map((_, index) => index)
    .filter((index) => paperState.answers[index]?.correct === false);
}

function getCurrentQuestion() {
  return getCurrentPaper().questions[state.questionIndex];
}

function getAnswerRecord() {
  return getPaperState().answers[state.questionIndex] || null;
}

function getStats() {
  const paper = getCurrentPaper();
  const answers = getPaperState().answers;
  const records = Object.values(answers);
  return {
    total: paper.questions.length,
    done: records.length,
    wrong: records.filter((record) => record.correct === false).length
  };
}

function setMode(mode, preserveSelection = false) {
  state.mode = mode;
  for (const tab of elements.modeTabs) {
    const isActive = tab.dataset.mode === mode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  }

  const indices = getVisibleIndices();
  if (mode === "wrong" && indices.length > 0 && !indices.includes(state.questionIndex)) {
    state.questionIndex = indices[0];
  }
  if (!preserveSelection) state.selectedAnswer = "";
  saveResumeState();
  render();
}

function renderPaperSelect() {
  elements.paperSelect.replaceChildren();
  state.data.papers.forEach((paper, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = `${paper.name}（${paper.questions.length} 题）`;
    option.selected = index === state.paperIndex;
    elements.paperSelect.append(option);
  });
}

function createOptionElement(option, record) {
  const label = document.createElement("label");
  label.className = "option";
  label.dataset.answer = option.label;

  const input = document.createElement("input");
  input.type = getCurrentQuestion().answer.length > 1 ? "checkbox" : "radio";
  input.name = "answer";
  input.value = option.label;
  input.checked = (record?.selected || state.selectedAnswer).includes(option.label);
  input.disabled = Boolean(record);
  input.setAttribute("aria-label", `选项 ${option.label}：${option.text}`);

  const key = document.createElement("span");
  key.className = "option-key";
  key.textContent = option.label;

  const text = document.createElement("span");
  text.className = "option-text";
  text.textContent = option.text;

  const indicator = document.createElement("span");
  indicator.className = "option-indicator";
  indicator.setAttribute("aria-hidden", "true");

  label.append(input, key, text, indicator);
  if (input.checked) label.classList.add("selected");

  if (record) {
    label.classList.add("locked");
    if (getCurrentQuestion().answer.includes(option.label)) {
      label.classList.add("answer-correct");
    } else if (record.selected.includes(option.label)) {
      label.classList.add("answer-wrong");
    }
  }

  return label;
}

function renderSourceImages(container, crops, label) {
  container.replaceChildren();
  container.hidden = crops.length === 0;
  if (crops.length === 0) return;

  crops.forEach((crop, index) => {
    const frame = document.createElement("div");
    frame.className = "source-crop";

    const canvas = document.createElement("canvas");
    canvas.className = "source-canvas";
    canvas.width = Math.round(crop.width);
    canvas.height = Math.round(crop.height);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${label}${crops.length > 1 ? `（第 ${index + 1} 段）` : ""}`);
    canvas.style.aspectRatio = `${crop.width} / ${crop.height}`;

    const loading = document.createElement("span");
    loading.className = "media-loading";
    loading.textContent = "正在载入原卷图像…";
    frame.append(canvas, loading);
    container.append(frame);

    const image = new Image();
    image.decoding = "async";
    image.addEventListener("load", () => {
      if (!canvas.isConnected) return;
      const context = canvas.getContext("2d", { alpha: false });
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        image,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        canvas.width,
        canvas.height
      );
      loading.remove();
      frame.classList.add("loaded");
    });
    image.addEventListener("error", () => {
      loading.textContent = "原卷图像载入失败，请确认 assets/pages 文件夹完整。";
      loading.classList.add("error");
    });
    image.src = crop.src;
  });
}

function renderQuestion() {
  const question = getCurrentQuestion();
  const record = getAnswerRecord();
  const displayNumber = cleanText(question.number, state.questionIndex + 1);

  elements.questionNumber.textContent = `第 ${displayNumber} 题`;
  elements.questionStem.textContent = question.stem;
  elements.questionCard.classList.toggle("has-source-image", question.questionImages.length > 0);
  elements.answerForm.classList.toggle("source-answer-form", question.questionImages.length > 0);
  renderSourceImages(elements.questionMedia, question.questionImages, `第 ${displayNumber} 题原卷题目`);
  elements.optionsList.replaceChildren(
    ...question.options.map((option) => createOptionElement(option, record))
  );

  elements.questionStatus.className = "status-chip";
  if (!record) {
    elements.questionStatus.textContent = "未作答";
  } else if (record.correct) {
    elements.questionStatus.textContent = "回答正确";
    elements.questionStatus.classList.add("correct");
  } else {
    elements.questionStatus.textContent = "回答错误";
    elements.questionStatus.classList.add("wrong");
  }

  elements.submitButton.hidden = Boolean(record);
  elements.submitButton.disabled = !state.selectedAnswer;
  elements.resultPanel.hidden = !record;

  if (record) {
    elements.resultIcon.className = `result-icon ${record.correct ? "correct" : "wrong"}`;
    elements.resultIcon.innerHTML = record.correct
      ? '<svg viewBox="0 0 24 24"><path d="m6 12 4 4 8-8"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="m8 8 8 8m0-8-8 8"/></svg>';
    elements.resultTitle.textContent = record.correct ? "回答正确" : "回答错误";
    elements.answerLine.textContent = record.correct
      ? `标准答案：${question.answer}`
      : `你的答案：${record.selected}　·　标准答案：${question.answer}`;
    elements.explanationText.textContent = question.explanation;
    renderSourceImages(
      elements.explanationMedia,
      question.explanationImages,
      `第 ${displayNumber} 题原卷解析`
    );
  } else {
    renderSourceImages(elements.explanationMedia, [], "");
  }
}

function renderProgress() {
  const stats = getStats();
  const visibleIndices = getVisibleIndices();
  const visiblePosition = Math.max(0, visibleIndices.indexOf(state.questionIndex));
  const shownTotal = state.mode === "wrong" ? visibleIndices.length : stats.total;
  const current = shownTotal === 0 ? 0 : visiblePosition + 1;
  const percentage = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100);

  elements.positionText.textContent =
    state.mode === "wrong"
      ? `错题 ${current} / ${shownTotal}`
      : `第 ${state.questionIndex + 1} / ${stats.total} 题`;
  elements.doneText.textContent = `已完成 ${stats.done} 题`;
  elements.wrongCountBadge.textContent = String(stats.wrong);
  elements.progressBar.style.width = `${percentage}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(percentage));
  elements.progressTrack.setAttribute(
    "aria-label",
    `已完成 ${stats.done} 题，共 ${stats.total} 题`
  );
}

function renderNavigation() {
  const indices = getVisibleIndices();
  const position = indices.indexOf(state.questionIndex);
  const hasQuestions = indices.length > 0;
  const paperState = getPaperState();
  const hasUnanswered = getCurrentPaper().questions.some((_, index) => !paperState.answers[index]);

  elements.previousButton.disabled = !hasQuestions || position <= 0;
  elements.nextButton.disabled = !hasQuestions || position >= indices.length - 1;
  elements.nextUnansweredButton.hidden = state.mode === "wrong" || !hasUnanswered;
}

function render() {
  const visibleIndices = getVisibleIndices();
  const isEmpty = state.mode === "wrong" && visibleIndices.length === 0;
  elements.questionCard.hidden = isEmpty;
  elements.emptyState.hidden = !isEmpty;
  elements.dataSourceLabel.textContent = state.sourceLabel;

  renderProgress();
  renderNavigation();
  if (!isEmpty) renderQuestion();
}

function moveQuestion(direction) {
  const indices = getVisibleIndices();
  const position = indices.indexOf(state.questionIndex);
  const target = position + direction;
  if (target < 0 || target >= indices.length) return;

  state.questionIndex = indices[target];
  state.selectedAnswer = "";
  const paperState = getPaperState();
  paperState.currentIndex = state.questionIndex;
  savePaperState(paperState);
  render();
  elements.questionCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  elements.toastRegion.append(toast);
  window.setTimeout(() => {
    toast.classList.add("leaving");
    window.setTimeout(() => toast.remove(), 220);
  }, 2800);
}

function submitAnswer(event) {
  event.preventDefault();
  if (!state.selectedAnswer || getAnswerRecord()) return;

  const question = getCurrentQuestion();
  const selected = normalizeAnswer(state.selectedAnswer);
  const correct = selected === question.answer;
  const paperState = getPaperState();
  paperState.answers[state.questionIndex] = {
    selected,
    correct,
    answeredAt: new Date().toISOString()
  };
  paperState.currentIndex = state.questionIndex;
  savePaperState(paperState);
  render();

  if (correct) {
    showToast("回答正确，做得不错。");
  } else {
    showToast("已加入错题，查看解析后再巩固一次。", "error");
  }

  const stats = getStats();
  if (stats.done === stats.total) {
    const correctCount = stats.total - stats.wrong;
    showToast(`本套试卷已完成：答对 ${correctCount} 题，答错 ${stats.wrong} 题。`);
  }
}

function selectAnswer(event) {
  const input = event.target.closest('input[name="answer"]');
  if (!input || getAnswerRecord()) return;
  const isMultiple = getCurrentQuestion().answer.length > 1;
  state.selectedAnswer = isMultiple
    ? [...elements.optionsList.querySelectorAll('input[name="answer"]:checked')]
        .map((item) => item.value)
        .sort()
        .join("")
    : input.value;

  for (const option of elements.optionsList.querySelectorAll(".option")) {
    option.classList.toggle("selected", state.selectedAnswer.includes(option.dataset.answer));
  }
  elements.submitButton.disabled = !state.selectedAnswer;
  saveResumeState();
}

function findNextUnanswered() {
  const paper = getCurrentPaper();
  const answers = getPaperState().answers;
  const start = state.questionIndex + 1;
  const orderedIndices = [
    ...paper.questions.slice(start).map((_, index) => index + start),
    ...paper.questions.slice(0, start).map((_, index) => index)
  ];
  const nextIndex = orderedIndices.find((index) => !answers[index]);
  if (nextIndex === undefined) {
    showToast("本套试卷已经全部完成。");
    return;
  }

  state.questionIndex = nextIndex;
  state.selectedAnswer = "";
  const paperState = getPaperState();
  paperState.currentIndex = nextIndex;
  savePaperState(paperState);
  render();
}

function changePaper() {
  state.paperIndex = Number(elements.paperSelect.value);
  state.mode = "all";
  state.selectedAnswer = "";
  const paperState = getPaperState();
  state.questionIndex = Math.min(
    Math.max(0, paperState.currentIndex),
    getCurrentPaper().questions.length - 1
  );
  setMode("all");
}

async function loadJsonFile(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    showToast("题库文件超过 20 MB，请拆分后再导入。", "error");
    return;
  }

  try {
    const text = await file.text();
    const rawData = JSON.parse(text);
    applyData(rawData, file.name);
    showToast(`已载入 ${state.data.papers.length} 套试卷。`);
  } catch (error) {
    showToast(`导入失败：${error.message}`, "error");
  } finally {
    elements.fileInput.value = "";
  }
}

function applyData(rawData, sourceLabel) {
  const normalized = normalizeData(rawData);
  state.data = normalized;
  state.dataKey = createDataKey(rawData);
  state.paperIndex = 0;
  state.mode = "all";
  state.selectedAnswer = "";
  state.sourceLabel = sourceLabel;
  restoreResumeState();
  renderPaperSelect();
  setMode(state.mode, true);
}

async function tryLoadDefaultJson() {
  if (window.PDF_QUIZ_DATA) {
    restoreResumeState();
    renderPaperSelect();
    setMode(state.mode, true);
    return;
  }

  if (window.location.protocol === "file:") {
    restoreResumeState();
    renderPaperSelect();
    setMode(state.mode, true);
    return;
  }

  try {
    const response = await fetch("./questions.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawData = await response.json();
    applyData(rawData, "questions.json");
  } catch {
    renderPaperSelect();
    render();
    showToast("未读取到 questions.json，已使用内置示例题库。");
  }
}

function resetCurrentPaper() {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}:${state.dataKey}:${getCurrentPaper().id}`);
  } catch {
    // Rendering the cleared in-memory view is still useful if storage is unavailable.
  }
  state.questionIndex = 0;
  state.selectedAnswer = "";
  state.mode = "all";
  setMode("all");
  showToast("当前试卷已重置。");
}

elements.paperSelect.addEventListener("change", changePaper);
elements.fileInput.addEventListener("change", (event) => loadJsonFile(event.target.files[0]));
elements.answerForm.addEventListener("submit", submitAnswer);
elements.optionsList.addEventListener("change", selectAnswer);
elements.previousButton.addEventListener("click", () => moveQuestion(-1));
elements.nextButton.addEventListener("click", () => moveQuestion(1));
elements.nextUnansweredButton.addEventListener("click", findNextUnanswered);
elements.backToAll.addEventListener("click", () => setMode("all"));
elements.modeTabs.forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

elements.resetButton.addEventListener("click", () => {
  if (typeof elements.confirmDialog.showModal === "function") {
    elements.confirmDialog.showModal();
  } else if (window.confirm("确定重置当前试卷的所有答题记录吗？")) {
    resetCurrentPaper();
  }
});

elements.confirmDialog.addEventListener("close", () => {
  if (elements.confirmDialog.returnValue === "confirm") resetCurrentPaper();
});

window.addEventListener("pagehide", saveResumeState);

document.addEventListener("keydown", (event) => {
  if (event.target.matches("select, input, button") || elements.confirmDialog.open) return;

  if (event.key === "ArrowLeft") moveQuestion(-1);
  if (event.key === "ArrowRight") moveQuestion(1);
  if (event.key === "Enter" && state.selectedAnswer && !getAnswerRecord()) {
    elements.answerForm.requestSubmit();
  }

  const number = Number(event.key);
  if (Number.isInteger(number) && number > 0 && !getAnswerRecord()) {
    const option = getCurrentQuestion()?.options[number - 1];
    if (!option) return;
    state.selectedAnswer = option.label;
    const escapedLabel =
      window.CSS && typeof window.CSS.escape === "function"
        ? window.CSS.escape(option.label)
        : option.label.replace(/["\\]/g, "\\$&");
    const input = elements.optionsList.querySelector(`input[value="${escapedLabel}"]`);
    if (input) {
      input.checked = true;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
});

tryLoadDefaultJson();
