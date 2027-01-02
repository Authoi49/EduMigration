const express = require('express');
const { getDb, nowUtcString, queryAll, queryOne, run, withTransaction } = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

function safeJsonArray(str) {
  try { return JSON.parse(str || '[]'); } catch (_e) { return []; }
}

async function buildCourseSummary(db, courseRow, userId) {
  const mentor = courseRow.mentor_id
    ? await queryOne(db, 'SELECT id, slug, name, role, specialty, experience, bio, initials, avatar_color FROM mentors WHERE id = ?', [courseRow.mentor_id])
    : null;
  const modCountRow = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_modules WHERE course_id = ?', [courseRow.id]);
  const lessonCountRow = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_lessons WHERE course_id = ?', [courseRow.id]);
  const asgCountRow = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_assignments WHERE course_id = ?', [courseRow.id]);

  let isEnrolled = false;
  let enrolledAt = null;
  let completedLessons = 0;
  let submittedAssignments = 0;

  const totalLessons = Number(lessonCountRow?.cnt || 0);
  const totalAssignments = Number(asgCountRow?.cnt || 0);

  if (userId) {
    const enr = await queryOne(db, 'SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?', [userId, courseRow.id]);
    if (enr) {
      isEnrolled = true;
      enrolledAt = enr.enrolled_at;
    }
    const doneRow = await queryOne(
      db,
      'SELECT COUNT(*) AS cnt FROM lesson_progress WHERE user_id = ? AND course_id = ? AND completed = 1',
      [userId, courseRow.id]
    );
    completedLessons = Number(doneRow?.cnt || 0);
    const subRow = await queryOne(
      db,
      'SELECT COUNT(*) AS cnt FROM assignment_submissions WHERE user_id = ? AND course_id = ?',
      [userId, courseRow.id]
    );
    submittedAssignments = Number(subRow?.cnt || 0);
  }

  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    id: courseRow.id,
    slug: courseRow.slug,
    title_bn: courseRow.title_bn || '',
    short_desc_bn: courseRow.short_desc_bn || '',
    total_classes: courseRow.total_classes || '',
    assessments_info: courseRow.assessments_info || '',
    workshops_info: courseRow.workshops_info || '',
    mock_tests_info: courseRow.mock_tests_info || '',
    extra_features: safeJsonArray(courseRow.extra_features_json),
    online_enrollment: Boolean(courseRow.online_enrollment),
    title: courseRow.title,
    category: courseRow.category,
    level: courseRow.level,
    duration: courseRow.duration,
    schedule: courseRow.schedule,
    price_label: courseRow.price_label,
    fee_bdt: courseRow.fee_bdt,
    image_url: courseRow.image_url || '',
    short_desc: courseRow.short_desc,
    overview: courseRow.overview,
    benefits: safeJsonArray(courseRow.benefits_json),
    mentor,
    stats: {
      modules: Number(modCountRow?.cnt || 0),
      lessons: totalLessons,
      assignments: totalAssignments
    },
    enrollment: {
      is_enrolled: isEnrolled,
      enrolled_at: enrolledAt,
      completed_lessons: completedLessons,
      total_lessons: totalLessons,
      submitted_assignments: submittedAssignments,
      total_assignments: totalAssignments,
      progress_percent: progressPercent
    }
  };
}

// GET /api/courses — Course Listing Page
router.get('/', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const userId = req.user ? req.user.id : null;
    const rows = await queryAll(db, 'SELECT * FROM courses WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC');
    const courses = await Promise.all(rows.map((row) => buildCourseSummary(db, row, userId)));
    return res.json({ courses });
  } catch (err) {
    console.error('List courses error:', err);
    return res.status(500).json({ error: 'Unable to load courses.' });
  }
});

