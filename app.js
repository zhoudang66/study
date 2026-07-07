(function () {
  const bank = window.QUIZ_BANK;
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  const els = {
    bankMeta: document.getElementById("bankMeta"),
    chapterSearch: document.getElementById("chapterSearch"),
    chapterList: document.getElementById("chapterList"),
    modeLabel: document.getElementById("modeLabel"),
    quizTitle: document.getElementById("quizTitle"),
    shuffleQuestions: document.getElementById("shuffleQuestions"),
    startBtn: document.getElementById("startBtn"),
    retryBtn: document.getElementById("retryBtn"),
    submitBtn: document.getElementById("submitBtn"),
    wrongOnlyBtn: document.getElementById("wrongOnlyBtn"),
    allQuestionsBtn: document.getElementById("allQuestionsBtn"),
    quizForm: document.getElementById("quizForm"),
    resultPanel: document.getElementById("resultPanel"),
    resultTitle: document.getElementById("resultTitle"),
    resultCorrect: document.getElementById("resultCorrect"),
    resultWrong: document.getElementById("resultWrong"),
    resultBlank: document.getElementById("resultBlank"),
    statCount: document.getElementById("statCount"),
    statTotal: document.getElementById("statTotal"),
    statScore: document.getElementById("statScore"),
    statRate: document.getElementById("statRate")
  };

  const state = {
    chapterId: "all",
    attempt: [],
    submitted: false,
    result: null,
    wrongOnly: false
  };

  function allQuestions() {
    return bank.chapters.flatMap((chapter) =>
      chapter.questions.map((question) => ({
        ...question,
        chapterId: chapter.id,
        chapterTitle: chapter.title
      }))
    );
  }

  function getQuestionPool() {
    if (state.chapterId === "all") return allQuestions();
    const chapter = bank.chapters.find((item) => item.id === state.chapterId);
    return chapter
      ? chapter.questions.map((question) => ({
          ...question,
          chapterId: chapter.id,
          chapterTitle: chapter.title
        }))
      : [];
  }

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    const left = [...a].sort().join("|");
    const right = [...b].sort().join("|");
    return left === right;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function selectedIds(questionId) {
    const checked = els.quizForm.querySelectorAll(`input[name="${questionId}"]:checked`);
    return Array.from(checked).map((input) => input.value);
  }

  function selectedDisplayText(view) {
    const ids = selectedIds(view.id);
    if (!ids.length) return "未作答";
    return ids
      .map((id) => {
        const index = view.options.findIndex((option) => option.id === id);
        const option = view.options[index];
        return option ? `${letters[index]}. ${option.text}` : id;
      })
      .join("；");
  }

  function correctDisplayText(view) {
    return view.options
      .map((option, index) => ({ option, index }))
      .filter(({ option }) => option.correct)
      .map(({ option, index }) => `${letters[index]}. ${option.text}`)
      .join("；");
  }

  function buildAttempt() {
    const pool = getQuestionPool();
    const questions = els.shuffleQuestions.checked ? shuffle(pool) : [...pool];
    state.attempt = questions.map((question) => ({
      ...question,
      options: shuffle(question.options)
    }));
    state.submitted = false;
    state.result = null;
    state.wrongOnly = false;
    els.wrongOnlyBtn.setAttribute("aria-pressed", "false");
    render();
  }

  function renderChapterList() {
    const keyword = els.chapterSearch.value.trim().toLowerCase();
    const total = bank.meta.questionCount;
    const items = [
      { id: "all", title: "全部题库", count: total },
      ...bank.chapters.map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        count: chapter.questions.length
      }))
    ];

    els.chapterList.innerHTML = items
      .filter((item) => !keyword || item.title.toLowerCase().includes(keyword))
      .map((item) => `
        <button class="chapter-btn ${item.id === state.chapterId ? "active" : ""}" type="button" data-chapter="${item.id}">
          <span>
            <strong>${escapeHtml(item.title)}</strong>
            <span>${item.id === "all" ? "综合练习" : `第 ${item.id.replace("ch", "")} 章`}</span>
          </span>
          <span class="chapter-count">${item.count}</span>
        </button>
      `)
      .join("");
  }

  function renderHeader() {
    const pool = getQuestionPool();
    const totalScore = pool.reduce((sum, question) => sum + question.score, 0);
    const chapter = bank.chapters.find((item) => item.id === state.chapterId);
    els.bankMeta.textContent = `${bank.meta.chapterCount} 章 / ${bank.meta.questionCount} 题`;
    els.modeLabel.textContent = state.chapterId === "all" ? "综合练习" : "章节练习";
    els.quizTitle.textContent = state.chapterId === "all" ? bank.meta.title : chapter?.title || "请选择章节";
    els.statCount.textContent = String(pool.length);
    els.statTotal.textContent = String(totalScore);
    els.statScore.textContent = state.result ? String(state.result.score) : "--";
    els.statRate.textContent = state.result ? `${state.result.rate}%` : "--";
  }

  function renderQuestions() {
    if (!state.attempt.length) {
      els.quizForm.innerHTML = '<div class="empty-state">请选择章节后开始答题</div>';
      return;
    }

    els.quizForm.classList.toggle("submitted", state.submitted);
    els.quizForm.innerHTML = state.attempt.map((view, index) => {
      const selected = state.submitted ? selectedIds(view.id) : [];
      const isCorrect = state.submitted && sameSet(selected, view.correctOptionIds);
      const isWrong = state.submitted && !isCorrect;
      const hidden = state.wrongOnly && !isWrong;
      const note = view.notes?.length
        ? `<div class="note">${view.notes.map(escapeHtml).join("；")}</div>`
        : "";
      const options = view.options.map((option, optionIndex) => {
        const checked = selected.includes(option.id);
        const correctClass = state.submitted && option.correct ? "correct-answer" : "";
        const wrongClass = state.submitted && checked && !option.correct ? "wrong-answer" : "";
        const inputType = view.multiple ? "checkbox" : "radio";
        return `
          <label class="option ${correctClass} ${wrongClass}">
            <input type="${inputType}" name="${view.id}" value="${escapeHtml(option.id)}" ${checked ? "checked" : ""} ${state.submitted ? "disabled" : ""}>
            <span class="option-letter">${letters[optionIndex]}</span>
            <span>${escapeHtml(option.text)}</span>
          </label>
        `;
      }).join("");
      const statusClass = state.submitted ? (isCorrect ? "correct" : "wrong") : "";

      return `
        <article class="question-card ${statusClass} ${hidden ? "hidden-by-filter" : ""}" data-question-id="${view.id}">
          <div class="question-head">
            <div class="question-meta">
              <span class="pill">第 ${index + 1} 题</span>
              <span class="pill">${escapeHtml(view.type)}</span>
              <span class="pill warn">${escapeHtml(view.chapterTitle)}</span>
            </div>
            <span class="question-score">${view.score} 分</span>
          </div>
          <p class="stem">${escapeHtml(view.stem)}</p>
          <div class="options">${options}</div>
          <div class="feedback">
            <div><strong>正确答案：</strong>${escapeHtml(correctDisplayText(view))}</div>
            <div><strong>你的答案：</strong>${escapeHtml(selectedDisplayText(view))}</div>
            ${note}
          </div>
        </article>
      `;
    }).join("");
  }

  function renderResult() {
    if (!state.result) {
      els.resultPanel.hidden = true;
      return;
    }
    els.resultPanel.hidden = false;
    els.resultTitle.textContent = `${state.result.score} / ${state.result.total} 分`;
    els.resultCorrect.textContent = `正确 ${state.result.correct}`;
    els.resultWrong.textContent = `错误 ${state.result.wrong}`;
    els.resultBlank.textContent = `未答 ${state.result.blank}`;
  }

  function render() {
    renderChapterList();
    renderHeader();
    renderResult();
    renderQuestions();
    if (window.lucide) window.lucide.createIcons();
  }

  function grade() {
    if (!state.attempt.length) return;
    let score = 0;
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const total = state.attempt.reduce((sum, question) => sum + question.score, 0);

    state.attempt.forEach((view) => {
      const selected = selectedIds(view.id);
      if (!selected.length) {
        blank += 1;
        wrong += 1;
        return;
      }
      if (sameSet(selected, view.correctOptionIds)) {
        score += view.score;
        correct += 1;
      } else {
        wrong += 1;
      }
    });

    state.submitted = true;
    state.result = {
      score,
      total,
      correct,
      wrong,
      blank,
      rate: total ? Math.round((score / total) * 100) : 0
    };
    render();
    els.resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  els.chapterList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-chapter]");
    if (!button) return;
    state.chapterId = button.dataset.chapter;
    buildAttempt();
  });

  els.chapterSearch.addEventListener("input", renderChapterList);
  els.startBtn.addEventListener("click", buildAttempt);
  els.retryBtn.addEventListener("click", buildAttempt);
  els.submitBtn.addEventListener("click", grade);
  els.shuffleQuestions.addEventListener("change", buildAttempt);

  els.wrongOnlyBtn.addEventListener("click", () => {
    if (!state.submitted) return;
    state.wrongOnly = true;
    els.wrongOnlyBtn.setAttribute("aria-pressed", "true");
    renderQuestions();
  });

  els.allQuestionsBtn.addEventListener("click", () => {
    state.wrongOnly = false;
    els.wrongOnlyBtn.setAttribute("aria-pressed", "false");
    renderQuestions();
  });

  renderChapterList();
  buildAttempt();
})();
