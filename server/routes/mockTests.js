const express = require('express');
const { getDb, queryAll, queryOne, run } = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

function safeJson(str, fallback) {
  try { return JSON.parse(str || JSON.stringify(fallback)); } catch (_e) { return fallback; }
}

function percentageToBand(pct) {
  if (pct >= 93) return 8.5;
  if (pct >= 85) return 8.0;
  if (pct >= 75) return 7.5;
  if (pct >= 65) return 7.0;
  if (pct >= 55) return 6.5;
  if (pct >= 45) return 6.0;
  if (pct >= 35) return 5.5;
  if (pct >= 25) return 5.0;
  return 4.5;
}

function evaluateWritingEssay(essay) {
  const cleaned = String(essay || '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const paragraphs = cleaned.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).length;
  const sentences = cleaned.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const avgSentenceLen = sentences.length > 0 ? Math.round((wordCount / sentences.length) * 10) / 10 : wordCount;

  const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z']/g, '')).filter((w) => w.length > 3));
  const lexicalRatio = wordCount > 0 ? uniqueWords.size / wordCount : 0;

  const linkers = [
    'however', 'furthermore', 'moreover', 'consequently', 'therefore', 'nevertheless',
    'in addition', 'for instance', 'for example', 'on the other hand', 'overall',
    'in conclusion', 'although', 'whereas', 'despite', 'additionally', 'firstly', 'secondly'
  ];
  const lower = cleaned.toLowerCase();
  const usedLinkers = linkers.filter((l) => lower.includes(l));

  // Sub-scores out of 100
  const taskResponse = Math.min(100, Math.round((wordCount / 260) * 85) + (paragraphs >= 3 ? 15 : paragraphs * 5));
  const coherence = Math.min(100, 35 + Math.min(35, usedLinkers.length * 8) + Math.min(30, paragraphs * 8));
  const lexical = Math.min(100, Math.round(lexicalRatio * 145) + (wordCount >= 180 ? 15 : 5));
  const grammar = Math.min(
    100,
    45 +
      (avgSentenceLen >= 12 && avgSentenceLen <= 26 ? 30 : 15) +
      (sentences.length >= 6 ? 15 : sentences.length * 2) +
      (paragraphs >= 3 ? 10 : 0)
  );

  const avgPct = Math.round((taskResponse + coherence + lexical + grammar) / 4);
  const rawBand = percentageToBand(avgPct);
  const estimatedBand = wordCount < 100 ? Math.min(rawBand, 5.5) : wordCount < 180 ? Math.min(rawBand, 6.5) : rawBand;

  const strengths = [];
  const improvements = [];

  if (wordCount >= 250) strengths.push(`Met IELTS Task 2 target length (${wordCount} words).`);
  else improvements.push(`Aim for at least 250 words (current: ${wordCount} words) to fully develop arguments.`);

  if (paragraphs >= 4) strengths.push(`Clear multi-paragraph essay organization (${paragraphs} paragraphs).`);
  else improvements.push('Split your essay into 4 clear paragraphs: Introduction, Body 1, Body 2, and Conclusion.');

  if (usedLinkers.length >= 4) strengths.push(`Strong cohesive signposting (${usedLinkers.slice(0, 5).join(', ')}).`);
  else improvements.push('Include natural linkers such as "however", "furthermore", "for instance", and "consequently".');

  if (lexicalRatio >= 0.42) strengths.push('Good vocabulary variety with minimal repetition.');
  else improvements.push('Vary repeated nouns/verbs using precise academic synonyms and collocations.');

  return {
    raw_score: avgPct,
    max_score: 100,
    percentage: avgPct,
    estimated_band: estimatedBand,
    performance: {
      summary: `Automated Task 2 rubric analysis based on ${wordCount} words and ${paragraphs} paragraph(s).`,
      word_count: wordCount,
      paragraph_count: paragraphs,
      sentence_count: sentences.length,
      avg_sentence_length: avgSentenceLen,
      linkers_found: usedLinkers,
      skill_breakdown: [
        { skill: 'Task Response', score: taskResponse, max: 100, pct: taskResponse },
        { skill: 'Coherence & Cohesion', score: coherence, max: 100, pct: coherence },
        { skill: 'Lexical Resource', score: lexical, max: 100, pct: lexical },
        { skill: 'Grammar & Structure', score: grammar, max: 100, pct: grammar }
      ],
      strengths,
      improvements
    }
  };
}

function buildObjectivePerformance(questions, answersMap) {
  let correctCount = 0;
  const skillBuckets = {};
  const review = questions.map((q) => {
    const userAnswer = String(answersMap[q.id] ?? answersMap[String(q.id)] ?? '').trim();
    const isCorrect = userAnswer === q.correct_answer;
    if (isCorrect) correctCount += 1;

    const tag = q.skill_tag || 'General';
    if (!skillBuckets[tag]) skillBuckets[tag] = { skill: tag, correct: 0, total: 0 };
    skillBuckets[tag].total += 1;
    if (isCorrect) skillBuckets[tag].correct += 1;

    return {
      question_id: q.id,
      section_label: q.section_label,
      prompt: q.prompt,
      skill_tag: tag,
      user_answer: userAnswer || 'Not answered',
      correct_answer: q.correct_answer,
      is_correct: isCorrect,
      explanation: q.explanation
    };
  });

  const total = questions.length || 1;
  const pct = Math.round((correctCount / total) * 100);
  const estimatedBand = percentageToBand(pct);

  const skillBreakdown = Object.values(skillBuckets).map((b) => ({
    skill: b.skill,
    score: b.correct,
    max: b.total,
    pct: Math.round((b.correct / b.total) * 100)
  }));

  const strengths = skillBreakdown
    .filter((s) => s.pct >= 75)
    .map((s) => `Strong accuracy in ${s.skill} (${s.score}/${s.max}).`);
  const improvements = skillBreakdown
    .filter((s) => s.pct < 75)
    .map((s) => `Practice more ${s.skill} items (${s.score}/${s.max} correct).`);

  if (strengths.length === 0) strengths.push('Great start! Completing timed mocks builds familiarity fast.');
  if (improvements.length === 0) improvements.push('Maintain pacing and attempt a full 40-question CD mock lab session.');

  return {
    raw_score: correctCount,
    max_score: questions.length,
    percentage: pct,
    estimated_band: estimatedBand,
    performance: {
      summary: `You answered ${correctCount} out of ${questions.length} questions correctly (${pct}%).`,
      skill_breakdown: skillBreakdown,
      strengths,
      improvements,
      review
    }
  };
}

// GET /api/mock-tests — Mock Test Landing Info
router.get('/', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const tests = await queryAll(db, 'SELECT * FROM mock_tests WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC');
    const userAttempts = {};
    if (req.user) {
      const rows = await queryAll(
        db,
        `SELECT test_type, COUNT(*) AS attempts, MAX(estimated_band) AS best_band
         FROM mock_test_attempts WHERE user_id = ? GROUP BY test_type`,
        [req.user.id]
      );
      rows.forEach((r) => {
        userAttempts[r.test_type] = {
          attempts: Number(r.attempts || 0),
          best_band: Number(r.best_band || 0)
        };
      });
    }

    return res.json({
      mock_tests: tests.map((t) => ({
        id: t.id,
        slug: t.slug,
        test_type: t.test_type,
        title: t.title,
        subtitle: t.subtitle,
        description: t.description,
        duration_minutes: t.duration_minutes,
        total_questions: t.total_questions,
        instructions: safeJson(t.instructions_json, []),
        user_stats: userAttempts[t.test_type] || { attempts: 0, best_band: null }
      }))
    });
  } catch (err) {
    console.error('Mock test landing error:', err);
    return res.status(500).json({ error: 'Unable to load mock test information.' });
  }
});

