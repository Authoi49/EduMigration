import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import { mockTestAttempts, mockTestQuestions, mockTests } from '../db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function safeJson<T>(str: string | null | undefined, fallback: T): T {
  try {
    return JSON.parse(str || JSON.stringify(fallback)) as T;
  } catch (_e) {
    return fallback;
  }
}

function percentageToBand(pct: number): number {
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

function evaluateWritingEssay(essay: string) {
  const cleaned = String(essay || '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const paragraphs = cleaned
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const avgSentenceLen =
    sentences.length > 0 ? Math.round((wordCount / sentences.length) * 10) / 10 : wordCount;

  const uniqueWords = new Set(
    words.map((w) => w.toLowerCase().replace(/[^a-z']/g, '')).filter((w) => w.length > 3)
  );
  const lexicalRatio = wordCount > 0 ? uniqueWords.size / wordCount : 0;

  const linkers = [
    'however', 'furthermore', 'moreover', 'consequently', 'therefore', 'nevertheless',
    'in addition', 'for instance', 'for example', 'on the other hand', 'overall',
    'in conclusion', 'although', 'whereas', 'despite', 'additionally', 'firstly', 'secondly',
  ];
  const lower = cleaned.toLowerCase();
  const usedLinkers = linkers.filter((l) => lower.includes(l));

  const taskResponse = Math.min(
    100,
    Math.round((wordCount / 260) * 85) + (paragraphs >= 3 ? 15 : paragraphs * 5)
  );
  const coherence = Math.min(
    100,
    35 + Math.min(35, usedLinkers.length * 8) + Math.min(30, paragraphs * 8)
  );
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
  const estimatedBand =
    wordCount < 100 ? Math.min(rawBand, 5.5) : wordCount < 180 ? Math.min(rawBand, 6.5) : rawBand;

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (wordCount >= 250) strengths.push(`Met IELTS Task 2 target length (${wordCount} words).`);
  else
    improvements.push(
      `Aim for at least 250 words (current: ${wordCount} words) to fully develop arguments.`
    );

  if (paragraphs >= 4)
    strengths.push(`Clear multi-paragraph essay organization (${paragraphs} paragraphs).`);
  else
    improvements.push(
      'Split your essay into 4 clear paragraphs: Introduction, Body 1, Body 2, and Conclusion.'
    );

  if (usedLinkers.length >= 4)
    strengths.push(`Strong cohesive signposting (${usedLinkers.slice(0, 5).join(', ')}).`);
  else
    improvements.push(
      'Include natural linkers such as "however", "furthermore", "for instance", and "consequently".'
    );

  if (lexicalRatio >= 0.42) strengths.push('Good vocabulary variety with minimal repetition.');
  else
    improvements.push(
      'Vary repeated nouns/verbs using precise academic synonyms and collocations.'
    );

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
        { skill: 'Grammar & Structure', score: grammar, max: 100, pct: grammar },
      ],
      strengths,
      improvements,
    },
  };
}

function buildObjectivePerformance(
  questions: (typeof mockTestQuestions.$inferSelect)[],
  answersMap: Record<string, unknown>
) {
  let correctCount = 0;
  const skillBuckets: Record<string, { skill: string; correct: number; total: number }> = {};

  const review = questions.map((q) => {
    const userAnswer = String(answersMap[q.id] ?? answersMap[String(q.id)] ?? '').trim();
    const isCorrect = userAnswer === q.correctAnswer;
    if (isCorrect) correctCount += 1;

    const tag = q.skillTag || 'General';
    if (!skillBuckets[tag]) skillBuckets[tag] = { skill: tag, correct: 0, total: 0 };
    skillBuckets[tag].total += 1;
    if (isCorrect) skillBuckets[tag].correct += 1;

    return {
      question_id: q.id,
      section_label: q.sectionLabel,
      prompt: q.prompt,
      skill_tag: tag,
      user_answer: userAnswer || 'Not answered',
      correct_answer: q.correctAnswer,
      is_correct: isCorrect,
      explanation: q.explanation,
    };
  });

  const total = questions.length || 1;
  const pct = Math.round((correctCount / total) * 100);
  const estimatedBand = percentageToBand(pct);

  const skillBreakdown = Object.values(skillBuckets).map((b) => ({
    skill: b.skill,
    score: b.correct,
    max: b.total,
    pct: Math.round((b.correct / b.total) * 100),
  }));

  const strengths = skillBreakdown
    .filter((s) => s.pct >= 75)
    .map((s) => `Strong accuracy in ${s.skill} (${s.score}/${s.max}).`);
  const improvements = skillBreakdown
    .filter((s) => s.pct < 75)
    .map((s) => `Practice more ${s.skill} items (${s.score}/${s.max} correct).`);

  if (strengths.length === 0)
    strengths.push('Great start! Completing timed mocks builds familiarity fast.');
  if (improvements.length === 0)
    improvements.push('Maintain pacing and attempt a full 40-question CD mock lab session.');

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
      review,
    },
  };
}

