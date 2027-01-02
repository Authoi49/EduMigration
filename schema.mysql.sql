-- EduMigration MySQL / MariaDB Schema (utf8mb4)
-- Import via cPanel -> phpMyAdmin (SQL / Import) or:
--   mysql -u edumigra_appuser -p edumigra_app < schema.mysql.sql

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `institution` VARCHAR(191) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(32) NOT NULL DEFAULT 'student',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `token_version` INT NOT NULL DEFAULT 1,
  `must_change_password` TINYINT(1) NOT NULL DEFAULT 0,
  `target_country` VARCHAR(128) NOT NULL DEFAULT '',
  `target_degree` VARCHAR(128) NOT NULL DEFAULT '',
  `target_band` VARCHAR(16) NOT NULL DEFAULT '7.0',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `ref_code` VARCHAR(64) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `note` TEXT,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `password_resets_ref_code_unique` (`ref_code`),
  KEY `password_resets_email_idx` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentors` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `role` VARCHAR(191) NOT NULL,
  `specialty` VARCHAR(255) NOT NULL DEFAULT '',
  `experience` VARCHAR(255) NOT NULL DEFAULT '',
  `bio` TEXT NOT NULL,
  `initials` VARCHAR(16) NOT NULL,
  `avatar_color` VARCHAR(32) NOT NULL DEFAULT '#128BFF',
  `image_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `mentors_slug_unique` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `courses` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `title_bn` VARCHAR(191) NOT NULL DEFAULT '',
  `category` VARCHAR(128) NOT NULL,
  `level` VARCHAR(64) NOT NULL,
  `duration` VARCHAR(64) NOT NULL,
  `schedule` VARCHAR(128) NOT NULL,
  `price_label` VARCHAR(64) NOT NULL,
  `fee_bdt` INT NOT NULL DEFAULT 0,
  `total_classes` VARCHAR(64) NOT NULL DEFAULT '',
  `assessments_info` VARCHAR(128) NOT NULL DEFAULT '',
  `workshops_info` VARCHAR(128) NOT NULL DEFAULT '',
  `mock_tests_info` VARCHAR(128) NOT NULL DEFAULT '',
  `extra_features_json` LONGTEXT,
  `online_enrollment` TINYINT(1) NOT NULL DEFAULT 0,
  `short_desc` TEXT NOT NULL,
  `short_desc_bn` TEXT,
  `overview` TEXT NOT NULL,
  `benefits_json` LONGTEXT NOT NULL,
  `image_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `mentor_id` INT DEFAULT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `courses_slug_unique` (`slug`),
  KEY `courses_mentor_id_idx` (`mentor_id`),
  CONSTRAINT `fk_courses_mentor` FOREIGN KEY (`mentor_id`) REFERENCES `mentors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `course_modules` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `course_id` INT NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `course_modules_course_id_idx` (`course_id`),
  CONSTRAINT `fk_course_modules_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `course_lessons` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `module_id` INT NOT NULL,
  `course_id` INT NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `lesson_type` VARCHAR(32) NOT NULL DEFAULT 'video',
  `duration_min` INT NOT NULL DEFAULT 30,
  `resource_url` VARCHAR(512) NOT NULL DEFAULT '',
  `summary` TEXT,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `course_lessons_module_id_idx` (`module_id`),
  KEY `course_lessons_course_id_idx` (`course_id`),
  CONSTRAINT `fk_course_lessons_module` FOREIGN KEY (`module_id`) REFERENCES `course_modules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_course_lessons_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `course_assignments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `course_id` INT NOT NULL,
  `module_id` INT DEFAULT NULL,
  `title` VARCHAR(255) NOT NULL,
  `instructions` TEXT NOT NULL,
  `due_label` VARCHAR(128) NOT NULL DEFAULT 'Self-paced',
  `max_score` INT NOT NULL DEFAULT 100,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `course_assignments_course_id_idx` (`course_id`),
  KEY `course_assignments_module_id_idx` (`module_id`),
  CONSTRAINT `fk_course_assignments_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_course_assignments_module` FOREIGN KEY (`module_id`) REFERENCES `course_modules` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `enrollments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `course_id` INT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'active',
  `enrolled_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `enrollments_user_course_unique` (`user_id`, `course_id`),
  KEY `enrollments_course_id_idx` (`course_id`),
  CONSTRAINT `fk_enrollments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enrollments_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `lesson_progress` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `course_id` INT NOT NULL,
  `lesson_id` INT NOT NULL,
  `completed` TINYINT(1) NOT NULL DEFAULT 1,
  `completed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lesson_progress_user_lesson_unique` (`user_id`, `lesson_id`),
  KEY `lesson_progress_course_id_idx` (`course_id`),
  KEY `lesson_progress_lesson_id_idx` (`lesson_id`),
  CONSTRAINT `fk_lesson_progress_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_lesson_progress_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_lesson_progress_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `course_lessons` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `assignment_submissions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `course_id` INT NOT NULL,
  `assignment_id` INT NOT NULL,
  `submission_text` LONGTEXT NOT NULL,
  `resource_link` VARCHAR(512) NOT NULL DEFAULT '',
  `status` VARCHAR(32) NOT NULL DEFAULT 'submitted',
  `score` INT DEFAULT NULL,
  `feedback` TEXT,
  `submitted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `assignment_submissions_user_assignment_unique` (`user_id`, `assignment_id`),
  KEY `assignment_submissions_course_id_idx` (`course_id`),
  KEY `assignment_submissions_assignment_id_idx` (`assignment_id`),
  CONSTRAINT `fk_assignment_submissions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_assignment_submissions_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_assignment_submissions_assignment` FOREIGN KEY (`assignment_id`) REFERENCES `course_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `countries` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(32) NOT NULL,
  `name` VARCHAR(128) NOT NULL,
  `iso` VARCHAR(16) NOT NULL,
  `flag` VARCHAR(16) NOT NULL,
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `countries_code_unique` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `services` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `label` VARCHAR(191) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `services_label_unique` (`label`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ielts_stories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `initials` VARCHAR(16) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `band` VARCHAR(16) NOT NULL,
  `track` VARCHAR(128) NOT NULL,
  `course` VARCHAR(128) NOT NULL,
  `badge` VARCHAR(128) NOT NULL,
  `quote` TEXT NOT NULL,
  `img_url` VARCHAR(512) NOT NULL DEFAULT '',
  `video_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ielts_stories_name_unique` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `visa_stories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `initials` VARCHAR(16) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `country` VARCHAR(64) NOT NULL,
  `uni` VARCHAR(191) NOT NULL,
  `degree` VARCHAR(191) NOT NULL,
  `year` VARCHAR(16) NOT NULL,
  `badge` VARCHAR(128) NOT NULL,
  `quote` TEXT NOT NULL,
  `img_url` VARCHAR(512) NOT NULL DEFAULT '',
  `video_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `visa_stories_name_unique` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `student_reviews` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `desc` TEXT NOT NULL,
  `url` VARCHAR(512) NOT NULL,
  `image_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `student_reviews_name_unique` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `universities` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `country` VARCHAR(64) NOT NULL,
  `city` VARCHAR(128) NOT NULL,
  `degrees_json` TEXT NOT NULL,
  `video_url` VARCHAR(512) NOT NULL DEFAULT '',
  `image_url` VARCHAR(512) NOT NULL DEFAULT '',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `universities_name_unique` (`name`),
  KEY `universities_country_idx` (`country`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mock_tests` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(191) NOT NULL,
  `test_type` VARCHAR(64) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `subtitle` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `duration_minutes` INT NOT NULL,
  `total_questions` INT NOT NULL,
  `instructions_json` LONGTEXT NOT NULL,
  `context_title` VARCHAR(255) NOT NULL DEFAULT '',
  `context_text` LONGTEXT,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `mock_tests_slug_unique` (`slug`),
  UNIQUE KEY `mock_tests_test_type_unique` (`test_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mock_test_questions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `mock_test_id` INT NOT NULL,
  `section_label` VARCHAR(191) NOT NULL,
  `prompt` TEXT NOT NULL,
  `options_json` LONGTEXT NOT NULL,
  `correct_answer` VARCHAR(255) NOT NULL,
  `explanation` TEXT,
  `skill_tag` VARCHAR(64) NOT NULL DEFAULT 'General',
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `mock_test_questions_test_id_idx` (`mock_test_id`),
  CONSTRAINT `fk_mock_test_questions_test` FOREIGN KEY (`mock_test_id`) REFERENCES `mock_tests` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mock_test_attempts` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `mock_test_id` INT NOT NULL,
  `test_type` VARCHAR(64) NOT NULL,
  `answers_json` LONGTEXT NOT NULL,
  `writing_response` LONGTEXT,
  `raw_score` DOUBLE NOT NULL DEFAULT 0,
  `max_score` DOUBLE NOT NULL DEFAULT 0,
  `percentage` DOUBLE NOT NULL DEFAULT 0,
  `estimated_band` DOUBLE NOT NULL DEFAULT 0,
  `performance_json` LONGTEXT NOT NULL,
  `duration_seconds` INT NOT NULL DEFAULT 0,
  `submitted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `mock_test_attempts_user_id_idx` (`user_id`),
  KEY `mock_test_attempts_test_id_idx` (`mock_test_id`),
  KEY `mock_test_attempts_test_type_idx` (`test_type`),
  CONSTRAINT `fk_mock_test_attempts_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mock_test_attempts_test` FOREIGN KEY (`mock_test_id`) REFERENCES `mock_tests` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `appointments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `ref_code` VARCHAR(64) NOT NULL,
  `user_id` INT DEFAULT NULL,
  `name` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(64) NOT NULL,
  `preferred_uni` VARCHAR(191) NOT NULL DEFAULT 'Not specified',
  `course_or_service` VARCHAR(191) NOT NULL DEFAULT 'General Consultation',
  `preferred_time` VARCHAR(128) NOT NULL DEFAULT 'Anytime (3:00 PM – 9:00 PM)',
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `appointments_ref_code_unique` (`ref_code`),
  KEY `appointments_user_id_idx` (`user_id`),
  CONSTRAINT `fk_appointments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_media` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slot` VARCHAR(32) NOT NULL DEFAULT 'banner',
  `title` VARCHAR(191) NOT NULL DEFAULT '',
  `title_bn` VARCHAR(191) NOT NULL DEFAULT '',
  `subtitle` VARCHAR(255) NOT NULL DEFAULT '',
  `subtitle_bn` VARCHAR(255) NOT NULL DEFAULT '',
  `image_url` VARCHAR(512) NOT NULL,
  `link_url` VARCHAR(512) NOT NULL DEFAULT '',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `site_media_slot_idx` (`slot`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_settings` (
  `setting_key` VARCHAR(128) NOT NULL,
  `setting_value` LONGTEXT NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `actor_id` INT DEFAULT NULL,
  `actor_email` VARCHAR(191) NOT NULL,
  `actor_role` VARCHAR(32) NOT NULL,
  `action` VARCHAR(128) NOT NULL,
  `target` VARCHAR(255) NOT NULL DEFAULT '',
  `details` TEXT,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `admin_activity_logs_created_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