// GET /api/courses/:slug — Course Details Page (Overview, Modules, Mentor, Benefits)
router.get('/:slug', optionalAuth, async (req, res) => {
  try {
    const db = await getDb();
    const userId = req.user ? req.user.id : null;
    const courseRow = await queryOne(db, 'SELECT * FROM courses WHERE slug = ?', [req.params.slug]);
    if (!courseRow) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const summary = await buildCourseSummary(db, courseRow, userId);
    const isEnrolled = summary.enrollment.is_enrolled;
    if (!courseRow.is_visible && !isEnrolled) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    const showContent = summary.online_enrollment || isEnrolled;
    if (!showContent) summary.stats = { modules: 0, lessons: 0, assignments: 0 };
    const modulesRaw = await queryAll(
      db,
      'SELECT * FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [courseRow.id]
    );

    const progressMap = {};
    if (userId) {
      const pRows = await queryAll(
        db,
        'SELECT lesson_id, completed, completed_at FROM lesson_progress WHERE user_id = ? AND course_id = ?',
        [userId, courseRow.id]
      );
      pRows.forEach((p) => { progressMap[p.lesson_id] = { completed: Boolean(p.completed), completed_at: p.completed_at }; });
    }

    const modules = await Promise.all(modulesRaw.map(async (m) => {
      const lessons = (await queryAll(
        db,
        'SELECT * FROM course_lessons WHERE module_id = ? ORDER BY sort_order ASC',
        [m.id]
      )).map((l) => ({
        id: l.id,
        title: l.title,
        lesson_type: l.lesson_type,
        duration_min: l.duration_min,
        resource_url: l.resource_url,
        summary: l.summary,
        completed: Boolean(progressMap[l.id]?.completed),
        completed_at: progressMap[l.id]?.completed_at || null
      }));
      return {
        id: m.id,
        title: m.title,
        description: m.description,
        lessons
      };
    }));

    const submissionMap = {};
    if (userId) {
      const sRows = await queryAll(
        db,
        'SELECT * FROM assignment_submissions WHERE user_id = ? AND course_id = ?',
        [userId, courseRow.id]
      );
      sRows.forEach((s) => { submissionMap[s.assignment_id] = s; });
    }

    const assignments = (await queryAll(
      db,
      'SELECT * FROM course_assignments WHERE course_id = ? ORDER BY sort_order ASC',
      [courseRow.id]
    )).map((a) => ({
      id: a.id,
      title: a.title,
      instructions: a.instructions,
      due_label: a.due_label,
      max_score: a.max_score,
      submission: submissionMap[a.id]
        ? {
            id: submissionMap[a.id].id,
            submission_text: submissionMap[a.id].submission_text,
            resource_link: submissionMap[a.id].resource_link,
            status: submissionMap[a.id].status,
            score: submissionMap[a.id].score,
            feedback: submissionMap[a.id].feedback,
            submitted_at: submissionMap[a.id].submitted_at
          }
        : null
    }));

    return res.json({
      course: {
        ...summary,
        modules: showContent ? modules : [],
        assignments: showContent ? assignments : []
      }
    });
  } catch (err) {
    console.error('Course detail error:', err);
    return res.status(500).json({ error: 'Unable to load course details.' });
  }
});

// POST /api/courses/:slug/enroll — Enroll / Access Course (Auth Required)
router.post('/:slug/enroll', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const courseRow = await queryOne(db, 'SELECT * FROM courses WHERE slug = ?', [req.params.slug]);
    if (!courseRow) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const existing = await queryOne(
      db,
      'SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );

    if (!existing && (!courseRow.online_enrollment || !courseRow.is_visible)) {
      return res.status(403).json({ error: 'Online enrollment is not open for this course. Please book an appointment.' });
    }

    if (!existing) {
      await run(
        db,
        `INSERT INTO enrollments (user_id, course_id, status) VALUES (?, ?, 'active')`,
        [req.user.id, courseRow.id]
      );
    }

    return res.status(existing ? 200 : 201).json({
      message: existing
        ? `You are already enrolled in ${courseRow.title}. Opening your course dashboard.`
        : `Successfully enrolled in ${courseRow.title}!`,
      already_enrolled: Boolean(existing),
      course_slug: courseRow.slug
    });
  } catch (err) {
    console.error('Enroll error:', err);
    return res.status(500).json({ error: 'Unable to enroll in course right now.' });
  }
});

// GET /api/courses/:slug/workspace — Enrolled Course Dashboard (Lessons, Progress, Assignments)
router.get('/:slug/workspace', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const courseRow = await queryOne(db, 'SELECT * FROM courses WHERE slug = ?', [req.params.slug]);
    if (!courseRow) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const enr = await queryOne(
      db,
      'SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );
    if (!enr) {
      return res.status(403).json({
        error: 'Please enroll in this course first to access lessons and assignments.',
        code: 'ENROLLMENT_REQUIRED'
      });
    }

    const summary = await buildCourseSummary(db, courseRow, req.user.id);
    const modulesRaw = await queryAll(
      db,
      'SELECT * FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC',
      [courseRow.id]
    );
    const pRows = await queryAll(
      db,
      'SELECT lesson_id, completed, completed_at FROM lesson_progress WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );
    const pMap = {};
    pRows.forEach((p) => { pMap[p.lesson_id] = p; });

    const modules = await Promise.all(modulesRaw.map(async (m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      lessons: (await queryAll(
        db,
        'SELECT * FROM course_lessons WHERE module_id = ? ORDER BY sort_order ASC',
        [m.id]
      )).map((l) => ({
        id: l.id,
        title: l.title,
        lesson_type: l.lesson_type,
        duration_min: l.duration_min,
        resource_url: l.resource_url,
        summary: l.summary,
        completed: Boolean(pMap[l.id]?.completed),
        completed_at: pMap[l.id]?.completed_at || null
      }))
    })));

    const sRows = await queryAll(
      db,
      'SELECT * FROM assignment_submissions WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );
    const sMap = {};
    sRows.forEach((s) => { sMap[s.assignment_id] = s; });

    const assignments = (await queryAll(
      db,
      'SELECT * FROM course_assignments WHERE course_id = ? ORDER BY sort_order ASC',
      [courseRow.id]
    )).map((a) => ({
      id: a.id,
      title: a.title,
      instructions: a.instructions,
      due_label: a.due_label,
      max_score: a.max_score,
      submission: sMap[a.id]
        ? {
            id: sMap[a.id].id,
            submission_text: sMap[a.id].submission_text,
            resource_link: sMap[a.id].resource_link,
            status: sMap[a.id].status,
            score: sMap[a.id].score,
            feedback: sMap[a.id].feedback,
            submitted_at: sMap[a.id].submitted_at
          }
        : null
    }));

    return res.json({
      workspace: {
        ...summary,
        modules,
        assignments
      }
    });
  } catch (err) {
    console.error('Workspace error:', err);
    return res.status(500).json({ error: 'Unable to load course workspace.' });
  }
});

