import { and, asc, eq } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import {
  assignmentSubmissions,
  courseAssignments,
  courseLessons,
  courseModules,
  courses,
  enrollments,
  lessonProgress,
  mentors,
} from '../db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function safeJsonArray(str: string | null | undefined): unknown[] {
  try {
    return JSON.parse(str || '[]');
  } catch (_e) {
    return [];
  }
}

async function buildCourseSummary(
  courseRow: typeof courses.$inferSelect,
  userId: number | null
) {
  const [mentorRows, modRows, lessonRows, asgRows] = await Promise.all([
    courseRow.mentorId
      ? db
          .select({
            id: mentors.id,
            slug: mentors.slug,
            name: mentors.name,
            role: mentors.role,
            specialty: mentors.specialty,
            experience: mentors.experience,
            bio: mentors.bio,
            initials: mentors.initials,
            avatar_color: mentors.avatarColor,
          })
          .from(mentors)
          .where(eq(mentors.id, courseRow.mentorId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select({ id: courseModules.id })
      .from(courseModules)
      .where(eq(courseModules.courseId, courseRow.id)),
    db
      .select({ id: courseLessons.id })
      .from(courseLessons)
      .where(eq(courseLessons.courseId, courseRow.id)),
    db
      .select({ id: courseAssignments.id })
      .from(courseAssignments)
      .where(eq(courseAssignments.courseId, courseRow.id)),
  ]);

  let isEnrolled = false;
  let enrolledAt: string | null = null;
  let completedLessons = 0;
  let submittedAssignments = 0;

  const totalLessons = lessonRows.length;
  const totalAssignments = asgRows.length;

  if (userId) {
    const [enrRows, doneRows, subRows] = await Promise.all([
      db
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseRow.id)))
        .limit(1),
      db
        .select({ id: lessonProgress.id })
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.userId, userId),
            eq(lessonProgress.courseId, courseRow.id),
            eq(lessonProgress.completed, true)
          )
        ),
      db
        .select({ id: assignmentSubmissions.id })
        .from(assignmentSubmissions)
        .where(
          and(
            eq(assignmentSubmissions.userId, userId),
            eq(assignmentSubmissions.courseId, courseRow.id)
          )
        ),
    ]);

    if (enrRows[0]) {
      isEnrolled = true;
      enrolledAt =
        enrRows[0].enrolledAt instanceof Date
          ? enrRows[0].enrolledAt.toISOString()
          : String(enrRows[0].enrolledAt);
    }
    completedLessons = doneRows.length;
    submittedAssignments = subRows.length;
  }

  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    id: courseRow.id,
    slug: courseRow.slug,
    title: courseRow.title,
    category: courseRow.category,
    level: courseRow.level,
    duration: courseRow.duration,
    schedule: courseRow.schedule,
    price_label: courseRow.priceLabel,
    fee_bdt: courseRow.feeBdt,
    short_desc: courseRow.shortDesc,
    overview: courseRow.overview,
    benefits: safeJsonArray(courseRow.benefitsJson),
    mentor: mentorRows[0] ?? null,
    stats: {
      modules: modRows.length,
      lessons: totalLessons,
      assignments: totalAssignments,
    },
    enrollment: {
      is_enrolled: isEnrolled,
      enrolled_at: enrolledAt,
      completed_lessons: completedLessons,
      total_lessons: totalLessons,
      submitted_assignments: submittedAssignments,
      total_assignments: totalAssignments,
      progress_percent: progressPercent,
    },
  };
}

