import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull().default(''),
  institution: text('institution').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('student'),
  targetCountry: text('target_country').notNull().default(''),
  targetDegree: text('target_degree').notNull().default(''),
  targetBand: text('target_band').notNull().default('7.0'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const passwordResets = pgTable('password_resets', {
  id: serial('id').primaryKey(),
  refCode: text('ref_code').notNull().unique(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  note: text('note').notNull().default(''),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const mentors = pgTable('mentors', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  specialty: text('specialty').notNull().default(''),
  experience: text('experience').notNull().default(''),
  bio: text('bio').notNull(),
  initials: text('initials').notNull(),
  avatarColor: text('avatar_color').notNull().default('#128BFF'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  level: text('level').notNull(),
  duration: text('duration').notNull(),
  schedule: text('schedule').notNull(),
  priceLabel: text('price_label').notNull(),
  feeBdt: integer('fee_bdt').notNull().default(0),
  shortDesc: text('short_desc').notNull(),
  overview: text('overview').notNull(),
  benefitsJson: text('benefits_json').notNull().default('[]'),
  mentorId: integer('mentor_id').references(() => mentors.id, { onDelete: 'set null' }),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const courseModules = pgTable('course_modules', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const courseLessons = pgTable('course_lessons', {
  id: serial('id').primaryKey(),
  moduleId: integer('module_id')
    .notNull()
    .references(() => courseModules.id, { onDelete: 'cascade' }),
  courseId: integer('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  lessonType: text('lesson_type').notNull().default('video'),
  durationMin: integer('duration_min').notNull().default(30),
  resourceUrl: text('resource_url').notNull().default(''),
  summary: text('summary').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const courseAssignments = pgTable('course_assignments', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  moduleId: integer('module_id').references(() => courseModules.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueLabel: text('due_label').notNull().default('Self-paced'),
  maxScore: integer('max_score').notNull().default(100),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: integer('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('active'),
    enrolledAt: timestamp('enrolled_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('enrollments_user_course_idx').on(table.userId, table.courseId)]
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: integer('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lessonId: integer('lesson_id')
      .notNull()
      .references(() => courseLessons.id, { onDelete: 'cascade' }),
    completed: boolean('completed').notNull().default(true),
    completedAt: timestamp('completed_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('lesson_progress_user_lesson_idx').on(table.userId, table.lessonId)]
);

export const assignmentSubmissions = pgTable(
  'assignment_submissions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: integer('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    assignmentId: integer('assignment_id')
      .notNull()
      .references(() => courseAssignments.id, { onDelete: 'cascade' }),
    submissionText: text('submission_text').notNull(),
    resourceLink: text('resource_link').notNull().default(''),
    status: text('status').notNull().default('submitted'),
    score: integer('score'),
    feedback: text('feedback').notNull().default('Received by mentor queue for review.'),
    submittedAt: timestamp('submitted_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('assignment_submissions_user_assignment_idx').on(table.userId, table.assignmentId),
  ]
);

export const countries = pgTable('countries', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  iso: text('iso').notNull(),
  flag: text('flag').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  label: text('label').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const ieltsStories = pgTable('ielts_stories', {
  id: serial('id').primaryKey(),
  initials: text('initials').notNull(),
  name: text('name').notNull().unique(),
  band: text('band').notNull(),
  track: text('track').notNull(),
  course: text('course').notNull(),
  badge: text('badge').notNull(),
  quote: text('quote').notNull(),
  imgUrl: text('img_url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const visaStories = pgTable('visa_stories', {
  id: serial('id').primaryKey(),
  initials: text('initials').notNull(),
  name: text('name').notNull().unique(),
  country: text('country').notNull(),
  uni: text('uni').notNull(),
  degree: text('degree').notNull(),
  year: text('year').notNull(),
  badge: text('badge').notNull(),
  quote: text('quote').notNull(),
  imgUrl: text('img_url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const studentReviews = pgTable('student_reviews', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  desc: text('desc').notNull(),
  url: text('url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const universities = pgTable('universities', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  country: text('country').notNull(),
  city: text('city').notNull(),
  degreesJson: text('degrees_json').notNull(),
  videoUrl: text('video_url').notNull().default(''),
  isFeatured: boolean('is_featured').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const mockTests = pgTable('mock_tests', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  testType: text('test_type').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  description: text('description').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  totalQuestions: integer('total_questions').notNull(),
  instructionsJson: text('instructions_json').notNull().default('[]'),
  contextTitle: text('context_title').notNull().default(''),
  contextText: text('context_text').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const mockTestQuestions = pgTable('mock_test_questions', {
  id: serial('id').primaryKey(),
  mockTestId: integer('mock_test_id')
    .notNull()
    .references(() => mockTests.id, { onDelete: 'cascade' }),
  sectionLabel: text('section_label').notNull(),
  prompt: text('prompt').notNull(),
  optionsJson: text('options_json').notNull(),
  correctAnswer: text('correct_answer').notNull(),
  explanation: text('explanation').notNull().default(''),
  skillTag: text('skill_tag').notNull().default('General'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const mockTestAttempts = pgTable('mock_test_attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  mockTestId: integer('mock_test_id')
    .notNull()
    .references(() => mockTests.id, { onDelete: 'cascade' }),
  testType: text('test_type').notNull(),
  answersJson: text('answers_json').notNull().default('{}'),
  writingResponse: text('writing_response').notNull().default(''),
  rawScore: real('raw_score').notNull().default(0),
  maxScore: real('max_score').notNull().default(0),
  percentage: real('percentage').notNull().default(0),
  estimatedBand: real('estimated_band').notNull().default(0),
  performanceJson: text('performance_json').notNull().default('{}'),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  submittedAt: timestamp('submitted_at').notNull().defaultNow(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  refCode: text('ref_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  preferredUni: text('preferred_uni').notNull().default('Not specified'),
  courseOrService: text('course_or_service').notNull().default('General Consultation'),
  preferredTime: text('preferred_time').notNull().default('Anytime (3:00 PM – 9:00 PM)'),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