// POST /api/courses/:slug/lessons/:lessonId/toggle
router.post('/:slug/lessons/:lessonId/toggle', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const courseRow = await queryOne(db, 'SELECT * FROM courses WHERE slug = ?', [req.params.slug]);
    if (!courseRow) return res.status(404).json({ error: 'Course not found.' });

    const enr = await queryOne(
      db,
      'SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );
    if (!enr) {
      return res.status(403).json({ error: 'Please enroll in this course first.' });
    }

    const lessonId = Number(req.params.lessonId);
    const lesson = await queryOne(
      db,
      'SELECT * FROM course_lessons WHERE id = ? AND course_id = ?',
      [lessonId, courseRow.id]
    );
    if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

    const { nextCompleted, summary } = await withTransaction(async (txDb) => {
      const existing = await queryOne(
        txDb,
        'SELECT * FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
        [req.user.id, lessonId]
      );

      const next = typeof req.body.completed === 'boolean'
        ? (req.body.completed ? 1 : 0)
        : (existing && Number(existing.completed) === 1 ? 0 : 1);

      if (existing) {
        await run(
          txDb,
          `UPDATE lesson_progress SET completed = ?, completed_at = ? WHERE id = ?`,
          [next, nowUtcString(), existing.id],
          false
        );
      } else {
        await run(
          txDb,
          `INSERT INTO lesson_progress (user_id, course_id, lesson_id, completed) VALUES (?, ?, ?, ?)`,
          [req.user.id, courseRow.id, lessonId, next],
          false
        );
      }

      const sum = await buildCourseSummary(txDb, courseRow, req.user.id);
      if (sum.enrollment.progress_percent === 100) {
        await run(txDb, `UPDATE enrollments SET status = 'completed' WHERE id = ?`, [enr.id], false);
      } else {
        await run(txDb, `UPDATE enrollments SET status = 'active' WHERE id = ?`, [enr.id], false);
      }

      return { nextCompleted: next, summary: sum };
    });

    return res.json({
      lesson_id: lessonId,
      completed: Boolean(nextCompleted),
      enrollment: summary.enrollment
    });
  } catch (err) {
    console.error('Toggle lesson error:', err);
    return res.status(500).json({ error: 'Unable to update lesson progress.' });
  }
});

// POST /api/courses/:slug/assignments/:assignmentId/submit
router.post('/:slug/assignments/:assignmentId/submit', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const courseRow = await queryOne(db, 'SELECT * FROM courses WHERE slug = ?', [req.params.slug]);
    if (!courseRow) return res.status(404).json({ error: 'Course not found.' });

    const enr = await queryOne(
      db,
      'SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?',
      [req.user.id, courseRow.id]
    );
    if (!enr) {
      return res.status(403).json({ error: 'Please enroll in this course first.' });
    }

    const assignmentId = Number(req.params.assignmentId);
    const assignment = await queryOne(
      db,
      'SELECT * FROM course_assignments WHERE id = ? AND course_id = ?',
      [assignmentId, courseRow.id]
    );
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

    const submissionText = String(req.body.submission_text || '').trim();
    const resourceLink = String(req.body.resource_link || '').trim();
    if (submissionText.length < 15) {
      return res.status(400).json({ error: 'Please enter at least 15 characters for your assignment submission.' });
    }

    const existing = await queryOne(
      db,
      'SELECT * FROM assignment_submissions WHERE user_id = ? AND assignment_id = ?',
      [req.user.id, assignmentId]
    );

    const feedback = 'Submitted successfully! Your mentor will review structure, grammar, and task response.';
    if (existing) {
      await run(
        db,
        `UPDATE assignment_submissions
         SET submission_text = ?, resource_link = ?, status = 'submitted', feedback = ?, submitted_at = ?
         WHERE id = ?`,
        [submissionText, resourceLink, feedback, nowUtcString(), existing.id]
      );
    } else {
      await run(
        db,
        `INSERT INTO assignment_submissions (user_id, course_id, assignment_id, submission_text, resource_link, status, feedback)
         VALUES (?, ?, ?, ?, ?, 'submitted', ?)`,
        [req.user.id, courseRow.id, assignmentId, submissionText, resourceLink, feedback]
      );
    }

    const saved = await queryOne(
      db,
      'SELECT * FROM assignment_submissions WHERE user_id = ? AND assignment_id = ?',
      [req.user.id, assignmentId]
    );

    return res.status(existing ? 200 : 201).json({
      message: 'Assignment submitted and saved to your dashboard!',
      submission: saved
    });
  } catch (err) {
    console.error('Assignment submit error:', err);
    return res.status(500).json({ error: 'Unable to submit assignment.' });
  }
});

module.exports = router;