async function buildCourseModulesAndAssignments(
  courseId: number,
  userId: number | null
) {
  const [modulesRaw, lessonsRaw, assignmentsRaw, pRows, sRows] = await Promise.all([
    db
      .select()
      .from(courseModules)
      .where(eq(courseModules.courseId, courseId))
      .orderBy(asc(courseModules.sortOrder)),
    db
      .select()
      .from(courseLessons)
      .where(eq(courseLessons.courseId, courseId))
      .orderBy(asc(courseLessons.sortOrder)),
    db
      .select()
      .from(courseAssignments)
      .where(eq(courseAssignments.courseId, courseId))
      .orderBy(asc(courseAssignments.sortOrder)),
    userId
      ? db
          .select()
          .from(lessonProgress)
          .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.courseId, courseId)))
      : Promise.resolve([]),
    userId
      ? db
          .select()
          .from(assignmentSubmissions)
          .where(
            and(
              eq(assignmentSubmissions.userId, userId),
              eq(assignmentSubmissions.courseId, courseId)
            )
          )
      : Promise.resolve([]),
  ]);

  const progressMap = new Map<
    number,
    { completed: boolean; completed_at: string | null }
  >();
  for (const p of pRows) {
    progressMap.set(p.lessonId, {
      completed: Boolean(p.completed),
      completed_at:
        p.completedAt instanceof Date ? p.completedAt.toISOString() : String(p.completedAt || ''),
    });
  }

  const modules = modulesRaw.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    lessons: lessonsRaw
      .filter((l) => l.moduleId === m.id)
      .map((l) => ({
        id: l.id,
        title: l.title,
        lesson_type: l.lessonType,
        duration_min: l.durationMin,
        resource_url: l.resourceUrl,
        summary: l.summary,
        completed: Boolean(progressMap.get(l.id)?.completed),
        completed_at: progressMap.get(l.id)?.completed_at || null,
      })),
  }));

  const subMap = new Map<number, typeof assignmentSubmissions.$inferSelect>();
  for (const s of sRows) {
    subMap.set(s.assignmentId, s);
  }

  const assignments = assignmentsRaw.map((a) => {
    const sub = subMap.get(a.id);
    return {
      id: a.id,
      title: a.title,
      instructions: a.instructions,
      due_label: a.dueLabel,
      max_score: a.maxScore,
      submission: sub
        ? {
            id: sub.id,
            submission_text: sub.submissionText,
            resource_link: sub.resourceLink,
            status: sub.status,
            score: sub.score,
            feedback: sub.feedback,
            submitted_at:
              sub.submittedAt instanceof Date
                ? sub.submittedAt.toISOString()
                : String(sub.submittedAt),
          }
        : null,
    };
  });

  return { modules, assignments };
}

// GET /api/courses
router.get('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user ? req.user.id : null;
    const rows = await db.select().from(courses).orderBy(asc(courses.sortOrder));
    const list = await Promise.all(rows.map((row) => buildCourseSummary(row, userId)));
    res.json({ courses: list });
  } catch (err) {
    console.error('List courses error:', err);
    res.status(500).json({ error: 'Unable to load courses.' });
  }
});

// GET /api/courses/:slug
router.get('/:slug', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user ? req.user.id : null;
    const [courseRow] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, String(req.params.slug)))
      .limit(1);
    if (!courseRow) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [summary, details] = await Promise.all([
      buildCourseSummary(courseRow, userId),
      buildCourseModulesAndAssignments(courseRow.id, userId),
    ]);

    res.json({
      course: {
        ...summary,
        modules: details.modules,
        assignments: details.assignments,
      },
    });
  } catch (err) {
    console.error('Course detail error:', err);
    res.status(500).json({ error: 'Unable to load course details.' });
  }
});

// POST /api/courses/:slug/enroll
router.post('/:slug/enroll', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const [courseRow] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, String(req.params.slug)))
      .limit(1);
    if (!courseRow) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseRow.id)))
      .limit(1);

    if (!existing) {
      await db
        .insert(enrollments)
        .values({
          userId,
          courseId: courseRow.id,
          status: 'active',
        })
        .onConflictDoNothing();
    }

    res.status(existing ? 200 : 201).json({
      message: existing
        ? `You are already enrolled in ${courseRow.title}. Opening your course dashboard.`
        : `Successfully enrolled in ${courseRow.title}!`,
      already_enrolled: Boolean(existing),
      course_slug: courseRow.slug,
    });
  } catch (err) {
    console.error('Enroll error:', err);
    res.status(500).json({ error: 'Unable to enroll in course right now.' });
  }
});

// GET /api/courses/:slug/workspace
router.get('/:slug/workspace', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const [courseRow] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, String(req.params.slug)))
      .limit(1);
    if (!courseRow) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [enr] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseRow.id)))
      .limit(1);
    if (!enr) {
      res.status(403).json({
        error: 'Please enroll in this course first to access lessons and assignments.',
        code: 'ENROLLMENT_REQUIRED',
      });
      return;
    }

    const [summary, details] = await Promise.all([
      buildCourseSummary(courseRow, userId),
      buildCourseModulesAndAssignments(courseRow.id, userId),
    ]);

    res.json({
      workspace: {
        ...summary,
        modules: details.modules,
        assignments: details.assignments,
      },
    });
  } catch (err) {
    console.error('Workspace error:', err);
    res.status(500).json({ error: 'Unable to load course workspace.' });
  }
});

