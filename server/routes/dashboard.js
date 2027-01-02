const express = require('express');
const { getDb, queryAll, queryOne } = require('../db');
const { requireAuth, sanitizeUser } = require('../middleware/auth');

const router = express.Router();

function safeJson(str, fallback) {
  try { return JSON.parse(str || JSON.stringify(fallback)); } catch (_e) { return fallback; }
}

// GET /api/dashboard — Aggregate Student Dashboard Data
// Maps directly to student-login.png: My Courses, Free Mock Tests, My Profile, Learning Progress
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const userId = req.user.id;

    // 1. Enrolled Courses with progress & next lesson
    const enrRows = await queryAll(
      db,
      `SELECT c.*, e.status AS enroll_status, e.enrolled_at,
              m.name AS mentor_name, m.role AS mentor_role
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN mentors m ON m.id = c.mentor_id
       WHERE e.user_id = ?
       ORDER BY e.id DESC`,
      [userId]
    );

    let totalLessonsAll = 0;
    let completedLessonsAll = 0;
    let totalAssignmentsAll = 0;
    let submittedAssignmentsAll = 0;

    const enrolledCourses = await Promise.all(enrRows.map(async (c) => {
      const lessonTotalRow = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_lessons WHERE course_id = ?', [c.id]);
      const lessonDoneRow = await queryOne(
        db,
        'SELECT COUNT(*) AS cnt FROM lesson_progress WHERE user_id = ? AND course_id = ? AND completed = 1',
        [userId, c.id]
      );
      const asgTotalRow = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_assignments WHERE course_id = ?', [c.id]);
      const asgDoneRow = await queryOne(
        db,
        'SELECT COUNT(*) AS cnt FROM assignment_submissions WHERE user_id = ? AND course_id = ?',
        [userId, c.id]
      );

      const totalLessons = Number(lessonTotalRow?.cnt || 0);
      const completedLessons = Number(lessonDoneRow?.cnt || 0);
      const totalAssignments = Number(asgTotalRow?.cnt || 0);
      const submittedAssignments = Number(asgDoneRow?.cnt || 0);

      totalLessonsAll += totalLessons;
      completedLessonsAll += completedLessons;
      totalAssignmentsAll += totalAssignments;
      submittedAssignmentsAll += submittedAssignments;

      const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      const nextLessonRow = await queryOne(
        db,
        `SELECT l.title
         FROM course_lessons l
         LEFT JOIN lesson_progress p ON p.lesson_id = l.id AND p.user_id = ?
         WHERE l.course_id = ? AND (p.completed IS NULL OR p.completed = 0)
         ORDER BY l.module_id ASC, l.sort_order ASC
         LIMIT 1`,
        [userId, c.id]
      );

      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        category: c.category,
        level: c.level,
        duration: c.duration,
        schedule: c.schedule,
        mentor_name: c.mentor_name || 'EduMigration Mentor',
        mentor_role: c.mentor_role || 'Instructor',
        status: c.enroll_status,
        enrolled_at: c.enrolled_at,
        completed_lessons: completedLessons,
        total_lessons: totalLessons,
        submitted_assignments: submittedAssignments,
        total_assignments: totalAssignments,
        progress_percent: progressPercent,
        next_lesson: nextLessonRow ? nextLessonRow.title : 'All lessons completed!'
      };
    }));

    // 2. Saved Mock Test Results
    const attemptRows = await queryAll(
      db,
      `SELECT a.*, m.title AS test_title, m.subtitle AS test_subtitle
       FROM mock_test_attempts a
       JOIN mock_tests m ON m.id = a.mock_test_id
       WHERE a.user_id = ?
       ORDER BY a.id DESC`,
      [userId]
    );

    const mockTestResults = attemptRows.map((r) => ({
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
    }));

    // 3. Learning Progress Analytics
    const bands = mockTestResults.map((a) => Number(a.estimated_band || 0)).filter((b) => b > 0);
    const avgBand = bands.length ? Math.round((bands.reduce((s, b) => s + b, 0) / bands.length) * 2) / 2 : null;
    const bestBand = bands.length ? Math.max(...bands) : null;
    const overallCoursePct = totalLessonsAll > 0 ? Math.round((completedLessonsAll / totalLessonsAll) * 100) : 0;

    const bySkill = ['listening', 'reading', 'writing'].map((type) => {
      const subset = mockTestResults.filter((r) => r.test_type === type);
      const best = subset.length ? Math.max(...subset.map((x) => Number(x.estimated_band))) : null;
      const latest = subset.length ? subset[0] : null;
      return {
        test_type: type,
        attempts: subset.length,
        best_band: best,
        latest_band: latest ? Number(latest.estimated_band) : null,
        latest_pct: latest ? Number(latest.percentage) : null
      };
    });

    // 4. Appointments
    const appointments = await queryAll(
      db,
      `SELECT id, ref_code, name, phone, preferred_uni, course_or_service, preferred_time, status, created_at
       FROM appointments WHERE user_id = ? ORDER BY id DESC`,
      [userId]
    );

    return res.json({
      profile: sanitizeUser(req.user),
      enrolled_courses: enrolledCourses,
      mock_test_results: mockTestResults,
      learning_progress: {
        enrolled_count: enrolledCourses.length,
        completed_lessons: completedLessonsAll,
        total_lessons: totalLessonsAll,
        course_progress_percent: overallCoursePct,
        submitted_assignments: submittedAssignmentsAll,
        total_assignments: totalAssignmentsAll,
        mock_attempts_count: mockTestResults.length,
        average_band: avgBand,
        best_band: bestBand,
        by_skill: bySkill
      },
      appointments
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    return res.status(500).json({ error: 'Unable to load student dashboard.' });
  }
});

module.exports = router;
