/* ============================================================
   App — main controller. Single-page state machine:
   'landing' -> 'exam' -> 'results'
   ============================================================ */

const App = (() => {
  const root = document.getElementById('app');

  let state = {
    screen: 'landing',
    theme: Storage.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    manifest: [],
    selectedSubjects: [],
    countPerSubject: 20,
    durationMinutes: 60,
    shuffle: true,

    // active session
    session: null, // {id, questions, answers, flags, startedAt, durationMinutes, subjectKeys}
    currentIndex: 0,
    timeRemainingSec: 0,
    timerHandle: null,
    autosaveTimeout: null,

    // results
    lastResult: null,
    reviewFilter: 'all', // all | correct | incorrect | flagged | unanswered
    openExplanations: {}, // questionId -> bool
  };

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    Storage.set('theme', state.theme);
  }

  function setTheme(t) {
    state.theme = t;
    applyTheme();
    render();
  }

  // ---------- Init ----------
  async function init() {
    applyTheme();
    try {
      state.manifest = await DataStore.loadManifest();
    } catch (e) {
      root.innerHTML = `<div style="padding:40px;font-family:sans-serif">Failed to load exam data: ${e.message}</div>`;
      return;
    }
    // try resume an in-progress session
    const saved = Storage.get('activeSession');
    if (saved && saved.questions && saved.questions.length) {
      state.session = saved;
      state.currentIndex = saved.currentIndex || 0;
      state.timeRemainingSec = saved.timeRemainingSec;
      state.screen = 'exam';
      startTimer();
    }
    render();
  }

  // ---------- Landing screen actions ----------
  function toggleSubject(key) {
    const idx = state.selectedSubjects.indexOf(key);
    if (idx >= 0) state.selectedSubjects.splice(idx, 1);
    else state.selectedSubjects.push(key);
    render();
  }

  function selectAllSubjects() {
    state.selectedSubjects = state.manifest.map(s => s.key);
    render();
  }

  function clearSubjects() {
    state.selectedSubjects = [];
    render();
  }

  function setCountPerSubject(n) {
    state.countPerSubject = n;
    render();
  }

  function adjustDuration(delta) {
    state.durationMinutes = Math.max(5, Math.min(240, state.durationMinutes + delta));
    render();
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    render();
  }

  async function startExam() {
    if (state.selectedSubjects.length === 0) return;
    const seed = Date.now() % 100000;
    const questions = await DataStore.buildQuestionSet({
      subjectKeys: state.selectedSubjects,
      countPerSubject: state.countPerSubject,
      shuffleQuestions: state.shuffle,
      shuffleAcrossSubjects: state.shuffle && state.selectedSubjects.length > 1,
      shuffleSeed: seed,
    });

    const session = {
      id: 'session-' + Date.now(),
      questions,
      answers: {},       // questionId -> letter | string
      flags: {},         // questionId -> bool
      subjectKeys: state.selectedSubjects.slice(),
      durationMinutes: state.durationMinutes,
      startedAt: Date.now(),
      currentIndex: 0,
      timeRemainingSec: state.durationMinutes * 60,
    };

    state.session = session;
    state.currentIndex = 0;
    state.timeRemainingSec = session.timeRemainingSec;
    state.screen = 'exam';
    persistSession();
    startTimer();
    render();
  }

  // ---------- Exam screen actions ----------
  function persistSession() {
    if (!state.session) return;
    state.session.currentIndex = state.currentIndex;
    state.session.timeRemainingSec = state.timeRemainingSec;
    Storage.set('activeSession', state.session);
    flashAutosave();
  }

  let autosaveFlashTimeout = null;
  function flashAutosave() {
    const el = document.getElementById('autosave-dot');
    if (!el) return;
    el.style.opacity = '1';
    clearTimeout(autosaveFlashTimeout);
    autosaveFlashTimeout = setTimeout(() => { if (el) el.style.opacity = '0.25'; }, 600);
  }

  function startTimer() {
    stopTimer();
    state.timerHandle = setInterval(() => {
      state.timeRemainingSec -= 1;
      if (state.timeRemainingSec <= 0) {
        state.timeRemainingSec = 0;
        stopTimer();
        submitExam(true);
        return;
      }
      updateTimerDisplay();
      if (state.timeRemainingSec % 5 === 0) persistSession();
    }, 1000);
  }

  function stopTimer() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function updateTimerDisplay() {
    const pod = document.getElementById('timer-pod');
    const text = document.getElementById('timer-text');
    if (!pod || !text) return;
    text.textContent = formatTime(state.timeRemainingSec);
    pod.classList.remove('warn', 'critical');
    const total = state.session.durationMinutes * 60;
    if (state.timeRemainingSec <= total * 0.05 || state.timeRemainingSec <= 60) pod.classList.add('critical');
    else if (state.timeRemainingSec <= total * 0.15) pod.classList.add('warn');
  }

  function formatTime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function currentQuestion() {
    return state.session.questions[state.currentIndex];
  }

  function setAnswer(letterOrText) {
    const q = currentQuestion();
    state.session.answers[q.id] = letterOrText;
    persistSession();
    renderQuestionPanelOnly();
    renderNavigatorOnly();
  }

  function toggleFlag() {
    const q = currentQuestion();
    state.session.flags[q.id] = !state.session.flags[q.id];
    persistSession();
    renderQuestionPanelOnly();
    renderNavigatorOnly();
  }

  function goTo(index) {
    if (index < 0 || index >= state.session.questions.length) return;
    state.currentIndex = index;
    persistSession();
    render();
    document.getElementById('nav-overlay')?.classList.remove('mobile-open');
  }

  function nextQuestion() { goTo(state.currentIndex + 1); }
  function prevQuestion() { goTo(state.currentIndex - 1); }

  function confirmSubmit() {
    state.showSubmitModal = true;
    render();
  }
  function cancelSubmit() {
    state.showSubmitModal = false;
    render();
  }

  function submitExam(autoSubmitted = false) {
    stopTimer();
    const session = state.session;
    const questions = session.questions;
    const answers = session.answers;

    let correct = 0, incorrect = 0, unanswered = 0, mcqGraded = 0, textCount = 0;
    const perSubject = {}; // key -> {correct, total}

    questions.forEach(q => {
      const subj = q.subject;
      perSubject[subj] = perSubject[subj] || { correct: 0, total: 0, title: q.subjectTitle };
      perSubject[subj].total += 1;

      const ans = answers[q.id];
      if (q.type === 'mcq') {
        mcqGraded += 1;
        if (!ans) { unanswered += 1; return; }
        if (q.correctLetter && ans === q.correctLetter) {
          correct += 1;
          perSubject[subj].correct += 1;
        } else if (q.correctLetter) {
          incorrect += 1;
        }
      } else {
        textCount += 1;
        if (!ans || !ans.trim()) unanswered += 1;
      }
    });

    const gradedTotal = questions.filter(q => q.type === 'mcq' && q.correctLetter).length;
    const pct = gradedTotal > 0 ? Math.round((correct / gradedTotal) * 100) : 0;
    const timeTakenSec = session.durationMinutes * 60 - state.timeRemainingSec;

    state.lastResult = {
      questions, answers, flags: session.flags,
      correct, incorrect, unanswered, gradedTotal, textCount,
      pct, pass: pct >= 75,
      timeTakenSec, autoSubmitted,
      perSubject,
    };

    Storage.remove('activeSession');
    state.session = null;
    state.screen = 'results';
    state.showSubmitModal = false;
    state.reviewFilter = 'all';
    state.openExplanations = {};
    render();
  }

  function exitToLanding() {
    if (state.session) {
      const ok = confirm('Exit this exam? Your progress is saved and you can resume later.');
      if (!ok) return;
    }
    stopTimer();
    state.screen = 'landing';
    render();
  }

  function startNewExam() {
    state.lastResult = null;
    state.screen = 'landing';
    render();
  }

  // ---------- Results screen actions ----------
  function setReviewFilter(f) {
    state.reviewFilter = f;
    renderResultsOnly();
  }

  async function toggleExplanation(qId) {
    state.openExplanations[qId] = !state.openExplanations[qId];
    renderResultsOnly();
    if (state.openExplanations[qId]) {
      const card = document.querySelector(`[data-explain-body="${qId}"]`);
      if (!card) return;
      const q = state.lastResult.questions.find(x => x.id === qId);
      const userAns = state.lastResult.answers[qId];
      card.innerHTML = `<div class="explain-loading"><span class="spinner"></span> Generating explanation…</div>`;
      try {
        const html = await Explain.getExplanation(q, userAns);
        card.innerHTML = html;
      } catch (e) {
        card.innerHTML = `<div class="explain-error"><span>Couldn't generate an explanation right now (${escapeHtml(e.message)}).</span></div>`;
      }
    }
  }

  // ---------- Render ----------
  // Actual DOM rendering is implemented in ui.js and registered here via
  // App.registerRenderers(...) to keep state/logic separate from markup.
  let renderers = {
    landing: () => {}, exam: () => {}, results: () => {},
    questionPanel: () => {}, navigator: () => {}, resultsBody: () => {},
  };

  function registerRenderers(r) { renderers = Object.assign(renderers, r); }

  function render() {
    if (state.screen === 'landing') return renderers.landing();
    if (state.screen === 'exam') return renderers.exam();
    if (state.screen === 'results') return renderers.results();
  }

  function renderQuestionPanelOnly() { renderers.questionPanel(); }
  function renderNavigatorOnly() { renderers.navigator(); }
  function renderResultsOnly() { renderers.resultsBody(); }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  // expose for inline handlers
  return {
    init, state,
    setTheme, toggleSubject, selectAllSubjects, clearSubjects,
    setCountPerSubject, adjustDuration, toggleShuffle, startExam,
    setAnswer, toggleFlag, goTo, nextQuestion, prevQuestion,
    confirmSubmit, cancelSubmit, submitExam, exitToLanding, startNewExam,
    setReviewFilter, toggleExplanation,
    formatTime, currentQuestion, escapeHtml,
    registerRenderers,
    get root() { return root; },
    _render: render,
    _updateTimerDisplay: updateTimerDisplay,
  };
})();
