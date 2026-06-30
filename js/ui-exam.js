/* ============================================================
   UI — Exam screen
   ============================================================ */

(function () {
  const { state, root } = App;
  const { iconFlag, iconMenu, iconClose } = window.UIIcons;

  function answeredCount() {
    return Object.keys(state.session.answers).filter(id => {
      const v = state.session.answers[id];
      return v !== undefined && v !== null && String(v).trim() !== '';
    }).length;
  }

  function flaggedCount() {
    return Object.values(state.session.flags).filter(Boolean).length;
  }

  function renderExam() {
    const session = state.session;
    const q = session.questions[state.currentIndex];
    const total = session.questions.length;
    const answered = answeredCount();
    const pct = Math.round((answered / total) * 100);

    root.innerHTML = `
      <div class="exam-shell">
        <div class="exam-topbar">
          <div class="exam-topbar-title">${escapeSubjectList()}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="progress-text mono">${answered}/${total} answered</div>
          <div class="timer-pod" id="timer-pod">
            <span class="timer-dot"></span>
            <span id="timer-text">${App.formatTime(state.timeRemainingSec)}</span>
          </div>
          <button class="btn btn-primary btn-sm" onclick="App.confirmSubmit()">Submit</button>
        </div>
        <div class="exam-body">
          <div class="question-panel" id="question-panel">${questionPanelInner(q)}</div>
          <div class="navigator-panel" id="nav-overlay">${navigatorInner()}</div>
        </div>
        <button class="mobile-nav-toggle" onclick="document.getElementById('nav-overlay').classList.add('mobile-open')" aria-label="Open question navigator">${iconMenu()}</button>
      </div>
      ${state.showSubmitModal ? submitModalHtml() : ''}
    `;
    App._updateTimerDisplay();
  }

  function escapeSubjectList() {
    const titles = state.session.subjectKeys.map(k => {
      const m = state.manifest.find(x => x.key === k);
      return m ? m.shortTitle : k;
    });
    return titles.length <= 2 ? titles.join(' · ') : `${titles.length} subjects`;
  }

  function questionPanelInner(q) {
    const flagged = !!state.session.flags[q.id];
    const userAns = state.session.answers[q.id];

    return `
      <div class="question-meta-row">
        <div class="question-index">Question <strong>${state.currentIndex + 1}</strong> of ${state.session.questions.length} <span style="margin-left:8px;opacity:.7">${escapeHtml(q.subjectTitle)} · #${q.num}</span></div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="question-type-tag">${q.type === 'mcq' ? 'Multiple choice' : 'Written answer'}</span>
          <button class="flag-btn ${flagged ? 'flagged' : ''}" onclick="App.toggleFlag()">${iconFlag()} ${flagged ? 'Flagged' : 'Flag'}</button>
        </div>
      </div>
      <p class="question-text">${escapeHtml(q.text)}</p>
      ${q.type === 'mcq' ? optionsHtml(q, userAns) : textAnswerHtml(q, userAns)}
      ${navControlsHtml()}
    `;
  }

  function optionsHtml(q, userAns) {
    return `
      <div class="options-list" role="radiogroup">
        ${q.options.map(o => `
          <button class="option-row ${userAns === o.letter ? 'selected' : ''}" role="radio" aria-checked="${userAns === o.letter}" onclick="App.setAnswer('${o.letter}')">
            <span class="option-letter">${o.letter}</span>
            <span class="option-text">${escapeHtml(o.text)}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  function textAnswerHtml(q, userAns) {
    return `
      <div class="text-answer-area">
        <textarea placeholder="Type your answer here…" oninput="App.setAnswer(this.value)">${escapeHtml(userAns || '')}</textarea>
        <div class="text-answer-hint">Written answers aren't auto-graded unless a model answer is on file — they'll be shown for self/manual review after submission.</div>
      </div>
    `;
  }

  function navControlsHtml() {
    return `
      <div class="nav-controls">
        <div style="display:flex;gap:10px;">
          <button class="btn btn-ghost" ${state.currentIndex === 0 ? 'disabled' : ''} onclick="App.prevQuestion()">← Previous</button>
          <button class="btn btn-ghost" ${state.currentIndex === state.session.questions.length - 1 ? 'disabled' : ''} onclick="App.nextQuestion()">Next →</button>
        </div>
        <div class="autosave-indicator"><span class="dot" id="autosave-dot" style="opacity:.25"></span>Autosaved</div>
      </div>
    `;
  }

  function navigatorInner() {
    const session = state.session;
    return `
      <div class="navigator-header">
        <span class="navigator-title">Question navigator</span>
        <button class="navigator-close" onclick="document.getElementById('nav-overlay').classList.remove('mobile-open')">${iconClose()}</button>
      </div>
      <div class="navigator-legend">
        <span class="legend-item"><span class="legend-dot answered"></span>Answered</span>
        <span class="legend-item"><span class="legend-dot unanswered"></span>Unanswered</span>
        <span class="legend-item"><span class="legend-dot flagged"></span>Flagged</span>
      </div>
      <div class="navigator-grid" id="navigator-grid">
        ${session.questions.map((q, i) => {
          const ans = session.answers[q.id];
          const isAnswered = ans !== undefined && ans !== null && String(ans).trim() !== '';
          const isFlagged = !!session.flags[q.id];
          const isCurrent = i === state.currentIndex;
          return `<button class="nav-cell ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''} ${isCurrent ? 'current' : ''}" onclick="App.goTo(${i})" title="Question ${i + 1}">${i + 1}</button>`;
        }).join('')}
      </div>
      <div class="navigator-footer">
        <div class="navigator-stats">
          <span>${answeredCount()} answered</span>
          <span>${flaggedCount()} flagged</span>
          <span>${session.questions.length - answeredCount()} left</span>
        </div>
        <button class="btn btn-primary" onclick="App.confirmSubmit()">Submit exam</button>
      </div>
    `;
  }

  function submitModalHtml() {
    const session = state.session;
    const total = session.questions.length;
    const answered = answeredCount();
    const unanswered = total - answered;
    const flagged = flaggedCount();
    return `
      <div class="modal-overlay" onclick="if(event.target===this) App.cancelSubmit()">
        <div class="modal-card">
          <h3 class="modal-title">Submit this exam?</h3>
          <p class="modal-body">You can't change answers after submitting. Review the breakdown below before you commit.</p>
          <div class="modal-stats">
            <div class="modal-stat"><div class="modal-stat-num mono">${answered}</div><div class="modal-stat-label">Answered</div></div>
            <div class="modal-stat"><div class="modal-stat-num mono" style="color:var(--red)">${unanswered}</div><div class="modal-stat-label">Unanswered</div></div>
            <div class="modal-stat"><div class="modal-stat-num mono" style="color:var(--amber)">${flagged}</div><div class="modal-stat-label">Flagged</div></div>
          </div>
          <div class="modal-actions">
            <button class="btn btn-ghost" onclick="App.cancelSubmit()">Keep working</button>
            <button class="btn btn-primary" onclick="App.submitExam(false)">Submit now</button>
          </div>
        </div>
      </div>
    `;
  }

  function escapeHtml(str) { return App.escapeHtml(str); }

  function renderQuestionPanel() {
    const panel = document.getElementById('question-panel');
    if (!panel) return;
    const q = state.session.questions[state.currentIndex];
    panel.innerHTML = questionPanelInner(q);
  }

  function renderNavigator() {
    const nav = document.getElementById('nav-overlay');
    if (!nav) return;
    nav.innerHTML = navigatorInner();
    // also refresh the topbar progress
    const total = state.session.questions.length;
    const answered = answeredCount();
    const pct = Math.round((answered / total) * 100);
    const fill = document.querySelector('.progress-fill');
    const text = document.querySelector('.progress-text');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = `${answered}/${total} answered`;
  }

  App.registerRenderers({ exam: renderExam, questionPanel: renderQuestionPanel, navigator: renderNavigator });
})();
