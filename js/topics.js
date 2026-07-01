/* ============================================================
   Topics — classifies each question in a subject against that
   subject's REAL textbook chapter list (extracted from the
   user's uploaded CAE Oxford ATPL textbooks). Classification is
   never invented client-side: the model picks one chapter title
   from the fixed list we give it, or "Unclassified" if none fit.
   Results are cached via window.storage so this only runs once
   per subject per browser/device.
   ============================================================ */

const Topics = (() => {
  let topicMap = null; // subjectKey -> [topic strings] (only for subjects with real textbook data)
  const BATCH_SIZE = 20;

  async function loadTopicMap() {
    if (topicMap) return topicMap;
    try {
      const res = await fetch('data/topics.json');
      if (!res.ok) { topicMap = {}; return topicMap; }
      topicMap = await res.json();
    } catch (e) {
      topicMap = {};
    }
    return topicMap;
  }

  function hasTopics(subjectKey) {
    return !!(topicMap && topicMap[subjectKey] && topicMap[subjectKey].length);
  }

  function cacheKey(subjectKey) {
    return `topic-classification:${subjectKey}`;
  }

  async function getCachedClassification(subjectKey) {
    return Storage.get(cacheKey(subjectKey), null);
  }

  async function setCachedClassification(subjectKey, mapping) {
    Storage.set(cacheKey(subjectKey), mapping);
  }

  function buildBatchPrompt(subjectKey, topics, questions) {
    const topicList = topics.map((t, i) => `${i + 1}. ${t}`).join('\n');
    const qBlock = questions.map(q =>
      `### Q${q.num}\n${q.text}\n${q.options.map(o => `${o.letter}) ${o.text}`).join('\n')}`
    ).join('\n\n');

    return `You are classifying ATPL exam questions against the REAL chapter list of the official CAE Oxford textbook for this subject. Do not invent new topic names — choose exactly one option from the numbered list below for each question, or "Unclassified" if genuinely none fit.

CHAPTER LIST (the only valid topic names):
${topicList}

QUESTIONS TO CLASSIFY (verbatim — do not alter, this is just for context):
${qBlock}

Respond with ONLY a JSON object (no markdown fences, no commentary) mapping each question number to its chapter NUMBER from the list above (or 0 for Unclassified). Example format:
{"168": 6, "161": 14, "174": 0}`;
  }

  async function classifyBatch(subjectKey, topics, questions) {
    const prompt = buildBatchPrompt(subjectKey, topics, questions);
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!response.ok) throw new Error('Classification request failed (' + response.status + ')');
    const data = await response.json();
    const text = (data.content || [])
      .map(b => b.type === 'text' ? b.text : '')
      .join('')
      .replace(/```json|```/g, '')
      .trim();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      throw new Error('Could not parse classification response');
    }
    const mapping = {};
    questions.forEach(q => {
      const idx = parsed[String(q.num)];
      mapping[q.id] = (typeof idx === 'number' && idx >= 1 && idx <= topics.length)
        ? topics[idx - 1]
        : 'Unclassified';
    });
    return mapping;
  }

  /**
   * Classify all questions in a subject, using cache when available.
   * onProgress(done, total) is called as batches complete.
   * Returns { questionId -> topicName }.
   */
  async function classifySubject(subjectKey, questions, onProgress) {
    await loadTopicMap();
    if (!hasTopics(subjectKey)) return null; // no textbook data for this subject

    const cached = await getCachedClassification(subjectKey);
    if (cached && cached.version === 1 && cached.count === questions.length) {
      // reject cache if more than 80% of questions are unclassified
      // (indicates a prior run where API calls all failed)
      const vals = Object.values(cached.mapping);
      const unclassifiedRatio = vals.filter(v => v === 'Unclassified').length / vals.length;
      if (unclassifiedRatio < 0.8) {
        return cached.mapping;
      }
      // else fall through and re-classify
    }

    const topics = topicMap[subjectKey];
    const mapping = {};
    const batches = [];
    for (let i = 0; i < questions.length; i += BATCH_SIZE) {
      batches.push(questions.slice(i, i + BATCH_SIZE));
    }

    let done = 0;
    for (const batch of batches) {
      try {
        const result = await classifyBatch(subjectKey, topics, batch);
        Object.assign(mapping, result);
      } catch (e) {
        // on failure, mark this batch's questions unclassified rather than
        // blocking the whole subject
        batch.forEach(q => { mapping[q.id] = 'Unclassified'; });
      }
      done += batch.length;
      if (onProgress) onProgress(done, questions.length);
    }

    const vals = Object.values(mapping);
    const unclassifiedRatio = vals.filter(v => v === 'Unclassified').length / vals.length;
    if (unclassifiedRatio < 0.8) {
      await setCachedClassification(subjectKey, { version: 1, count: questions.length, mapping });
    }
    return mapping;
  }

  function topicsFor(subjectKey) {
    return (topicMap && topicMap[subjectKey]) || [];
  }

  return { loadTopicMap, hasTopics, classifySubject, topicsFor };
})();
