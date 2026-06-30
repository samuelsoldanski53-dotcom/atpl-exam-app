/* ============================================================
   UI — Results & Review screen
   ============================================================ */

(function () {
  const { state, root } = App;
  const { iconChevronDown } = window.UIIcons;

  function escapeHtml(str) { return App.escapeHtml(str); }

  function renderResults() {
    const r = state.lastResult;
    root.innerHTML = `
      <div class="app-shell">
        ${window.uiTopbarHtml(false)}
        <div class="results-shell">
          ${scoreHeroHtml(r)}
          ${topicBreakdownHtml(r)}
          <div class="section-label">Question-by-question review<span class="rule"></span></div>
          <div class="review-toolbar">
            <div class="filter-pills" id="review-filter-pills">${filterPillsHtml()}</div>
          </div>
          <div class="review-list" id="review-list">${reviewListHtml(r)}</div>
          <div class="results-actions">
            <button class="btn btn-primary" onclick="App.startNewExam()">Start a new exam</button>
            <button class="btn btn-ghost" onclick="window.print()">Print / save as PDF</button>
          </div>
        </div>
      </div>
    `;
  }

  function scoreHeroHtml(r) {
    const radius = 100;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (r.pct / 100) * circumference;
    const passClass = r.pass ? '' : 'fail';
    return `
      <div class="results-hero">
        <div class="score-dial">
          <svg viewBox="0 0 240 240">
            <circle class="score-dial-track" cx="120" cy="120" r="${radius}"/>
            <circle class="score-dial-fill ${passClass}" cx="120" cy="120" r="${radius}"
              stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
          </svg>
          <div class="score-dial-center">
            <div class="score-dial-pct mono">${r.pct}%</div>
            <div class="score-dial-label">${r.correct} / ${r.gradedTotal} correct</div>
          </div>
        </div>
        <div>
          <h2 class="results-summary-title">${r.autoSubmitted ? 'Time\'s up — exam submitted' : 'Exam complete'}</h2>
          <div class="pass-badge ${r.pass ? 'pass' : 'fail'}">${r.pass ? 'Pass · 75%+' : 'Below pass mark · 75%'}</div>
          <p class="results-summary-sub" style="margin-top:14px">Completed in ${App.formatTime(r.timeTakenSec)}${r.autoSubmitted ? ' (auto-submitted when time expired)' : ''}.</p>
          <div class="stat-strip">
            <div class="stat-box"><div class="stat-box-num mono" style="color:var(--teal)">${r.correct}</div><div class="stat-box-label">Correct</div></div>
            <div class="stat-box"><div class="stat-box-num mono" style="color:var(--red)">${r.incorrect}</div><div class="stat-box-label">Incorrect</div></div>
            <div class="stat-box"><div class="stat-box-num mono" style="color:var(--ink-faint)">${r.unanswered}</div><div class="stat-box-label">Unanswered</div></div>
            <div class="stat-box"><div class="stat-box-num mono">${r.textCount}</div><div class="stat-box-label">Written (manual)</div></div>
          </div>
        </div>
      </div>
    `;
  }

  function topicBreakdownHtml(r) {
    const subjects = Object.keys(r.perSubject);
    if (subjects.length <= 1) return '';
    return `
      <div class="section-label">Topic-wise performance<span class="rule"></span></div>
      <div class="topic-breakdown">
        ${subjects.map(key => {
          const s = r.perSubject[key];
          const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
          const cls = pct >= 75 ? '' : (pct >= 50 ? 'mid' : 'low');
          return `
            <div class="topic-row">
              <div class="topic-name">${escapeHtml(s.title)}</div>
              <div class="topic-bar-track"><div class="topic-bar-fill ${cls}" style="width:${pct}%"></div></div>
              <div class="topic-pct mono">${s.correct}/${s.total}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'incorrect', label: 'Incorrect' },
    { key: 'correct', label: 'Correct' },
    { key: 'flagged', label: 'Flagged' },
    { key: 'unanswered', label: 'Unanswered' },
  ];

  function filterPillsHtml() {
    return FILTERS.map(f => `<button class="pill ${state.reviewFilter === f.key ? 'active' : ''}" onclick="App.setReviewFilter('${f.key}')">${f.label}</button>`).join('');
  }

  function questionStatus(r, q) {
    const ans = r.answers[q.id];
    const flagged = !!r.flags[q.id];
    if (q.type === 'mcq') {
      if (!ans) return { tag: 'unanswered', label: 'Unanswered', flagged };
      if (!q.correctLetter) return { tag: 'ungraded', label: 'No answer key on file', flagged };
      return ans === q.correctLetter
        ? { tag: 'correct', label: 'Correct', flagged }
        : { tag: 'incorrect', label: 'Incorrect', flagged };
    }
    if (!ans || !ans.trim()) return { tag: 'unanswered', label: 'Unanswered', flagged };
    return { tag: 'ungraded', label: 'Written — manual review', flagged };
  }

  function reviewListHtml(r) {
    const filtered = r.questions.filter(q => {
      const status = questionStatus(r, q);
      if (state.reviewFilter === 'all') return true;
      if (state.reviewFilter === 'flagged') return status.flagged;
      return status.tag === state.reviewFilter;
    });
    if (filtered.length === 0) {
      return `<div class="empty-note">No questions match this filter.</div>`;
    }
    return filtered.map(q => reviewCardHtml(r, q)).join('');
  }

  function reviewCardHtml(r, q) {
    const status = questionStatus(r, q);
    const userAns = r.answers[q.id];
    const isOpen = !!state.openExplanations[q.id];
    const globalIndex = r.questions.indexOf(q) + 1;

    let body = '';
    if (q.type === 'mcq') {
      body = `<div class="options-list" style="margin-bottom:6px">
        ${q.options.map(o => {
          let cls = '';
          if (o.letter === q.correctLetter) cls = 'correct-answer';
          else if (o.letter === userAns && o.letter !== q.correctLetter) cls = 'wrong-answer';
          return `<div class="option-row ${cls}"><span class="option-letter">${o.letter}</span><span class="option-text">${escapeHtml(o.text)}</span></div>`;
        }).join('')}
      </div>`;
    } else {
      body = `<div class="review-your-answer-text">${userAns ? escapeHtml(userAns) : '<em style="color:var(--ink-faint)">No answer given</em>'}</div>`;
    }

    return `
      <div class="review-card" data-qid="${q.id}">
        <div class="review-card-head">
          <span class="review-card-index">Question ${globalIndex} · ${escapeHtml(q.subjectTitle)} · #${q.num}</span>
          <span class="result-tag ${status.tag}">${status.label}</span>
        </div>
        <p class="review-card-question">${escapeHtml(q.text)}</p>
        ${body}
        <button class="explain-toggle ${isOpen ? 'open' : ''}" onclick="App.toggleExplanation('${q.id}')">
          Explain this question ${iconChevronDown()}
        </button>
        ${isOpen ? `<div class="explain-panel" data-explain-body="${q.id}"><div class="explain-loading"><span class="spinner"></span> Generating explanation…</div></div>` : ''}
      </div>
    `;
  }

  function renderResultsBody() {
    const pillsEl = document.getElementById('review-filter-pills');
    const listEl = document.getElementById('review-list');
    if (pillsEl) pillsEl.innerHTML = filterPillsHtml();
    if (listEl) listEl.innerHTML = reviewListHtml(state.lastResult);
  }

  App.registerRenderers({ results: renderResults, resultsBody: renderResultsBody });
})();
