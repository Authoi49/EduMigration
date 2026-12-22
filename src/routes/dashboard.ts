import { and, asc, desc, eq } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import {
  appointments,
  assignmentSubmissions,
  courseAssignments,
  courseLessons,
  courses,
  enrollments,
  lessonProgress,
  mentors,
  mockTestAttempts,
  mockTests,
} from '../db/schema.ts';
import { sanitizeUser } from '../db/users.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function safeJson<T>(str: string | null | undefined, fallback: T): T {
  try {
    return JSON.parse(str || JSON.stringify(fallback)) as T;
  } catch (_e) {
    return fallback;
  }
}

// GET /api/dashboard
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const enrRows = await db
      .select({
        course: courses,
        enrollStatus: enrollments.status,
        enrolledAt: enrollments.enrolledAt,
        mentorName: mentors.name,
        mentorRole: mentors.role,
      })
      .from(enrollments)
      .innerJoin(courses, eq(courses.id, enrollments.courseId))
      .leftJoin(mentors, eq(mentors.id, courses.mentorId))
      .where(eq(enrollments.userId, userId))
      .orderBy(desc(enrollments.id));

    let totalLessonsAll = 0;
    let completedLessonsAll = 0;
    let totalAssignmentsAll = 0;
    let submittedAssignmentsAll = 0;

    const enrolledCourses = await Promise.all(
      enrRows.map(async ({ course: c, enrollStatus, enrolledAt, mentorName, mentorRole }) => {
        const [allLessons, doneLessons, allAsg, doneAsg] = await Promise.all([
          db
            .select({ id: courseLessons.id, title: courseLessons.title, moduleId: courseLessons.moduleId })
            .from(courseLessons)
            .where(eq(courseLessons.courseId, c.id))
            .orderBy(asc(courseLessons.moduleId), asc(courseLessons.sortOrder)),
          db
            .select({ lessonId: lessonProgress.lessonId })
            .from(lessonProgress)
            .where(
              and(
                eq(lessonProgress.userId, userId),
                eq(lessonProgress.courseId, c.id),
                eq(lessonProgress.completed, true)
              )
            ),
          db
            .select({ id: courseAssignments.id })
            .from(courseAssignments)
            .where(eq(courseAssignments.courseId, c.id)),
          db
            .select({ id: assignmentSubmissions.id })
            .from(assignmentSubmissions)
            .where(
              and(
                eq(assignmentSubmissions.userId, userId),
                eq(assignmentSubmissions.courseId, c.id)
              )
            ),
        ]);

        const totalLessons = allLessons.length;
        const completedSet = new Set(doneLessons.map((d) => d.lessonId));
        const completedLessons = completedSet.size;
        const totalAssignments = allAsg.length;
        const submittedAssignments = doneAsg.length;

        totalLessonsAll += totalLessons;
        completedLessonsAll += completedLessons;
        totalAssignmentsAll += totalAssignments;
        submittedAssignmentsAll += submittedAssignments;

        const progressPercent =
          totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
        const nextLesson = allLessons.find((l) => !completedSet.has(l.id));

        return {
          id: c.id,
          slug: c.slug,
          title: c.title,
          category: c.category,
          level: c.level,
          duration: c.duration,
          schedule: c.schedule,
          mentor_name: mentorName || 'EduMigration Mentor',
          mentor_role: mentorRole || 'Instructor',
          status: enrollStatus,
          enrolled_at:
            enrolledAt instanceof Date ? enrolledAt.toISOString() : String(enrolledAt),
          completed_lessons: completedLessons,
          total_lessons: totalLessons,
          submitted_assignments: submittedAssignments,
          total_assignments: totalAssignments,
          progress_percent: progressPercent,
          next_lesson: nextLesson ? nextLesson.title : 'All lessons completed!',
        };
      })
    );

    const attemptRows = await db
      .select({
        attempt: mockTestAttempts,
        testTitle: mockTests.title,
        testSubtitle: mockTests.subtitle,
      })
      .from(mockTestAttempts)
      .innerJoin(mockTests, eq(mockTests.id, mockTestAttempts.mockTestId))
      .where(eq(mockTestAttempts.userId, userId))
      .orderBy(desc(mockTestAttempts.id));

    const mockTestResults = attemptRows.map(({ attempt: r, testTitle, testSubtitle }) => ({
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
    }));

    const bands = mockTestResults
      .map((a) => Number(a.estimated_band || 0))
      .filter((b) => b > 0);
    const avgBand = bands.length
      ? Math.round((bands.reduce((s, b) => s + b, 0) / bands.length) * 2) / 2
      : null;
    const bestBand = bands.length ? Math.max(...bands) : null;
    const overallCoursePct =
      totalLessonsAll > 0 ? Math.round((completedLessonsAll / totalLessonsAll) * 100) : 0;

    const bySkill = ['listening', 'reading', 'writing'].map((type) => {
      const subset = mockTestResults.filter((r) => r.test_type === type);
      const best = subset.length
        ? Math.max(...subset.map((x) => Number(x.estimated_band)))
        : null;
      const latest = subset.length ? subset[0] : null;
      return {
        test_type: type,
        attempts: subset.length,
        best_band: best,
        latest_band: latest ? Number(latest.estimated_band) : null,
        latest_pct: latest ? Number(latest.percentage) : null,
      };
    });

    const apptRows = await db
      .select()
      .from(appointments)
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.id));

    res.json({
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
        by_skill: bySkill,
      },
      appointments: apptRows.map((a) => ({
        id: a.id,
        ref_code: a.refCode,
        name: a.name,
        phone: a.phone,
        preferred_uni: a.preferredUni,
        course_or_service: a.courseOrService,
        preferred_time: a.preferredTime,
        status: a.status,
        created_at:
          a.createdAt instanceof Date ? a.createdAt.toISOString() : String(a.createdAt),
      })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load student dashboard.' });
  }
});

export default router;