// GET /api/mock-tests
router.get('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const tests = await db.select().from(mockTests).orderBy(asc(mockTests.sortOrder));
    const userAttempts: Record<string, { attempts: number; best_band: number | null }> = {};

    if (req.user) {
      const statsRows = await db
        .select({
          testType: mockTestAttempts.testType,
          attempts: sql<number>`count(*)::int`,
          bestBand: sql<number>`max(${mockTestAttempts.estimatedBand})`,
        })
        .from(mockTestAttempts)
        .where(eq(mockTestAttempts.userId, req.user.id))
        .groupBy(mockTestAttempts.testType);

      for (const r of statsRows) {
        userAttempts[r.testType] = {
          attempts: Number(r.attempts || 0),
          best_band: r.bestBand !== null ? Number(r.bestBand) : null,
        };
      }
    }

    res.json({
      mock_tests: tests.map((t) => ({
        id: t.id,
        slug: t.slug,
        test_type: t.testType,
        title: t.title,
        subtitle: t.subtitle,
        description: t.description,
        duration_minutes: t.durationMinutes,
        total_questions: t.totalQuestions,
        instructions: safeJson<string[]>(t.instructionsJson, []),
        user_stats: userAttempts[t.testType] || { attempts: 0, best_band: null },
      })),
    });
  } catch (err) {
    console.error('Mock test landing error:', err);
    res.status(500).json({ error: 'Unable to load mock test information.' });
  }
});

// GET /api/mock-tests/attempts
router.get('/attempts', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        attempt: mockTestAttempts,
        testTitle: mockTests.title,
        testSubtitle: mockTests.subtitle,
      })
      .from(mockTestAttempts)
      .innerJoin(mockTests, eq(mockTests.id, mockTestAttempts.mockTestId))
      .where(eq(mockTestAttempts.userId, req.user!.id))
      .orderBy(desc(mockTestAttempts.id));

    res.json({
      attempts: rows.map(({ attempt: r, testTitle, testSubtitle }) => ({
        id: r.id,
        test_type: r.testType,
        test_title: testTitle,
        test_subtitle: testSubtitle,
        raw_score: r.rawScore,
        max_score: r.maxScore,
        percentage: r.percentage,
        estimated_band: r.estimatedBand,
        duration_seconds: r.durationSeconds,
        performance: safeJson<Record<string, unknown>>(r.performanceJson, {}),
        submitted_at:
          r.submittedAt instanceof Date ? r.submittedAt.toISOString() : String(r.submittedAt),
      })),
    });
  } catch (err) {
    console.error('Attempts fetch error:', err);
    res.status(500).json({ error: 'Unable to load mock test history.' });
  }
});

// GET /api/mock-tests/attempts/:id
router.get('/attempts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [row] = await db
      .select({
        attempt: mockTestAttempts,
        testTitle: mockTests.title,
        testSubtitle: mockTests.subtitle,
      })
      .from(mockTestAttempts)
      .innerJoin(mockTests, eq(mockTests.id, mockTestAttempts.mockTestId))
      .where(
        and(
          eq(mockTestAttempts.id, Number(req.params.id)),
          eq(mockTestAttempts.userId, req.user!.id)
        )
      )
      .limit(1);

    if (!row) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }

    const r = row.attempt;
    res.json({
      attempt: {
        id: r.id,
        test_type: r.testType,
        test_title: row.testTitle,
        test_subtitle: row.testSubtitle,
        raw_score: r.rawScore,
        max_score: r.maxScore,
        percentage: r.percentage,
        estimated_band: r.estimatedBand,
        writing_response: r.writingResponse || '',
        duration_seconds: r.durationSeconds,
        performance: safeJson<Record<string, unknown>>(r.performanceJson, {}),
        submitted_at:
          r.submittedAt instanceof Date ? r.submittedAt.toISOString() : String(r.submittedAt),
      },
    });
  } catch (err) {
    console.error('Attempt detail error:', err);
    res.status(500).json({ error: 'Unable to load attempt details.' });
  }
});

