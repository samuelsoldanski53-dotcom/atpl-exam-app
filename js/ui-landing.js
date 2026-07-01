/* ============================================================
   UI — Landing screen
   ============================================================ */

(function () {
  const { state, root } = App;

  function iconSun() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`;
  }
  function iconMoon() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>`;
  }
  function iconCheck() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`;
  }
  function iconFlag() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22V15"/></svg>`;
  }
  function iconChevronDown() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
  }
  function iconMenu() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
  }
  function iconClose() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l18 12"/></svg>`;
  }
  function iconCompass() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9.5"/><path d="M14.8 9.2L10 14l-1-3.2L13.6 8z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg>`;
  }

  function themeToggleHtml() {
    return `
      <div class="theme-toggle">
        <button aria-label="Light mode" class="${state.theme === 'light' ? 'active' : ''}" onclick="App.setTheme('light')">${iconSun()}</button>
        <button aria-label="Dark mode" class="${state.theme === 'dark' ? 'active' : ''}" onclick="App.setTheme('dark')">${iconMoon()}</button>
      </div>`;
  }

  function topbarHtml(showExit) {
    return `
      <div class="topbar">
        <div class="brand">
          <div class="brand-mark" style="color:var(--accent)">${iconCompass()}</div>
          <div class="brand-text">
            <div class="brand-title">ATPL Ground School</div>
            <div class="brand-sub">Exam Trainer</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          ${showExit ? `<button class="btn btn-ghost btn-sm" onclick="App.exitToLanding()">Exit exam</button>` : ''}
          ${themeToggleHtml()}
        </div>
      </div>`;
  }

  function renderLanding() {
    const totalSelected = state.selectedSubjects.reduce((sum, key) => {
      const s = state.manifest.find(m => m.key === key);
      return sum + (s ? s.count : 0);
    }, 0);
    const estimatedQuestions = state.selectedSubjects.reduce((sum, key) => {
      const s = state.manifest.find(m => m.key === key);
      if (!s) return sum;
      let available = s.count;
      const topicFilter = App.selectedTopicsFor(key);
      if (topicFilter && state.topicClassifications[key]) {
        const mapping = state.topicClassifications[key];
        available = Object.values(mapping).filter(t => topicFilter.includes(t)).length;
      }
      const n = state.countPerSubject === 'all' ? available : Math.min(state.countPerSubject, available);
      return sum + n;
    }, 0);

    root.innerHTML = `
      <div class="app-shell">
        ${topbarHtml(false)}
        <div class="landing">
          <div class="landing-hero">
            <div>
              <div class="hero-eyebrow">5,689 questions · 12 ATPL subjects</div>
              <h1 class="hero-title">Ground-school revision,<br/>flown the way you'll be tested.</h1>
              <p class="hero-desc">Every question and answer choice below is taken exactly as written from your exam bank — nothing rewritten, nothing invented. Pick your subjects, set the clock, and fly the exam. After you land, get a full breakdown with question-by-question teaching.</p>
            </div>
            <div class="hero-panel">
              <div class="hero-panel-row"><span class="hero-panel-label">Source content</span><span class="hero-panel-value">Verbatim</span></div>
              <div class="hero-panel-row"><span class="hero-panel-label">Subjects available</span><span class="hero-panel-value">${state.manifest.length}</span></div>
              <div class="hero-panel-row"><span class="hero-panel-label">Selected</span><span class="hero-panel-value">${state.selectedSubjects.length}</span></div>
              <div class="hero-panel-row"><span class="hero-panel-label">Questions in exam</span><span class="hero-panel-value">${estimatedQuestions || '—'}</span></div>
              <div class="hero-panel-row"><span class="hero-panel-label">Duration</span><span class="hero-panel-value">${state.durationMinutes} min</span></div>
            </div>
          </div>

          <div class="section-label">01 — Choose subjects<span class="rule"></span>
            <button class="btn btn-ghost btn-sm" onclick="App.selectAllSubjects()">Select all</button>
            <button class="btn btn-ghost btn-sm" onclick="App.clearSubjects()">Clear</button>
          </div>
          <div class="subject-grid">
            ${state.manifest.map(s => {
              const selected = state.selectedSubjects.includes(s.key);
              return `
              <button class="subject-card ${selected ? 'selected' : ''}" onclick="App.toggleSubject('${s.key}')">
                <div class="subject-card-top">
                  <span class="subject-card-num mono">${s.key.toUpperCase()}</span>
                  <span class="subject-card-check">${iconCheck()}</span>
                </div>
                <span class="subject-card-title">${s.title}</span>
                <span class="subject-card-count mono">${s.count} questions on file</span>
              </button>`;
            }).join('')}
          </div>

          ${topicSectionHtml()}

          <div class="section-label">02 — Configure the exam<span class="rule"></span></div>
          <div class="config-grid">
            <div class="config-card">
              <div class="config-card-label">Questions per subject</div>
              <div class="pill-group">
                ${[10, 20, 40, 'all'].map(n => `
                  <button class="pill ${state.countPerSubject === n ? 'active' : ''}" onclick="App.setCountPerSubject(${typeof n === 'string' ? `'${n}'` : n})">${n === 'all' ? 'All' : n}</button>
                `).join('')}
              </div>
            </div>
            <div class="config-card">
              <div class="config-card-label">Time limit</div>
              <div class="stepper">
                <button onclick="App.adjustDuration(-5)" aria-label="Decrease time">−</button>
                <span class="stepper-value mono">${state.durationMinutes}</span>
                <button onclick="App.adjustDuration(5)" aria-label="Increase time">+</button>
                <span class="stepper-unit">minutes</span>
              </div>
            </div>
            <div class="config-card">
              <div class="config-card-label">Question order</div>
              <div class="pill-group">
                <button class="pill ${state.shuffle ? 'active' : ''}" onclick="App.toggleShuffle()">${state.shuffle ? 'Shuffled' : 'Shuffle off'}</button>
                <button class="pill ${!state.shuffle ? 'active' : ''}" onclick="App.toggleShuffle()">${!state.shuffle ? 'Original order' : 'Use original order'}</button>
              </div>
            </div>
          </div>

          <div class="start-row">
            <button class="btn btn-primary" ${state.selectedSubjects.length === 0 ? 'disabled' : ''} onclick="App.startExam()">
              Start exam — ${estimatedQuestions || 0} questions
            </button>
            ${state.selectedSubjects.length === 0 ? '<span class="start-hint">Select at least one subject to begin</span>' : `<span class="start-hint">≈ ${(state.durationMinutes / Math.max(1,Math.round(estimatedQuestions/60))).toFixed(0) ? '' : ''}${Math.round(state.durationMinutes*60/Math.max(estimatedQuestions,1))}s per question on average</span>`}
          </div>
        </div>
      </div>
    `;
  }

  function topicSectionHtml() {
    const subjectsWithTextbooks = state.selectedSubjects.filter(key => Topics.hasTopics(key));
    if (subjectsWithTextbooks.length === 0) return '';

    return `
      <div class="section-label">Narrow by topic <span style="font-weight:400;opacity:.7">(optional — based on the CAE Oxford textbook chapters)</span><span class="rule"></span></div>
      <div class="topic-subjects">
        ${subjectsWithTextbooks.map(key => topicBlockHtml(key)).join('')}
      </div>
    `;
  }

  function topicBlockHtml(subjectKey) {
    const subj = state.manifest.find(m => m.key === subjectKey);
    const status = state.topicClassifyStatus[subjectKey] || 'idle';
    const title = subj ? subj.shortTitle : subjectKey;

    if (status === 'idle' || status === 'loading') {
      const prog = state.topicClassifyProgress[subjectKey] || { done: 0, total: 0 };
      const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
      return `
        <div class="topic-block">
          <div class="topic-block-title">${escapeHtml(title)}</div>
          <div class="topic-loading">
            <span class="spinner"></span>
            <span>Sorting questions into chapters… ${prog.total ? `${prog.done}/${prog.total}` : ''}</span>
          </div>
          <div class="topic-loading-track"><div class="topic-loading-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }

    if (status === 'error') {
      return `
        <div class="topic-block">
          <div class="topic-block-title">${escapeHtml(title)}</div>
          <div class="topic-error">Couldn't classify these questions right now — you can still take the full exam for this subject without topic filtering. <button class="btn btn-ghost btn-sm" onclick="App.toggleSubject('${subjectKey}');App.toggleSubject('${subjectKey}')">Retry</button></div>
        </div>
      `;
    }

    // done
    const topics = Topics.topicsFor(subjectKey);
    const mapping = state.topicClassifications[subjectKey] || {};
    const counts = {};
    Object.values(mapping).forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    const selected = App.selectedTopicsFor(subjectKey); // null = all

    return `
      <div class="topic-block">
        <div class="topic-block-head">
          <div class="topic-block-title">${escapeHtml(title)}</div>
          ${selected ? `<button class="btn btn-ghost btn-sm" onclick="App.clearTopicSelection('${subjectKey}')">Use all topics</button>` : ''}
        </div>
        <div class="topic-pill-group">
          ${topics.filter(t => counts[t]).map(t => {
            const isActive = selected ? selected.includes(t) : false;
            return `<button class="pill topic-pill ${isActive ? 'active' : ''}" onclick="App.toggleTopic('${subjectKey}', ${JSON.stringify(t)})">${escapeHtml(t)} <span class="topic-pill-count">${counts[t]}</span></button>`;
          }).join('')}
          ${counts['Unclassified'] ? `<button class="pill topic-pill ${selected && selected.includes('Unclassified') ? 'active' : ''}" onclick="App.toggleTopic('${subjectKey}', 'Unclassified')">Unclassified <span class="topic-pill-count">${counts['Unclassified']}</span></button>` : ''}
        </div>
        ${!selected ? `<div class="topic-hint">All topics included by default — tap any chapter above to narrow the exam down to just that topic.</div>` : ''}
      </div>
    `;
  }

  function escapeHtml(str) { return App.escapeHtml(str); }

  App.registerRenderers({ landing: renderLanding });

  // expose icon helpers for other ui modules via a shared namespace
  window.UIIcons = { iconSun, iconMoon, iconCheck, iconFlag, iconChevronDown, iconMenu, iconClose, iconCompass };
  window.uiTopbarHtml = topbarHtml;
})();
