# ATPL Ground School — Exam Trainer

A self-contained exam application built from your uploaded `EXAM_TESTS.zip`
archive. All 5,689 questions across 12 ATPL theory subjects are extracted
**exactly as written** from the "Professione Volare" question banks (the
cleanest, fully-paired question + answer-key source set in your archive) —
nothing was rewritten, simplified, or invented. Where the source's own
answer key was missing a mark (one single question, out of 5,689), the app
shows that openly rather than guessing.

## Running it

This is a static multi-file web app (HTML + CSS + JS + JSON data) — it
needs to be served over HTTP, not opened directly as a `file://` URL,
because the browser blocks `fetch()` of local JSON files under `file://`.

**Quickest option — Python (already on most machines):**
```
cd atpl-exam-app
python3 -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

**Or with Node:**
```
npx serve atpl-exam-app
```

**Or:** drag the folder into any static-hosting service (Netlify, Vercel,
GitHub Pages, Cloudflare Pages) — no build step required, it's plain
HTML/CSS/JS.

## What's inside

- `index.html` — entry point
- `css/` — design system (tokens, landing, exam, results screens)
- `js/` — app logic:
  - `storage.js` — localStorage autosave wrapper
  - `data.js` — loads subject JSON, builds question sets, shuffling
  - `explain.js` — calls the Claude API to generate post-exam explanations
    for the exact question/answer already on file (never alters or
    invents content — see prompt constraints inside the file)
  - `app.js` — state machine: landing → exam → results
  - `ui-landing.js`, `ui-exam.js`, `ui-results.js` — screen rendering
- `data/manifest.json` — subject list + counts
- `data/<subject>.json` — one file per subject, each question shaped as:
  ```json
  {
    "id": "air-law-168",
    "num": 168,
    "subject": "air-law",
    "type": "mcq",
    "text": "…question text, verbatim…",
    "options": [{"letter": "A", "text": "…"}, ...],
    "correctLetter": "B"
  }
  ```

## Notes on the source data

- All 5,689 questions in this dataset are multiple-choice (the source
  archive's "Professional" question bank contains no open-ended/typed
  questions). The app's question-type system and typing-answer UI are
  fully implemented and will work automatically if typed-answer content
  is ever added to the data files (`"type": "text"` questions render a
  textarea instead of options and are queued for manual/self grading
  rather than auto-graded).
- Answer keys were extracted by reading the exact position of the "X"
  mark against the A/B/C/D column headers in the source answer-key PDFs,
  then cross-validated against the question files (every question number
  has a matching answer entry except one, Performance question 197, whose
  source PDF genuinely has a blank/unmarked row).
- Subject pass mark is set to 75%, the standard ATPL theory pass mark —
  adjust in `js/app.js` (`pct >= 75`) if you'd like a different threshold.

## The "Explain this question" feature

After submitting an exam, each review card has an **Explain this
question** button. This calls the Claude API with a prompt that pins the
exact question text, options, and correct answer as fixed source material
and instructs the model to only teach — never invent a new question,
change the wording, or assert a different correct answer. If you're
hosting this outside an environment with Claude API access configured,
this button will show a friendly error instead of an explanation; the
rest of the app (timer, navigator, scoring, topic breakdown) works fully
offline.