// GET /api/mock-tests/attempts — Saved Attempts for Logged-in Student
router.get('/attempts', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const rows = await queryAll(
      db,
      `SELECT a.*, m.title AS test_title, m.subtitle AS test_subtitle
       FROM mock_test_attempts a
       JOIN mock_tests m ON m.id = a.mock_test_id
       WHERE a.user_id = ?
       ORDER BY a.id DESC`,
      [req.user.id]
    );

    return res.json({
      attempts: rows.map((r) => ({
        id: r.id,
        test_type: r.test_type,
        test_title: r.test_title,
        test_subtitle: r.test_subtitle,
        raw_score: r.raw_score,
        max_score: r.max_score,
        percentage: r.percentage,
        estimated_band: r.estimated_band,
        duration_seconds: r.duration_seconds,
        performance: safeJson(r.performance_json, {}),
        submitted_at: r.submitted_at
      }))
    });
  } catch (err) {
    console.error('Attempts fetch error:', err);
    return res.status(500).json({ error: 'Unable to load mock test history.' });
  }
});

// GET /api/mock-tests/attempts/:id — Detailed Analysis of Saved Attempt
router.get('/attempts/:id', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const row = await queryOne(
      db,
      `SELECT a.*, m.title AS test_title, m.subtitle AS test_subtitle
       FROM mock_test_attempts a
       JOIN mock_tests m ON m.id = a.mock_test_id
       WHERE a.id = ? AND a.user_id = ?`,
      [Number(req.params.id), req.user.id]
    );
    if (!row) return res.status(404).json({ error: 'Attempt not found.' });

    return res.json({
      attempt: {
        id: row.id,
        test_type: row.test_type,
        test_title: row.test_title,
        test_subtitle: row.test_subtitle,
        raw_score: row.raw_score,
        max_score: row.max_score,
        percentage: row.percentage,
        estimated_band: row.estimated_band,
        writing_response: row.writing_response || '',
        duration_seconds: row.duration_seconds,
        performance: safeJson(row.performance_json, {}),
        submitted_at: row.submitted_at
      }
    });
  } catch (err) {
    console.error('Attempt detail error:', err);
    return res.status(500).json({ error: 'Unable to load attempt details.' });
  }
});

