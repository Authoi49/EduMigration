import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { count, eq, notInArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  countries,
  courseAssignments,
  courseLessons,
  courseModules,
  courses,
  ieltsStories,
  mentors,
  mockTestQuestions,
  mockTests,
  services,
  studentReviews,
  universities,
  users,
  visaStories,
} from './schema.ts';

const COUNTRIES = [
  { code: 'USA', name: 'USA', iso: 'us', flag: '🇺🇸' },
  { code: 'UK', name: 'UK', iso: 'gb', flag: '🇬🇧' },
  { code: 'Canada', name: 'Canada', iso: 'ca', flag: '🇨🇦' },
  { code: 'Australia', name: 'Australia', iso: 'au', flag: '🇦🇺' },
  { code: 'Austria', name: 'Austria', iso: 'at', flag: '🇦🇹' },
  { code: 'New Zealand', name: 'New Zealand', iso: 'nz', flag: '🇳🇿' },
  { code: 'Malta', name: 'Malta', iso: 'mt', flag: '🇲🇹' },
  { code: 'Cyprus', name: 'Cyprus', iso: 'cy', flag: '🇨🇾' },
  { code: 'Europe', name: 'Europe', iso: 'eu', flag: '🇪🇺' },
  { code: 'Malaysia', name: 'Malaysia', iso: 'my', flag: '🇲🇾' },
  { code: 'South Korea', name: 'South Korea', iso: 'kr', flag: '🇰🇷' },
];

const SERVICES = [
  'Scholarship Available', 'Visa Assistance', 'Personalized Counseling',
  'IELTS', 'PTE', 'Spoken & Grammar', 'Advanced Writing',
  'CD Mock Test', 'Lab Facilities', 'Zero Hidden Fees',
  'Offer Letter Fast-Track', 'SOP Support',
];

const MENTORS = [
  {
    slug: 'ielts-lead',
    name: 'Senior IELTS Instructor',
    role: 'IELTS & Spoken English Lead',
    specialty: 'Academic Writing, Speaking & CD Mock Evaluation',
    experience: '8+ years IELTS coaching · 1,400+ Band 7.0+ students',
    bio: 'Specializes in Academic Writing, Speaking fluency, and CD Mock Test evaluation.',
    initials: 'SI',
    avatarColor: '#0D9488',
  },
  {
    slug: 'admissions-head',
    name: 'Head of Global Admissions',
    role: 'International Admission Advisor',
    specialty: 'University Shortlisting, SOP & Scholarships',
    experience: '10+ years global education · 1,200+ partner institutions',
    bio: 'Guides students through university shortlisting, SOP support, and scholarship applications.',
    initials: 'HG',
    avatarColor: '#128BFF',
  },
  {
    slug: 'visa-specialist',
    name: 'Visa Compliance Specialist',
    role: 'Student Visa & Pre-Departure',
    specialty: 'Documentation, Interview Prep & Arrival Support',
    experience: '7+ years visa compliance · 85%+ approval rate',
    bio: 'Handles transparent documentation, fast-track offer letters, and airport pickup planning.',
    initials: 'VC',
    avatarColor: '#0B4782',
  },
];

const IELTS_STORIES = [
  {
    initials: 'TO', name: 'Tasnim Tabassum Oishi', band: '8.5',
    track: 'IELTS Academic · 2026', course: 'IELTS Premium', badge: 'CD Mock Test Series',
    quote: 'I received international-standard mock test mentoring at EduMigration.',
    imgUrl: 'https://placehold.co/240x160/0F3D75/FFFFFF?text=IELTS+Reel',
  },
  {
    initials: 'SH', name: 'Sabbir Hossain', band: '7.5',
    track: 'IELTS Academic · 2026', course: 'Spoken & Grammar · Fast Track', badge: 'Spoken & Grammar · Fast Track',
    quote: 'I used to hesitate speaking English, but 1-to-1 speaking practice gave me real confidence.',
    imgUrl: 'https://placehold.co/240x160/0D9488/FFFFFF?text=IELTS+Reel',
  },
  {
    initials: 'NN', name: 'Nusrat Nipa', band: '7.5',
    track: 'IELTS Academic · 2026', course: 'Advanced Writing', badge: 'Writing Task 1 & 2',
    quote: 'Focused feedback on Writing Task 1 & 2 helped me achieve my target score in weeks.',
    imgUrl: 'https://placehold.co/240x160/0B2D59/FFFFFF?text=IELTS+Reel',
  },
  {
    initials: 'JF', name: 'Jannatul Ferdous', band: '7.0',
    track: 'IELTS Academic · 2026', course: 'Full CD Mock Test Series', badge: 'Full CD Mock Test Series',
    quote: 'Taking 10 full mock tests before exam day completely removed my nervousness.',
    imgUrl: 'https://placehold.co/240x160/0A70D6/FFFFFF?text=IELTS+Reel',
  },
];