// GET /api/mock-tests/:type/start
router.get('/:type/start', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const testType = String(req.params.type || '').toLowerCase();
    const [test] = await db
      .select()
      .from(mockTests)
      .where(eq(mockTests.testType, testType))
      .limit(1);
    if (!test) {
      res.status(404).json({ error: 'Mock test type not found.' });
      return;
    }

    const qRows = await db
      .select({
        id: mockTestQuestions.id,
        sectionLabel: mockTestQuestions.sectionLabel,
        prompt: mockTestQuestions.prompt,
        optionsJson: mockTestQuestions.optionsJson,
        skillTag: mockTestQuestions.skillTag,
      })
      .from(mockTestQuestions)
      .where(eq(mockTestQuestions.mockTestId, test.id))
      .orderBy(asc(mockTestQuestions.sortOrder));

    res.json({
      test: {
        id: test.id,
        slug: test.slug,
        test_type: test.testType,
        title: test.title,
        subtitle: test.subtitle,
        description: test.description,
        duration_minutes: test.durationMinutes,
        total_questions: test.totalQuestions,
        instructions: safeJson<string[]>(test.instructionsJson, []),
        context_title: test.contextTitle,
        context_text: test.contextText,
        questions: qRows.map((q) => ({
          id: q.id,
          section_label: q.sectionLabel,
          prompt: q.prompt,
          options: safeJson<string[]>(q.optionsJson, []),
          skill_tag: q.skillTag,
        })),
      },
    });
  } catch (err) {
    console.error('Start mock test error:', err);
    res.status(500).json({ error: 'Unable to start mock test.' });
  }
});

// POST /api/mock-tests/:type/submit
router.post('/:type/submit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const testType = String(req.params.type || '').toLowerCase();
    const [test] = await db
      .select()
      .from(mockTests)
      .where(eq(mockTests.testType, testType))
      .limit(1);
    if (!test) {
      res.status(404).json({ error: 'Mock test type not found.' });
      return;
    }

    const durationSeconds = Math.max(0, Number(req.body?.duration_seconds || 0));
    let answersJson = '{}';
    let writingResponse = '';
    let scored: {
      raw_score: number;
      max_score: number;
      percentage: number;
      estimated_band: number;
      performance: Record<string, unknown>;
    };

    if (testType === 'writing') {
      writingResponse = String(req.body?.writing_response || '').trim();
      const wc = writingResponse.split(/\s+/).filter(Boolean).length;
      if (wc < 40) {
        res.status(400).json({
          error: `Please write at least 40 words before submitting (currently ${wc} words).`,
        });
        return;
      }
      scored = evaluateWritingEssay(writingResponse);
    } else {
      const answersMap =
        req.body?.answers && typeof req.body.answers === 'object'
          ? (req.body.answers as Record<string, unknown>)
          : {};
      answersJson = JSON.stringify(answersMap);
      const qRows = await db
        .select()
        .from(mockTestQuestions)
        .where(eq(mockTestQuestions.mockTestId, test.id))
        .orderBy(asc(mockTestQuestions.sortOrder));
      scored = buildObjectivePerformance(qRows, answersMap);
    }

    const [saved] = await db
      .insert(mockTestAttempts)
      .values({
        userId: req.user!.id,
        mockTestId: test.id,
        testType: test.testType,
        answersJson,
        writingResponse,
        rawScore: scored.raw_score,
        maxScore: scored.max_score,
        percentage: scored.percentage,
        estimatedBand: scored.estimated_band,
        performanceJson: JSON.stringify(scored.performance),
        durationSeconds,
      })
      .returning();

    res.status(201).json({
      message: 'Result scored & saved to your Student Dashboard!',
      result: {
        id: saved.id,
        test_type: saved.testType,
        test_title: test.title,
        test_subtitle: test.subtitle,
        raw_score: saved.rawScore,
        max_score: saved.maxScore,
        percentage: saved.percentage,
        estimated_band: saved.estimatedBand,
        duration_seconds: saved.durationSeconds,
        writing_response: saved.writingResponse,
        performance: scored.performance,
        submitted_at:
          saved.submittedAt instanceof Date
            ? saved.submittedAt.toISOString()
            : String(saved.submittedAt),
      },
    });
  } catch (err) {
    console.error('Submit mock test error:', err);
    res.status(500).json({ error: 'Unable to submit mock test answers.' });
  }
});

export default router;
