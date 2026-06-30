/* ============================================================
   Data loader — fetches subject JSON, builds question pools
   ============================================================ */

const DataStore = (() => {
  let manifest = null;
  const subjectCache = {}; // key -> full subject data {key,title,questions}

  async function loadManifest() {
    if (manifest) return manifest;
    const res = await fetch('data/manifest.json');
    if (!res.ok) throw new Error('Failed to load manifest');
    manifest = (await res.json()).subjects;
    return manifest;
  }

  async function loadSubject(key) {
    if (subjectCache[key]) return subjectCache[key];
    const res = await fetch(`data/${key}.json`);
    if (!res.ok) throw new Error(`Failed to load subject: ${key}`);
    const data = await res.json();
    subjectCache[key] = data;
    return data;
  }

  async function loadSubjects(keys) {
    const results = await Promise.all(keys.map(loadSubject));
    return results;
  }

  function shuffle(arr, seed) {
    // simple deterministic shuffle (Fisher-Yates with seeded PRNG) so
    // autosave can reproduce the same order on reload
    const a = arr.slice();
    let s = seed || 1;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * Build a question set for an exam session.
   * options: { subjectKeys: [...], countPerSubject: number|'all', shuffleQuestions: bool, shuffleSeed }
   */
  async function buildQuestionSet(options) {
    const subjects = await loadSubjects(options.subjectKeys);
    let pool = [];
    subjects.forEach(s => {
      let qs = s.questions.slice();
      if (options.shuffleQuestions) {
        qs = shuffle(qs, options.shuffleSeed);
      }
      if (options.countPerSubject && options.countPerSubject !== 'all') {
        qs = qs.slice(0, options.countPerSubject);
      }
      qs.forEach(q => pool.push(Object.assign({}, q, { subjectTitle: s.title })));
    });
    if (options.shuffleAcrossSubjects) {
      pool = shuffle(pool, (options.shuffleSeed || 1) + 7);
    }
    return pool;
  }

  return { loadManifest, loadSubject, loadSubjects, buildQuestionSet, shuffle };
})();