// GET /api/mock-tests/:type/start — Requires Login! Returns questions without answers
router.get('/:type/start', requireAuth, async (req, res) => {
  try {
    const testType = String(req.params.type || '').toLowerCase();
    const db = await getDb();
    const test = await queryOne(db, 'SELECT * FROM mock_tests WHERE test_type = ?', [testType]);
    if (!test) return res.status(404).json({ error: 'Mock test type not found.' });

    const questions = (await queryAll(
      db,
      `SELECT id, section_label, prompt, options_json, skill_tag, sort_order
       FROM mock_test_questions WHERE mock_test_id = ? ORDER BY sort_order ASC`,
      [test.id]
    )).map((q) => ({
      id: q.id,
      section_label: q.section_label,
      prompt: q.prompt,
      options: safeJson(q.options_json, []),
      skill_tag: q.skill_tag
    }));

    return res.json({
      test: {
        id: test.id,
        slug: test.slug,
        test_type: test.test_type,
        title: test.title,
        subtitle: test.subtitle,
        description: test.description,
        duration_minutes: test.duration_minutes,
        total_questions: test.total_questions,
        instructions: safeJson(test.instructions_json, []),
        context_title: test.context_title,
        context_text: test.context_text,
        questions
      }
    });
  } catch (err) {
    console.error('Start mock test error:', err);
    return res.status(500).json({ error: 'Unable to start mock test.' });
  }
});

// POST /api/mock-tests/:type/submit — Scores & Saves Result to Student Dashboard
router.post('/:type/submit', requireAuth, async (req, res) => {
  try {
    const testType = String(req.params.type || '').toLowerCase();
    const db = await getDb();
    const test = await queryOne(db, 'SELECT * FROM mock_tests WHERE test_type = ?', [testType]);
    if (!test) return res.status(404).json({ error: 'Mock test type not found.' });

    const durationSeconds = Math.max(0, Number(req.body.duration_seconds || 0));
    let scored = null;
    let answersJson = '{}';
    let writingResponse = '';

    if (testType === 'writing') {
      writingResponse = String(req.body.writing_response || '').trim();
      const wc = writingResponse.split(/\s+/).filter(Boolean).length;
      if (wc < 40) {
        return res.status(400).json({
          error: `Please write at least 40 words before submitting (currently ${wc} words).`
        });
      }
      scored = evaluateWritingEssay(writingResponse);
    } else {
      const answersMap = req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
      answersJson = JSON.stringify(answersMap);
      const questions = await queryAll(
        db,
        'SELECT * FROM mock_test_questions WHERE mock_test_id = ? ORDER BY sort_order ASC',
        [test.id]
      );
      scored = buildObjectivePerformance(questions, answersMap);
    }

    const insertRes = await run(
      db,
      `INSERT INTO mock_test_attempts
        (user_id, mock_test_id, test_type, answers_json, writing_response, raw_score, max_score, percentage, estimated_band, performance_json, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        test.id,
        test.test_type,
        answersJson,
        writingResponse,
        scored.raw_score,
        scored.max_score,
        scored.percentage,
        scored.estimated_band,
        JSON.stringify(scored.performance),
        durationSeconds
      ]
    );

    const saved = await queryOne(db, 'SELECT * FROM mock_test_attempts WHERE id = ?', [insertRes.lastInsertRowid]);
    return res.status(201).json({
      message: 'Result scored & saved to your Student Dashboard!',
      result: {
        id: saved.id,
        test_type: saved.test_type,
        test_title: test.title,
        test_subtitle: test.subtitle,
        raw_score: saved.raw_score,
        max_score: saved.max_score,
        percentage: saved.percentage,
        estimated_band: saved.estimated_band,
        duration_seconds: saved.duration_seconds,
        writing_response: saved.writing_response,
        performance: scored.performance,
        submitted_at: saved.submitted_at
      }
    });
  } catch (err) {
    console.error('Submit mock test error:', err);
    return res.status(500).json({ error: 'Unable to submit mock test answers.' });
  }
});

module.exports = router;
