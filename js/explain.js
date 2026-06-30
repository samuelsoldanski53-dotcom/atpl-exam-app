/* ============================================================
   Explain — calls Claude to generate an educational explanation
   for an EXISTING question. The model is strictly instructed to
   never invent, alter, or rephrase the question/options — only to
   teach why the correct answer is correct (and why the others are
   wrong), using the exact text supplied.
   ============================================================ */

const Explain = (() => {
  const cache = {}; // questionId -> explanation html/object

  function cacheKey(q) {
    return q.id;
  }

  function buildPrompt(q, userAnswer) {
    const optionsBlock = q.type === 'mcq'
      ? q.options.map(o => `${o.letter}) ${o.text}`).join('\n')
      : '(open-response question — no multiple choice options)';

    const correctBlock = q.type === 'mcq'
      ? (q.correctLetter
          ? `${q.correctLetter}) ${q.options.find(o => o.letter === q.correctLetter)?.text || ''}`
          : 'NOT PROVIDED IN SOURCE MATERIAL')
      : '(no official model answer provided in source — typed answers are for self/manual review)';

    const userBlock = userAnswer
      ? (q.type === 'mcq' ? `${userAnswer}) ${q.options.find(o => o.letter === userAnswer)?.text || ''}` : userAnswer)
      : '(no answer given — left blank)';

    return `You are an aviation ground-school instructor (ATPL theory) helping a student understand an exam question AFTER they have already answered it. This question and its answer choices come VERBATIM from a fixed exam bank — you must treat the text below as fixed source material.

STRICT RULES — do not break these:
- Do NOT alter, rephrase, correct, retype, or "clean up" the question or any answer option. Quote them back only exactly as given if you need to refer to them, otherwise refer to them by letter (A/B/C/D).
- Do NOT invent a new question or new answer choices.
- Do NOT introduce a correct answer different from the one given below. If the source provides a correct answer, that is the ground truth — explain why it's right. If the source explicitly says no correct answer was provided, say so plainly and explain the concept generally without asserting a specific letter is correct.
- Your job is ONLY to teach: explain why the correct answer is right, why the other options are wrong, what the key underlying concept is, and (if numeric/calculation) show full step-by-step working.

SUBJECT: ${q.subjectTitle || q.subject}

QUESTION (verbatim from source):
${q.text}

ANSWER CHOICES (verbatim from source):
${optionsBlock}

CORRECT ANSWER (from source answer key):
${correctBlock}

STUDENT'S ANSWER:
${userBlock}

Write your explanation as clean HTML fragments (no <html>/<body> tags, no markdown fences) using ONLY these tags where appropriate: <h4>, <p>, <ul>, <li>, <strong>, <em>. Structure it with these sections, using <h4> headers exactly as titled:
<h4>Why this is correct</h4> — explain why the correct option is right, grounded in the underlying aviation principle.
${q.type === 'mcq' ? '<h4>Why the other options are wrong</h4> — briefly explain why EACH remaining incorrect option is wrong (one short paragraph or bullet per option, refer to them by letter).' : ''}
${userAnswer && q.type === 'mcq' && userAnswer !== q.correctLetter ? '<h4>Why your answer was incorrect</h4> — gently explain the specific misconception in the option the student chose.' : ''}
<h4>Key concept</h4> — the underlying principle/regulation/formula needed to answer this correctly, in plain educational language.
${/\d/.test(q.text) && /(calculat|knot|nm|nautical|kg|altitude|speed|time|distance|fuel|weight|hpa|°|degree)/i.test(q.text) ? '<h4>Step-by-step working</h4> — if this involves a calculation, show the complete numeric working step by step. If it is not actually a calculation question, omit this section.' : ''}

Keep the whole explanation focused and efficient — aim for educational clarity, not exhaustive length. Do not include any preamble like "Here is the explanation" — start directly with the first <h4>.`;
  }

  async function getExplanation(q, userAnswer) {
    const key = cacheKey(q);
    if (cache[key]) return cache[key];

    const prompt = buildPrompt(q, userAnswer);

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      throw new Error('Explanation request failed (' + response.status + ')');
    }
    const data = await response.json();
    const text = (data.content || [])
      .map(block => block.type === 'text' ? block.text : '')
      .filter(Boolean)
      .join('\n')
      .replace(/```html|```/g, '')
      .trim();

    cache[key] = text;
    return text;
  }

  return { getExplanation };
})();