const VISA_STORIES = [
  {
    initials: 'AR', name: 'Arisha Hossain Rakhi', country: 'UK',
    uni: 'University of Greenwich', degree: 'BBA (Hons)', year: '2026',
    badge: 'Fast-Track Offer · Scholarship',
    quote: 'From documentation to visa approval, EduMigration stood beside me at every single step.',
    imgUrl: 'https://placehold.co/260x170/0B4782/FFFFFF?text=EduMigration',
  },
  {
    initials: 'NM', name: 'Nusrat Jahan Mim', country: 'South Korea',
    uni: 'Korea University', degree: 'Bachelor of Business Administration', year: '2026',
    badge: 'Global Korea Partner',
    quote: 'No hidden costs and timely updates at every step — thanks to the EduMigration team!',
    imgUrl: 'https://placehold.co/260x170/0F3D75/FFFFFF?text=Korea+Uni',
  },
  {
    initials: 'AC', name: 'Anoy Chowdhury', country: 'Malaysia',
    uni: 'Asia Pacific University of Technology & Innovation (APU)', degree: 'BSc Software Engineering', year: '2026',
    badge: '25% Merit Scholarship',
    quote: 'Received my offer letter in just 12 days along with a fast-track student visa.',
    imgUrl: 'https://placehold.co/260x170/0A70D6/FFFFFF?text=APU+Campus',
  },
  {
    initials: 'TA', name: 'Tahsan Ahmed', country: 'Canada',
    uni: 'Algoma University', degree: 'BSc Computer Science', year: '2026',
    badge: 'SOP Support · Merit Bursary',
    quote: 'Everything from my scholarship application to pre-departure planning was seamless.',
    imgUrl: 'https://placehold.co/260x170/059669/FFFFFF?text=Canada+Visa',
  },
];

const STUDENT_REVIEWS = [
  { name: 'Asia Pacific University of Technology & Innovation (APU)', desc: 'Student experience & visa approval journey.', url: 'https://youtu.be/2tlXQHKGmJc' },
  { name: 'MAHSA University', desc: 'Quick look at campus life and student admission.', url: 'https://youtube.com/shorts/-XrkEkT-h4E' },
  { name: 'SEGi University', desc: 'Admission and offer letter process overview.', url: 'https://youtu.be/bWNLv-GflX8' },
  { name: 'University of Cyberjaya', desc: 'Student review and arrival story.', url: 'https://youtu.be/baA6IAFOXYw' },
];