// POST /api/courses/:slug/lessons/:lessonId/toggle
router.post(
  '/:slug/lessons/:lessonId/toggle',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      const [courseRow] = await db
        .select()
        .from(courses)
        .where(eq(courses.slug, String(req.params.slug)))
        .limit(1);
      if (!courseRow) {
        res.status(404).json({ error: 'Course not found.' });
        return;
      }

      const [enr] = await db
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseRow.id)))
        .limit(1);
      if (!enr) {
        res.status(403).json({ error: 'Please enroll in this course first.' });
        return;
      }

      const lessonId = Number(req.params.lessonId);
      const [lesson] = await db
        .select()
        .from(courseLessons)
        .where(and(eq(courseLessons.id, lessonId), eq(courseLessons.courseId, courseRow.id)))
        .limit(1);
      if (!lesson) {
        res.status(404).json({ error: 'Lesson not found.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(lessonProgress)
        .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)))
        .limit(1);

      const nextCompleted =
        typeof req.body?.completed === 'boolean'
          ? req.body.completed
          : !(existing && existing.completed);

      await db
        .insert(lessonProgress)
        .values({
          userId,
          courseId: courseRow.id,
          lessonId,
          completed: nextCompleted,
          completedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [lessonProgress.userId, lessonProgress.lessonId],
          set: {
            completed: nextCompleted,
            completedAt: new Date(),
          },
        });

      const summary = await buildCourseSummary(courseRow, userId);
      await db
        .update(enrollments)
        .set({ status: summary.enrollment.progress_percent === 100 ? 'completed' : 'active' })
        .where(eq(enrollments.id, enr.id));

      res.json({
        lesson_id: lessonId,
        completed: nextCompleted,
        enrollment: summary.enrollment,
      });
    } catch (err) {
      console.error('Toggle lesson error:', err);
      res.status(500).json({ error: 'Unable to update lesson progress.' });
    }
  }
);

// POST /api/courses/:slug/assignments/:assignmentId/submit
router.post(
  '/:slug/assignments/:assignmentId/submit',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      const [courseRow] = await db
        .select()
        .from(courses)
        .where(eq(courses.slug, String(req.params.slug)))
        .limit(1);
      if (!courseRow) {
        res.status(404).json({ error: 'Course not found.' });
        return;
      }

      const [enr] = await db
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseRow.id)))
        .limit(1);
      if (!enr) {
        res.status(403).json({ error: 'Please enroll in this course first.' });
        return;
      }

      const assignmentId = Number(req.params.assignmentId);
      const [assignment] = await db
        .select()
        .from(courseAssignments)
        .where(
          and(
            eq(courseAssignments.id, assignmentId),
            eq(courseAssignments.courseId, courseRow.id)
          )
        )
        .limit(1);
      if (!assignment) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
      }

      const submissionText = String(req.body?.submission_text || '').trim();
      const resourceLink = String(req.body?.resource_link || '').trim();
      if (submissionText.length < 15) {
        res.status(400).json({
          error: 'Please enter at least 15 characters for your assignment submission.',
        });
        return;
      }

      const [existing] = await db
        .select({ id: assignmentSubmissions.id })
        .from(assignmentSubmissions)
        .where(
          and(
            eq(assignmentSubmissions.userId, userId),
            eq(assignmentSubmissions.assignmentId, assignmentId)
          )
        )
        .limit(1);

      const feedback =
        'Submitted successfully! Your mentor will review structure, grammar, and task response.';

      const [saved] = await db
        .insert(assignmentSubmissions)
        .values({
          userId,
          courseId: courseRow.id,
          assignmentId,
          submissionText,
          resourceLink,
          status: 'submitted',
          feedback,
          submittedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [assignmentSubmissions.userId, assignmentSubmissions.assignmentId],
          set: {
            submissionText,
            resourceLink,
            status: 'submitted',
            feedback,
            submittedAt: new Date(),
          },
        })
        .returning();

      res.status(existing ? 200 : 201).json({
        message: 'Assignment submitted and saved to your dashboard!',
        submission: {
          id: saved.id,
          user_id: saved.userId,
          course_id: saved.courseId,
          assignment_id: saved.assignmentId,
          submission_text: saved.submissionText,
          resource_link: saved.resourceLink,
          status: saved.status,
          score: saved.score,
          feedback: saved.feedback,
          submitted_at:
            saved.submittedAt instanceof Date
              ? saved.submittedAt.toISOString()
              : String(saved.submittedAt),
        },
      });
    } catch (err) {
      console.error('Assignment submit error:', err);
      res.status(500).json({ error: 'Unable to submit assignment.' });
    }
  }
);

export default router;