const UNIVERSITIES = [
  // UK
  { name: 'University of Greenwich', country: 'UK', city: 'London', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'University of Hertfordshire', country: 'UK', city: 'Hatfield', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'The University of Law', country: 'UK', city: 'London & Multi-Campus', degrees: ['Bachelor', 'Masters', 'Diploma'], video: '', featured: true },
  // USA
  { name: 'Westcliff University', country: 'USA', city: 'Irvine, California', degrees: ['Bachelor', 'Masters'], video: '', featured: true },
  { name: 'Southern New Hampshire University', country: 'USA', city: 'Manchester, New Hampshire', degrees: ['Bachelor', 'Masters'], video: '', featured: true },
  { name: 'Texas State University', country: 'USA', city: 'San Marcos, Texas', degrees: ['Bachelor', 'Masters'], video: '', featured: true },
  { name: 'California State University, Sacramento', country: 'USA', city: 'Sacramento, California', degrees: ['Bachelor', 'Masters'], video: '', featured: true },
  // Canada
  { name: 'Algoma University', country: 'Canada', city: 'Sault Ste. Marie, Ontario', degrees: ['Bachelor', 'Masters'], video: '', featured: true },
  { name: 'Alexander College', country: 'Canada', city: 'Burnaby, BC', degrees: ['Foundation', 'Bachelor', 'Diploma'], video: '', featured: true },
  // Australia
  { name: 'Kaplan Business School', country: 'Australia', city: 'Sydney', degrees: ['Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'Griffith University', country: 'Australia', city: 'Gold Coast & Brisbane', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: true },
  // New Zealand
  { name: 'University of Waikato', country: 'New Zealand', city: 'Hamilton & Tauranga', degrees: ['Foundation', 'Bachelor', 'Masters', 'Diploma'], video: '', featured: true },
  { name: 'University of Auckland', country: 'New Zealand', city: 'Auckland', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: true },
  // Cyprus
  { name: 'UCLan Cyprus (University of Central Lancashire)', country: 'Cyprus', city: 'Pyla, Larnaca', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: true },
  // Malaysia
  { name: 'Asia Pacific University of Technology & Innovation (APU)', country: 'Malaysia', city: 'Kuala Lumpur', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'MAHSA University', country: 'Malaysia', city: 'Bandar Saujana Putra, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'SEGi University', country: 'Malaysia', city: 'Kota Damansara, Petaling Jaya', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'University of Cyberjaya', country: 'Malaysia', city: 'Cyberjaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
  { name: 'Lincoln University College', country: 'Malaysia', city: 'Petaling Jaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: true },
];

const COURSES = [
  {
    slug: 'ielts-standard',
    title: 'IELTS Standard',
    category: 'IELTS Preparation',
    level: 'Intermediate',
    duration: '32 Total Classes',
    schedule: 'Sun · Tue · Thu (5:00 PM – 6:30 PM)',
    priceLabel: 'BDT 14,500',
    feeBdt: 14500,
    mentorSlug: 'ielts-lead',
    shortDesc: 'Complete 4-module IELTS preparation with 32 total classes, 2 assessments, 2 workshops, 5 mock tests, and support till exam.',
    overview: 'IELTS Standard is designed for students targeting Band 6.5–7.5 across 32 structured total classes. You receive strategy-first live sessions, 2 assessments, 2 workshops, 5 full-length Computer-Delivered (CD) Mock Tests, and continuous support till exam.',
    benefits: [
      'Total Classes: 32',
      'Assessments: 2',
      'Workshops: 2',
      'Mock Tests: 5',
      'Support till exam',
    ],
    modules: [
      {
        title: 'Module 1: Listening & Reading Strategies',
        description: 'Master skimming, scanning, distractors, and True/False/Not Given logic.',
        lessons: [
          { title: 'IELTS Exam Format & Band Descriptor Breakdown', type: 'video', duration: 35, resource: '#resource-exam-format', summary: 'Understand exact scoring criteria across all 4 skills.' },
          { title: 'Listening Sections 1–4: Note & Map Completion', type: 'practice', duration: 45, resource: '#resource-listening-drill', summary: 'Catch paraphrasing, numbers, dates, and speaker switches.' },
          { title: 'Reading: True/False/Not Given & Matching Headings', type: 'reading', duration: 50, resource: '#resource-reading-tfng', summary: 'Eliminate common traps using evidence-based reading.' },
        ],
      },
      {
        title: 'Module 2: Academic Writing Mastery',
        description: 'Structure clear reports and persuasive essays for higher coherence scores.',
        lessons: [
          { title: 'Writing Task 1: Charts, Graphs & Process Diagrams', type: 'video', duration: 55, resource: '#resource-wt1', summary: 'Craft high-scoring overviews and accurate comparisons.' },
          { title: 'Writing Task 2: Opinion, Discussion & Problem-Solution', type: 'live', duration: 60, resource: '#resource-wt2', summary: 'Build PEEL paragraphs with natural academic linkers.' },
        ],
      },
      {
        title: 'Module 3: Speaking Confidence & Mock Readiness',
        description: 'Practice fluency, lexical resource, and pronunciation under exam timing.',
        lessons: [
          { title: 'Speaking Parts 1–3: Cue Card Storytelling', type: 'practice', duration: 40, resource: '#resource-speaking', summary: 'Extend answers naturally without memorizing scripts.' },
          { title: 'CD Mock Test Walkthrough & Time Management', type: 'video', duration: 45, resource: '#resource-cd-mock', summary: 'Simulate exact computer-delivered exam conditions.' },
        ],
      },
    ],
    assignments: [
      { title: 'Task 1 Graph Overview & Body Paragraph', instructions: 'Write a 150+ word Academic Task 1 summary comparing two countries by international student enrollment.', dueLabel: 'Week 3', maxScore: 100 },
      { title: 'Task 2 Full Essay Submission', instructions: 'Write a 250+ word essay discussing whether universities should prioritize practical skills over theory.', dueLabel: 'Week 6', maxScore: 100 },
    ],
  },
  {
    slug: 'ielts-premium',
    title: 'IELTS Premium',
    category: 'IELTS Preparation',
    level: 'Intensive · Band 7.5+ Target',
    duration: '48 Total Classes',
    schedule: 'Sat · Mon · Wed (6:30 PM – 8:30 PM)',
    priceLabel: 'BDT 18,500',
    feeBdt: 18500,
    mentorSlug: 'ielts-lead',
    shortDesc: 'Intensive IELTS coaching with 48 total classes, 4 assessments, 2 workshops, 10 mock tests, and support till exam.',
    overview: 'Built for ambitious applicants aiming for Band 7.5–8.5 and top scholarships in the UK, Canada, USA, and Europe. Includes 48 total classes, 4 assessments, 2 workshops, 10 full-length mock tests, and dedicated support till exam.',
    benefits: [
      'Total Classes: 48',
      'Assessments: 4',
      'Workshops: 2',
      'Mock Tests: 10',
      'Support till exam',
    ],
    modules: [
      {
        title: 'Module 1: Diagnostic & High-Band Strategy',
        description: 'Pinpoint weak areas and build a personalized Band 8.0 study plan.',
        lessons: [
          { title: 'Diagnostic Assessment & Error Pattern Audit', type: 'practice', duration: 60, resource: '#resource-diagnostic', summary: 'Map baseline band scores for all 4 modules.' },
          { title: 'Band 8.0 Listening Distractor & Accent Training', type: 'video', duration: 50, resource: '#resource-accents', summary: 'UK, Australian, and North American natural speech drills.' },
        ],
      },
      {
        title: 'Module 2: Precision Writing Lab',
        description: 'Upgrade grammar range, collocations, and logical progression.',
        lessons: [
          { title: 'Cohesion Without Clichés: Band 8+ Essay Architecture', type: 'live', duration: 65, resource: '#resource-cohesion', summary: 'Replace robotic linkers with natural referencing.' },
          { title: 'Complex Sentence Control & Lexical Precision', type: 'reading', duration: 45, resource: '#resource-lexical', summary: 'Eliminate recurring tense, article, and preposition slips.' },
        ],
      },
      {
        title: 'Module 3: Speaking Interviews & Full Simulation',
        description: 'Complete 1-to-1 speaking simulations and timed exam marathons.',
        lessons: [
          { title: 'Part 3 Abstract Discussion & Critical Framing', type: 'live', duration: 50, resource: '#resource-part3', summary: 'Defend viewpoints with examples and nuanced comparisons.' },
          { title: 'Final CD Mock Marathon Review Session', type: 'practice', duration: 60, resource: '#resource-final-mock', summary: 'Calibrate pacing and final exam-day checklist.' },
        ],
      },
    ],
    assignments: [
      { title: 'Band 8.0 Argumentative Essay Draft', instructions: 'Write a 280+ word Task 2 essay with clear thesis, two developed arguments, counter-perspective, and conclusion.', dueLabel: 'Week 4', maxScore: 100 },
      { title: 'Recorded Speaking Cue Card Script & Reflection', instructions: 'Submit a 2-minute cue card outline plus 5 Part 3 follow-up answers using topic-specific vocabulary.', dueLabel: 'Week 8', maxScore: 100 },
    ],
  },
  {
    slug: 'spoken-english',
    title: 'Spoken English',
    category: 'Fluency & Communication',
    level: 'Beginner to Upper-Intermediate',
    duration: '36 Total Classes',
    schedule: 'Sat · Mon · Wed (4:00 PM – 5:30 PM)',
    priceLabel: 'BDT 7,500',
    feeBdt: 7500,
    mentorSlug: 'ielts-lead',
    shortDesc: 'Overcome hesitation and build natural spoken fluency with 36 total classes, 4 workshops, and daily assessment and quiz.',
    overview: 'Focused entirely on real-world speaking confidence, pronunciation clarity, and spontaneous conversation. Features 36 total classes, 4 practical workshops, and daily assessment and quiz for steady progress.',
    benefits: [
      'Total Classes: 36',
      'Workshops: 4',
      'Daily Assessment and Quiz',
    ],
    modules: [
      {
        title: 'Module 1: Fluency Foundations',
        description: 'Think directly in English and stop translating sentence by sentence.',
        lessons: [
          { title: 'Confidence Reset & Everyday Sentence Builders', type: 'video', duration: 40, resource: '#resource-fluency', summary: 'Practical conversation starters and follow-up loops.' },
          { title: 'Pronunciation & Clear Consonant-Vowel Rhythm', type: 'practice', duration: 45, resource: '#resource-pronunciation', summary: 'Sound natural and easy to understand internationally.' },
        ],
      },
      {
        title: 'Module 2: Campus, Career & Visa Interviews',
        description: 'Speak clearly and persuasively in formal Q&A situations.',
        lessons: [
          { title: 'Structured Interview Answers (STAR & PPF Methods)', type: 'live', duration: 50, resource: '#resource-interviews', summary: 'Handle embassy and scholarship questions smoothly.' },
          { title: 'Group Discussion & Presentation Practice', type: 'practice', duration: 55, resource: '#resource-presentation', summary: 'Express opinions politely and lead discussions.' },
        ],
      },
    ],
    assignments: [
      { title: 'Self-Introduction & Study Goal Pitch', instructions: 'Submit a 150-word spoken script introducing your academic background and future study destination.', dueLabel: 'Week 2', maxScore: 100 },
      { title: 'Mock Visa Interview Q&A Responses', instructions: 'Write clear spoken answers for 5 common student visa interview questions.', dueLabel: 'Week 6', maxScore: 100 },
    ],
  },
  {
    slug: 'kids-english',
    title: "Kids' English",
    category: 'Foundation Program',
    level: 'Ages 6 – 13',
    duration: '10 Weeks (Interactive Batches)',
    schedule: 'Fri · Sat (3:30 PM – 5:00 PM)',
    priceLabel: 'BDT 6,500',
    feeBdt: 6500,
    mentorSlug: 'admissions-head',
    shortDesc: 'Fun, interactive English reading, phonics, vocabulary, and speaking program built specially for young learners.',
    overview: 'Designed to make English enjoyable and effortless from an early age. Through stories, role-play, phonics games, and guided reading, kids gain strong communication and classroom confidence.',
    benefits: [
      'Activity-based interactive classes with supportive mentors',
      'Phonics, reading comprehension & storytelling practice',
      'Confidence-building mini presentations and speaking games',
      'Monthly parent progress snapshot & feedback call',
    ],
    modules: [
      {
        title: 'Module 1: Phonics, Words & Reading Joy',
        description: 'Build strong pronunciation and everyday vocabulary through stories.',
        lessons: [
          { title: 'Sound Blending & Confident Reading Aloud', type: 'video', duration: 35, resource: '#resource-phonics', summary: 'Read short illustrated passages smoothly.' },
          { title: 'Picture Storytelling & Everyday Phrases', type: 'practice', duration: 40, resource: '#resource-stories', summary: 'Form complete sentences describing daily life.' },
        ],
      },
      {
        title: 'Module 2: Creative Speaking & Mini Grammar',
        description: 'Use natural grammar inside fun conversations and short paragraphs.',
        lessons: [
          { title: 'Show & Tell Speaking Workshop', type: 'live', duration: 40, resource: '#resource-show-tell', summary: 'Speak comfortably for 60 seconds in front of peers.' },
          { title: 'Simple Sentences, Questions & Writing Fun', type: 'reading', duration: 35, resource: '#resource-kids-writing', summary: 'Write a cheerful 6-sentence story about your hobby.' },
        ],
      },
    ],
    assignments: [
      { title: 'My Favorite Hobby Paragraph', instructions: 'Write 6–8 simple sentences describing a hobby or favorite book.', dueLabel: 'Week 4', maxScore: 100 },
      { title: 'Mini Story Retelling Notes', instructions: 'Summarize a short story in 5 clear bullet points using new vocabulary words.', dueLabel: 'Week 8', maxScore: 100 },
    ],
  },
  {
    slug: 'advanced-writing',
    title: 'Advanced Writing',
    category: 'Academic & Exam Writing',
    level: 'Upper-Intermediate to Advanced',
    duration: '6 Weeks (18 Writing Labs)',
    schedule: 'Sun · Tue · Thu (7:00 PM – 8:30 PM)',
    priceLabel: 'BDT 9,000',
    feeBdt: 9000,
    mentorSlug: 'admissions-head',
    shortDesc: 'Master IELTS Task 1 & 2, university SOPs, scholarship essays, and structured academic argumentation.',
    overview: 'A focused writing intensive for students stuck at Band 6.0–6.5 in Writing or preparing university Statements of Purpose (SOP). Every session breaks down real high-band samples and gives line-by-line editing feedback.',
    benefits: [
      'Line-by-line editing on 8 essays and academic reports',
      'Dedicated Statement of Purpose (SOP) & scholarship letter clinic',
      'Advanced coherence, tone, and lexical precision drills',
      'Side-by-side comparison of Band 6.0 vs Band 8.0 writing samples',
    ],
    modules: [
      {
        title: 'Module 1: Argument Depth & Structure',
        description: 'Move beyond generic ideas to sharp, evidence-backed reasoning.',
        lessons: [
          { title: 'Topic Analysis, Thesis Framing & Idea Generation', type: 'video', duration: 45, resource: '#resource-thesis', summary: 'Avoid off-topic arguments and plan essays in 5 minutes.' },
          { title: 'Paragraph Coherence & Logical Signposting', type: 'reading', duration: 45, resource: '#resource-paragraph', summary: 'Connect claims, explanations, and examples smoothly.' },
        ],
      },
      {
        title: 'Module 2: SOPs & Academic Polishing',
        description: 'Write compelling admissions narratives that stand out to committees.',
        lessons: [
          { title: 'Crafting a Winning Study Abroad SOP', type: 'live', duration: 55, resource: '#resource-sop', summary: 'Highlight academic fit, career goals, and motivation clearly.' },
          { title: 'Editing Workshop: Concision & Academic Tone', type: 'practice', duration: 45, resource: '#resource-editing', summary: 'Cut filler words and elevate sentence variety.' },
        ],
      },
    ],
    assignments: [
      { title: 'Problem-Solution Essay (270+ words)', instructions: 'Analyze urban traffic congestion and propose two realistic long-term solutions.', dueLabel: 'Week 3', maxScore: 100 },
      { title: 'Personal Statement / SOP First Draft', instructions: 'Write a 400+ word SOP draft tailored to your target university and degree.', dueLabel: 'Week 6', maxScore: 100 },
    ],
  },
  {
    slug: 'grammar-basic-writing',
    title: 'Grammar & Basic Writing',
    category: 'Foundation Program',
    level: 'Beginner to Intermediate',
    duration: '6 Weeks (18 Guided Lessons)',
    schedule: 'Sun · Tue · Thu (3:30 PM – 5:00 PM)',
    priceLabel: 'BDT 5,500',
    feeBdt: 5500,
    mentorSlug: 'visa-specialist',
    shortDesc: 'Build rock-solid English sentence structure, tenses, articles, and accurate paragraph writing before IELTS.',
    overview: 'The ideal launchpad before joining IELTS Standard or Spoken English. Master essential grammar visually—without boring rote rules—and turn knowledge straight into clean, accurate written sentences.',
    benefits: [
      'Practical grammar focused strictly on writing & speaking accuracy',
      'Weekly error-correction drills targeting common learner mistakes',
      'Step-by-step transition from simple sentences to structured paragraphs',
      'Direct readiness pathway into IELTS Standard batch',
    ],
    modules: [
      {
        title: 'Module 1: Core Tenses & Sentence Blueprints',
        description: 'Write grammatically correct simple and compound sentences every time.',
        lessons: [
          { title: 'Subject-Verb Agreement & Essential Tenses', type: 'video', duration: 40, resource: '#resource-tenses', summary: 'Choose the right tense cleanly in past, present, and future contexts.' },
          { title: 'Articles, Prepositions & Modifiers Made Simple', type: 'reading', duration: 40, resource: '#resource-articles', summary: 'Eliminate the top 10 daily grammar mistakes.' },
        ],
      },
      {
        title: 'Module 2: Complex Sentences & Clear Paragraphs',
        description: 'Combine ideas smoothly and write concise, error-free paragraphs.',
        lessons: [
          { title: 'Conjunctions, Relative Clauses & Punctuation', type: 'live', duration: 45, resource: '#resource-clauses', summary: 'Add sentence variety with correct comma usage.' },
          { title: 'Writing Clean 120-Word Opinion Paragraphs', type: 'practice', duration: 45, resource: '#resource-basic-para', summary: 'Structure a topic sentence, supporting detail, and conclusion.' },
        ],
      },
    ],
    assignments: [
      { title: 'Tense & Article Correction Sheet', instructions: 'Rewrite a 10-sentence paragraph correcting verb tense, agreement, and article mistakes.', dueLabel: 'Week 2', maxScore: 100 },
      { title: 'Structured Opinion Paragraph (120+ words)', instructions: 'Write a clear paragraph explaining why learning English opens global opportunities.', dueLabel: 'Week 5', maxScore: 100 },
    ],
  },
];

const MOCK_TESTS = [
  {
    slug: 'free-listening-mock',
    testType: 'listening',
    title: 'Listening Mock Test',
    subtitle: 'CD Format · Campus Orientation & Academic Briefing',
    description: 'Practice realistic IELTS Listening comprehension with transcript-based audio cues, note-taking prompts, and instant skill-wise performance analysis.',
    durationMinutes: 15,
    totalQuestions: 8,
    instructions: [
      'Read the briefing transcript excerpt carefully as your audio prompt before answering.',
      'Select the single best answer for each of the 8 questions.',
      'Watch out for distractor dates, room numbers, and changed plans.',
      'Once you submit, your score, estimated band, and performance analysis are automatically saved to your Student Dashboard.',
    ],
    contextTitle: 'Audio Transcript Preview — International Student Orientation & Study Lab Briefing',
    contextText:
      'Coordinator: Welcome everyone to the EduMigration Pre-Departure & Campus Orientation briefing. Today we will cover three key updates for incoming international students. First, the Computer-Delivered (CD) Mock Test lab has moved from Room 204 to the third-floor Digital Center in Room 312 starting Monday, and morning sessions now begin at 9:30 AM instead of 9:00 AM. Second, scholarship verification interviews for UK and Canada applicants will run from October 14 to October 18. Please bring your original academic transcripts, passport copy, and one signed copy of your Statement of Purpose — bank statements are only needed later during visa lodgment. Third, the airport pickup team requests that students email their final flight itinerary at least 72 hours before departure. For students needing accommodation assistance, the partner hostel deposit of £350 is refundable if canceled at least two weeks before arrival.',
    questions: [
      {
        section: 'Section 1 — Campus Logistics',
        prompt: 'Where has the Computer-Delivered (CD) Mock Test lab been relocated?',
        options: ['Room 204, Second Floor', 'Room 312, Digital Center', 'Room 108, Main Hall', 'Room 410, Library Wing'],
        correct: 'Room 312, Digital Center',
        explanation: 'The coordinator clearly states the lab moved from Room 204 to the third-floor Digital Center in Room 312.',
        skill: 'Detail Extraction',
      },
      {
        section: 'Section 1 — Campus Logistics',
        prompt: 'What time do the morning lab sessions now begin?',
        options: ['8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM'],
        correct: '9:30 AM',
        explanation: 'Sessions changed from 9:00 AM to 9:30 AM — a classic IELTS distractor update.',
        skill: 'Distractor Handling',
      },
      {
        section: 'Section 2 — Scholarship Briefing',
        prompt: 'Which dates are allocated for UK and Canada scholarship verification interviews?',
        options: ['October 10–14', 'October 14–18', 'October 18–22', 'October 20–24'],
        correct: 'October 14–18',
        explanation: 'Interviews run specifically from October 14 to October 18.',
        skill: 'Number & Date Accuracy',
      },
      {
        section: 'Section 2 — Scholarship Briefing',
        prompt: 'Which document is NOT required during the scholarship verification interview?',
        options: ['Original academic transcripts', 'Passport copy', 'Signed Statement of Purpose', 'Bank statement'],
        correct: 'Bank statement',
        explanation: 'Bank statements are only required later during visa lodgment.',
        skill: 'Inference & Exceptions',
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'How far in advance must students email their final flight itinerary for airport pickup?',
        options: ['24 hours', '48 hours', '72 hours', '7 days'],
        correct: '72 hours',
        explanation: 'Students must email their itinerary at least 72 hours before departure.',
        skill: 'Number & Date Accuracy',
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'How much is the partner hostel deposit mentioned by the coordinator?',
        options: ['£250', '£300', '£350', '£450'],
        correct: '£350',
        explanation: 'The partner hostel deposit is stated as £350.',
        skill: 'Detail Extraction',
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'Under what condition is the hostel deposit refundable?',
        options: ['If canceled within 24 hours of booking', 'If canceled at least two weeks before arrival', 'If the student changes degree program', 'It is non-refundable under all circumstances'],
        correct: 'If canceled at least two weeks before arrival',
        explanation: 'The deposit is refundable only if canceled at least two weeks before arrival.',
        skill: 'Condition Recognition',
      },
      {
        section: 'Section 4 — Main Idea',
        prompt: 'What is the overall purpose of the coordinator’s briefing?',
        options: ['To announce final exam grades', 'To explain updated orientation, interview, and arrival steps', 'To introduce new course tuition fees', 'To cancel the autumn intake'],
        correct: 'To explain updated orientation, interview, and arrival steps',
        explanation: 'The speaker organizes three updates: CD mock lab logistics, scholarship verification, and arrival/hostel support.',
        skill: 'Main Idea',
      },
    ],
  },
  {
    slug: 'free-reading-mock',
    testType: 'reading',
    title: 'Reading Mock Test',
    subtitle: 'Academic Passage · Digital Learning & Global Mobility',
    description: 'Test your skimming, scanning, True/False/Not Given reasoning, and vocabulary-in-context on an IELTS Academic style reading passage.',
    durationMinutes: 20,
    totalQuestions: 8,
    instructions: [
      'Read the academic passage carefully before answering.',
      'For True / False / Not Given items, base your answer strictly on what the passage states.',
      'Manage your time evenly across all 8 questions.',
      'Submit to unlock instant explanations, estimated Reading band, and dashboard history.',
    ],
    contextTitle: 'Academic Passage — Reimagining University Preparation in a Connected Era',
    contextText:
      'Over the past decade, the pathway to international higher education has shifted dramatically. Previously, prospective students relied heavily on printed brochures, infrequent education fairs, and generic group lectures. Today, digital platforms combine adaptive language diagnostics with transparent admission tracking, enabling applicants from emerging regions to compete on a far more level playing field. Recent studies from three Southeast Asian education hubs indicate that students who complete timed computer-delivered mock tests at least six times prior to their official exam report markedly lower test anxiety and achieve, on average, 0.5 to 1.0 band higher in Reading and Listening than peers who study solely from paper textbooks. Yet educators caution that technology alone cannot replace structured mentorship. While automated scoring excels at flagging objective errors such as spelling slips or missed keywords, nuanced feedback on argument coherence, cultural register, and interview presence still depends on experienced human instructors. Consequently, the most effective preparation centers now adopt a blended model: data-driven practice labs paired with personalized counseling that guides students from initial proficiency assessment through scholarship matching and visa compliance.',
    questions: [
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'Printed brochures and education fairs were the only sources used by students in the past.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'FALSE',
        explanation: 'The passage says students "relied heavily on" them, not that they were the "only" sources.',
        skill: 'True/False/Not Given',
      },
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'Completing at least six timed computer-delivered mock tests is associated with reduced exam anxiety.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'TRUE',
        explanation: 'The text directly reports markedly lower test anxiety for students completing six or more timed CD mock tests.',
        skill: 'True/False/Not Given',
      },
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'All students in the Southeast Asian studies received full government scholarships.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'NOT GIVEN',
        explanation: 'Scholarship matching is mentioned later, but the passage never states study participants received full government scholarships.',
        skill: 'True/False/Not Given',
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'What average band advantage did frequent CD mock test takers achieve in Reading and Listening?',
        options: ['0.25 band higher', '0.5 to 1.0 band higher', '1.5 to 2.0 bands higher', 'No measurable difference'],
        correct: '0.5 to 1.0 band higher',
        explanation: 'The passage explicitly states "on average, 0.5 to 1.0 band higher in Reading and Listening."',
        skill: 'Scanning for Detail',
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'In which area does automated scoring still fall short compared with human mentors?',
        options: ['Counting missed keywords', 'Detecting spelling slips', 'Evaluating argument coherence and register', 'Measuring typing speed'],
        correct: 'Evaluating argument coherence and register',
        explanation: 'Nuanced feedback on argument coherence, cultural register, and interview presence still depends on human instructors.',
        skill: 'Inference',
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'What does the author mean by a "blended model" in the final sentence?',
        options: ['Mixing undergraduate and postgraduate classes', 'Combining digital practice labs with personalized human counseling', 'Offering only weekend online seminars', 'Replacing visas with remote degrees'],
        correct: 'Combining digital practice labs with personalized human counseling',
        explanation: 'The final sentence explicitly defines it: data-driven practice labs paired with personalized counseling.',
        skill: 'Vocabulary & Reference',
      },
      {
        section: 'Questions 7–8 — Vocabulary & Main Idea',
        prompt: 'Which word is closest in meaning to "markedly" as used in the passage?',
        options: ['Barely', 'Significantly', 'Accidentally', 'Temporarily'],
        correct: 'Significantly',
        explanation: '"Markedly lower test anxiety" means noticeably or significantly lower test anxiety.',
        skill: 'Vocabulary in Context',
      },
      {
        section: 'Questions 7–8 — Vocabulary & Main Idea',
        prompt: 'Which title best summarizes the entire passage?',
        options: ['Why Paper Textbooks Should Be Banned', 'The Hidden Costs of Studying Abroad', 'How Digital Practice and Human Mentoring Transform Exam Prep', 'A History of University Campus Architecture'],
        correct: 'How Digital Practice and Human Mentoring Transform Exam Prep',
        explanation: 'The passage balances the benefits of CD mock technology with the essential role of human mentorship.',
        skill: 'Main Idea',
      },
    ],
  },
  {
    slug: 'free-writing-mock',
    testType: 'writing',
    title: 'Writing Mock Test',
    subtitle: 'Academic Task 2 · Essay Assessment & Rubric Analysis',
    description: 'Write a structured IELTS Task 2 response and receive instant automated analysis on word count, coherence, vocabulary richness, structure, and estimated Band score.',
    durationMinutes: 40,
    totalQuestions: 1,
    instructions: [
      'Write at least 250 words for a realistic Task 2 evaluation (minimum 60 words to submit).',
      'Organize your essay clearly into Introduction, Body Paragraph 1, Body Paragraph 2, and Conclusion.',
      'Use natural cohesive devices (however, furthermore, consequently, for instance).',
      'Your essay, rubric breakdown, and estimated band score are automatically saved to your Student Dashboard.',
    ],
    contextTitle: 'IELTS Academic Writing — Task 2 Prompt',
    contextText:
      'In many countries, an increasing number of students choose to pursue higher education abroad rather than studying at local universities. Do the advantages of studying abroad outweigh the disadvantages? Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
    questions: [],
  },
];

async function seedDatabase() {
  for (let idx = 0; idx < COUNTRIES.length; idx++) {
    const c = COUNTRIES[idx];
    await db
      .insert(countries)
      .values({ code: c.code, name: c.name, iso: c.iso, flag: c.flag, sortOrder: idx + 1 })
      .onConflictDoNothing();
  }

  for (let idx = 0; idx < SERVICES.length; idx++) {
    await db
      .insert(services)
      .values({ label: SERVICES[idx], sortOrder: idx + 1 })
      .onConflictDoNothing();
  }

  const mentorIds: Record<string, number> = {};
  for (let idx = 0; idx < MENTORS.length; idx++) {
    const m = MENTORS[idx];
    await db
      .insert(mentors)
      .values({ ...m, sortOrder: idx + 1 })
      .onConflictDoNothing();
    const [row] = await db.select({ id: mentors.id }).from(mentors).where(eq(mentors.slug, m.slug)).limit(1);
    if (row) mentorIds[m.slug] = row.id;
  }

  for (let idx = 0; idx < IELTS_STORIES.length; idx++) {
    await db
      .insert(ieltsStories)
      .values({ ...IELTS_STORIES[idx], sortOrder: idx + 1 })
      .onConflictDoNothing();
  }

  for (let idx = 0; idx < VISA_STORIES.length; idx++) {
    const v = VISA_STORIES[idx];
    await db
      .insert(visaStories)
      .values({ ...v, sortOrder: idx + 1 })
      .onConflictDoUpdate({
        target: visaStories.name,
        set: {
          country: v.country,
          uni: v.uni,
          degree: v.degree,
          year: v.year,
          badge: v.badge,
          quote: v.quote,
          imgUrl: v.imgUrl,
          sortOrder: idx + 1,
        },
      });
  }

  const reviewNames = STUDENT_REVIEWS.map((r) => r.name);
  if (reviewNames.length > 0) {
    await db.delete(studentReviews).where(notInArray(studentReviews.name, reviewNames));
  }
  for (let idx = 0; idx < STUDENT_REVIEWS.length; idx++) {
    const r = STUDENT_REVIEWS[idx];
    await db
      .insert(studentReviews)
      .values({ ...r, sortOrder: idx + 1 })
      .onConflictDoUpdate({
        target: studentReviews.name,
        set: {
          desc: r.desc,
          url: r.url,
          sortOrder: idx + 1,
        },
      });
  }

  const uniNames = UNIVERSITIES.map((u) => u.name);
  if (uniNames.length > 0) {
    await db.delete(universities).where(notInArray(universities.name, uniNames));
  }
  for (let idx = 0; idx < UNIVERSITIES.length; idx++) {
    const u = UNIVERSITIES[idx];
    await db
      .insert(universities)
      .values({
        name: u.name,
        country: u.country,
        city: u.city,
        degreesJson: JSON.stringify(u.degrees),
        videoUrl: u.video,
        isFeatured: u.featured,
        sortOrder: idx + 1,
      })
      .onConflictDoUpdate({
        target: universities.name,
        set: {
          country: u.country,
          city: u.city,
          degreesJson: JSON.stringify(u.degrees),
          videoUrl: u.video,
          isFeatured: u.featured,
          sortOrder: idx + 1,
        },
      });
  }

  for (let cIdx = 0; cIdx < COURSES.length; cIdx++) {
    const c = COURSES[cIdx];
    await db
      .insert(courses)
      .values({
        slug: c.slug,
        title: c.title,
        category: c.category,
        level: c.level,
        duration: c.duration,
        schedule: c.schedule,
        priceLabel: c.priceLabel,
        feeBdt: c.feeBdt,
        shortDesc: c.shortDesc,
        overview: c.overview,
        benefitsJson: JSON.stringify(c.benefits),
        mentorId: mentorIds[c.mentorSlug] ?? null,
        sortOrder: cIdx + 1,
      })
      .onConflictDoUpdate({
        target: courses.slug,
        set: {
          title: c.title,
          category: c.category,
          level: c.level,
          duration: c.duration,
          schedule: c.schedule,
          priceLabel: c.priceLabel,
          feeBdt: c.feeBdt,
          shortDesc: c.shortDesc,
          overview: c.overview,
          benefitsJson: JSON.stringify(c.benefits),
          mentorId: mentorIds[c.mentorSlug] ?? null,
          sortOrder: cIdx + 1,
        },
      });

    const [courseRow] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.slug, c.slug))
      .limit(1);
    if (!courseRow) continue;

    const [{ total: modTotal }] = await db
      .select({ total: count() })
      .from(courseModules)
      .where(eq(courseModules.courseId, courseRow.id));

    if (Number(modTotal) === 0) {
      let firstModuleId: number | null = null;
      for (let mIdx = 0; mIdx < c.modules.length; mIdx++) {
        const mod = c.modules[mIdx];
        const [modRow] = await db
          .insert(courseModules)
          .values({
            courseId: courseRow.id,
            title: mod.title,
            description: mod.description,
            sortOrder: mIdx + 1,
          })
          .returning();
        if (!firstModuleId) firstModuleId = modRow.id;

        for (let lIdx = 0; lIdx < mod.lessons.length; lIdx++) {
          const les = mod.lessons[lIdx];
          await db.insert(courseLessons).values({
            moduleId: modRow.id,
            courseId: courseRow.id,
            title: les.title,
            lessonType: les.type,
            durationMin: les.duration,
            resourceUrl: les.resource,
            summary: les.summary,
            sortOrder: lIdx + 1,
          });
        }
      }

      for (let aIdx = 0; aIdx < c.assignments.length; aIdx++) {
        const asg = c.assignments[aIdx];
        await db.insert(courseAssignments).values({
          courseId: courseRow.id,
          moduleId: firstModuleId,
          title: asg.title,
          instructions: asg.instructions,
          dueLabel: asg.dueLabel,
          maxScore: asg.maxScore,
          sortOrder: aIdx + 1,
        });
      }
    }
  }

  for (let tIdx = 0; tIdx < MOCK_TESTS.length; tIdx++) {
    const mt = MOCK_TESTS[tIdx];
    await db
      .insert(mockTests)
      .values({
        slug: mt.slug,
        testType: mt.testType,
        title: mt.title,
        subtitle: mt.subtitle,
        description: mt.description,
        durationMinutes: mt.durationMinutes,
        totalQuestions: mt.totalQuestions,
        instructionsJson: JSON.stringify(mt.instructions),
        contextTitle: mt.contextTitle,
        contextText: mt.contextText,
        sortOrder: tIdx + 1,
      })
      .onConflictDoNothing();

    const [testRow] = await db
      .select({ id: mockTests.id })
      .from(mockTests)
      .where(eq(mockTests.testType, mt.testType))
      .limit(1);
    if (!testRow) continue;

    const [{ total: qTotal }] = await db
      .select({ total: count() })
      .from(mockTestQuestions)
      .where(eq(mockTestQuestions.mockTestId, testRow.id));

    if (Number(qTotal) === 0 && mt.questions.length > 0) {
      for (let qIdx = 0; qIdx < mt.questions.length; qIdx++) {
        const q = mt.questions[qIdx];
        await db.insert(mockTestQuestions).values({
          mockTestId: testRow.id,
          sectionLabel: q.section,
          prompt: q.prompt,
          optionsJson: JSON.stringify(q.options),
          correctAnswer: q.correct,
          explanation: q.explanation,
          skillTag: q.skill,
          sortOrder: qIdx + 1,
        });
      }
    }
  }

  console.log('Seed complete for EduMigration PostgreSQL database.');
  process.exit(0);
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
