require('dotenv').config();
const bcrypt = require('bcryptjs');
const { queryOne, run, withTransaction } = require('./db');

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
  { code: 'South Korea', name: 'South Korea', iso: 'kr', flag: '🇰🇷' }
];

const SERVICES = [
  'Scholarship Available', 'Visa Assistance', 'Personalized Counseling',
  'IELTS', 'PTE', 'Spoken & Grammar', 'Advanced Writing',
  'CD Mock Test', 'Lab Facilities', 'Zero Hidden Fees',
  'Offer Letter Fast-Track', 'SOP Support'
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
    avatar_color: '#0D9488'
  },
  {
    slug: 'admissions-head',
    name: 'Head of Global Admissions',
    role: 'International Admission Advisor',
    specialty: 'University Shortlisting, SOP & Scholarships',
    experience: '10+ years global education · 1,200+ partner institutions',
    bio: 'Guides students through university shortlisting, SOP support, and scholarship applications.',
    initials: 'HG',
    avatar_color: '#128BFF'
  },
  {
    slug: 'visa-specialist',
    name: 'Visa Compliance Specialist',
    role: 'Student Visa & Pre-Departure',
    specialty: 'Documentation, Interview Prep & Arrival Support',
    experience: '7+ years visa compliance · 85%+ approval rate',
    bio: 'Handles transparent documentation, fast-track offer letters, and airport pickup planning.',
    initials: 'VC',
    avatar_color: '#0B4782'
  }
];

const IELTS_STORIES = [
  {
    initials: 'TO', name: 'Tasnim Tabassum Oishi', band: '8.5',
    track: 'IELTS Academic · 2026', course: 'IELTS Premium', badge: 'CD Mock Test Series',
    quote: 'I received international-standard mock test mentoring at EduMigration.',
    img_url: 'https://placehold.co/240x160/0F3D75/FFFFFF?text=IELTS+Reel'
  },
  {
    initials: 'SH', name: 'Sabbir Hossain', band: '7.5',
    track: 'IELTS Academic · 2026', course: 'Spoken & Grammar · Fast Track', badge: 'Spoken & Grammar · Fast Track',
    quote: 'I used to hesitate speaking English, but 1-to-1 speaking practice gave me real confidence.',
    img_url: 'https://placehold.co/240x160/0D9488/FFFFFF?text=IELTS+Reel'
  },
  {
    initials: 'NN', name: 'Nusrat Nipa', band: '7.5',
    track: 'IELTS Academic · 2026', course: 'Advanced Writing', badge: 'Writing Task 1 & 2',
    quote: 'Focused feedback on Writing Task 1 & 2 helped me achieve my target score in weeks.',
    img_url: 'https://placehold.co/240x160/0B2D59/FFFFFF?text=IELTS+Reel'
  },
  {
    initials: 'JF', name: 'Jannatul Ferdous', band: '7.0',
    track: 'IELTS Academic · 2026', course: 'Full CD Mock Test Series', badge: 'Full CD Mock Test Series',
    quote: 'Taking 10 full mock tests before exam day completely removed my nervousness.',
    img_url: 'https://placehold.co/240x160/0A70D6/FFFFFF?text=IELTS+Reel'
  }
];

const VISA_STORIES = [
  {
    initials: 'AR', name: 'Arisha Hossain Rakhi', country: 'UK',
    uni: 'University of Greenwich', degree: 'BBA (Hons)', year: '2026',
    badge: 'Fast-Track Offer · Scholarship',
    quote: 'From documentation to visa approval, EduMigration stood beside me at every single step.',
    img_url: 'https://placehold.co/260x170/0B4782/FFFFFF?text=EduMigration'
  },
  {
    initials: 'NM', name: 'Nusrat Jahan Mim', country: 'South Korea',
    uni: 'Korea University', degree: 'Bachelor of Business Administration', year: '2026',
    badge: 'Global Korea Partner',
    quote: 'No hidden costs and timely updates at every step — thanks to the EduMigration team!',
    img_url: 'https://placehold.co/260x170/0F3D75/FFFFFF?text=Korea+Uni'
  },
  {
    initials: 'AC', name: 'Anoy Chowdhury', country: 'Malaysia',
    uni: 'Asia Pacific University of Technology & Innovation (APU)', degree: 'BSc Software Engineering', year: '2026',
    badge: '25% Merit Scholarship',
    quote: 'Received my offer letter in just 12 days along with a fast-track student visa.',
    img_url: 'https://placehold.co/260x170/0A70D6/FFFFFF?text=APU+Campus'
  },
  {
    initials: 'TA', name: 'Tahsan Ahmed', country: 'Canada',
    uni: 'Algoma University', degree: 'BSc Computer Science', year: '2026',
    badge: 'SOP Support · Merit Bursary',
    quote: 'Everything from my scholarship application to pre-departure planning was seamless.',
    img_url: 'https://placehold.co/260x170/059669/FFFFFF?text=Canada+Visa'
  }
];

const STUDENT_REVIEWS = [
  { name: 'Asia Pacific University of Technology & Innovation (APU)', desc: 'Student experience & visa approval journey.', url: 'https://youtu.be/2tlXQHKGmJc' },
  { name: 'MAHSA University', desc: 'Quick look at campus life and student admission.', url: 'https://youtube.com/shorts/-XrkEkT-h4E' },
  { name: 'SEGi University', desc: 'Admission and offer letter process overview.', url: 'https://youtu.be/bWNLv-GflX8' },
  { name: 'University of Cyberjaya', desc: 'Student review and arrival story.', url: 'https://youtu.be/baA6IAFOXYw' }
];

const UNIVERSITIES = [
  // UK
  { name: 'University of Greenwich', country: 'UK', city: 'London', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'University of Hertfordshire', country: 'UK', city: 'Hatfield', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'The University of Law', country: 'UK', city: 'London & Multi-Campus', degrees: ['Bachelor', 'Masters', 'Diploma'], video: '', featured: 1 },
  // USA
  { name: 'Westcliff University', country: 'USA', city: 'Irvine, California', degrees: ['Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'Southern New Hampshire University', country: 'USA', city: 'Manchester, New Hampshire', degrees: ['Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'Texas State University', country: 'USA', city: 'San Marcos, Texas', degrees: ['Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'California State University, Sacramento', country: 'USA', city: 'Sacramento, California', degrees: ['Bachelor', 'Masters'], video: '', featured: 1 },
  // Canada
  { name: 'Algoma University', country: 'Canada', city: 'Sault Ste. Marie, Ontario', degrees: ['Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'Alexander College', country: 'Canada', city: 'Burnaby, BC', degrees: ['Foundation', 'Bachelor', 'Diploma'], video: '', featured: 1 },
  // Australia
  { name: 'Kaplan Business School', country: 'Australia', city: 'Sydney', degrees: ['Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'Griffith University', country: 'Australia', city: 'Gold Coast & Brisbane', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: 1 },
  // New Zealand
  { name: 'University of Waikato', country: 'New Zealand', city: 'Hamilton & Tauranga', degrees: ['Foundation', 'Bachelor', 'Masters', 'Diploma'], video: '', featured: 1 },
  { name: 'University of Auckland', country: 'New Zealand', city: 'Auckland', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: 1 },
  // Cyprus
  { name: 'UCLan Cyprus (University of Central Lancashire)', country: 'Cyprus', city: 'Pyla, Larnaca', degrees: ['Foundation', 'Bachelor', 'Masters'], video: '', featured: 1 },
  // Malaysia
  { name: 'Asia Pacific University of Technology & Innovation (APU)', country: 'Malaysia', city: 'Kuala Lumpur', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'MAHSA University', country: 'Malaysia', city: 'Bandar Saujana Putra, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'SEGi University', country: 'Malaysia', city: 'Kota Damansara, Petaling Jaya', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'University of Cyberjaya', country: 'Malaysia', city: 'Cyberjaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 },
  { name: 'Lincoln University College', country: 'Malaysia', city: 'Petaling Jaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'], video: '', featured: 1 }
];

const COURSES = [
  {
    slug: 'ielts-standard',
    title: 'IELTS Standard',
    category: 'IELTS Preparation',
    level: 'Intermediate',
    duration: '32 Total Classes',
    schedule: 'Sun · Tue · Thu (5:00 PM – 6:30 PM)',
    price_label: 'BDT 14,500',
    fee_bdt: 14500,
    mentor_slug: 'ielts-lead',
    short_desc: 'Complete 4-module IELTS preparation with 32 total classes, 2 assessments, 2 workshops, 5 mock tests, and support till exam.',
    overview: 'IELTS Standard is designed for students targeting Band 6.5–7.5 across 32 structured total classes. You receive strategy-first live sessions, 2 assessments, 2 workshops, 5 full-length Computer-Delivered (CD) Mock Tests, and continuous support till exam.',
    benefits: [
      'Total Classes: 32',
      'Assessments: 2',
      'Workshops: 2',
      'Mock Tests: 5',
      'Support till exam'
    ],
    modules: [
      {
        title: 'Module 1: Listening & Reading Strategies',
        description: 'Master skimming, scanning, distractors, and True/False/Not Given logic.',
        lessons: [
          { title: 'IELTS Exam Format & Band Descriptor Breakdown', type: 'video', duration: 35, resource: '#resource-exam-format', summary: 'Understand exact scoring criteria across all 4 skills.' },
          { title: 'Listening Sections 1–4: Note & Map Completion', type: 'practice', duration: 45, resource: '#resource-listening-drill', summary: 'Catch paraphrasing, numbers, dates, and speaker switches.' },
          { title: 'Reading: True/False/Not Given & Matching Headings', type: 'reading', duration: 50, resource: '#resource-reading-tfng', summary: 'Eliminate common traps using evidence-based reading.' }
        ]
      },
      {
        title: 'Module 2: Academic Writing Mastery',
        description: 'Structure clear reports and persuasive essays for higher coherence scores.',
        lessons: [
          { title: 'Writing Task 1: Charts, Graphs & Process Diagrams', type: 'video', duration: 55, resource: '#resource-wt1', summary: 'Craft high-scoring overviews and accurate comparisons.' },
          { title: 'Writing Task 2: Opinion, Discussion & Problem-Solution', type: 'live', duration: 60, resource: '#resource-wt2', summary: 'Build PEEL paragraphs with natural academic linkers.' }
        ]
      },
      {
        title: 'Module 3: Speaking Confidence & Mock Readiness',
        description: 'Practice fluency, lexical resource, and pronunciation under exam timing.',
        lessons: [
          { title: 'Speaking Parts 1–3: Cue Card Storytelling', type: 'practice', duration: 40, resource: '#resource-speaking', summary: 'Extend answers naturally without memorizing scripts.' },
          { title: 'CD Mock Test Walkthrough & Time Management', type: 'video', duration: 45, resource: '#resource-cd-mock', summary: 'Simulate exact computer-delivered exam conditions.' }
        ]
      }
    ],
    assignments: [
      { title: 'Task 1 Graph Overview & Body Paragraph', instructions: 'Write a 150+ word Academic Task 1 summary comparing two countries by international student enrollment.', due_label: 'Week 3', max_score: 100 },
      { title: 'Task 2 Full Essay Submission', instructions: 'Write a 250+ word essay discussing whether universities should prioritize practical skills over theory.', due_label: 'Week 6', max_score: 100 }
    ]
  },
  {
    slug: 'ielts-premium',
    title: 'IELTS Premium',
    category: 'IELTS Preparation',
    level: 'Intensive · Band 7.5+ Target',
    duration: '48 Total Classes',
    schedule: 'Sat · Mon · Wed (6:30 PM – 8:30 PM)',
    price_label: 'BDT 18,500',
    fee_bdt: 18500,
    mentor_slug: 'ielts-lead',
    short_desc: 'Intensive IELTS coaching with 48 total classes, 4 assessments, 2 workshops, 10 mock tests, and support till exam.',
    overview: 'Built for ambitious applicants aiming for Band 7.5–8.5 and top scholarships in the UK, Canada, USA, and Europe. Includes 48 total classes, 4 assessments, 2 workshops, 10 full-length mock tests, and dedicated support till exam.',
    benefits: [
      'Total Classes: 48',
      'Assessments: 4',
      'Workshops: 2',
      'Mock Tests: 10',
      'Support till exam'
    ],
    modules: [
      {
        title: 'Module 1: Diagnostic & High-Band Strategy',
        description: 'Pinpoint weak areas and build a personalized Band 8.0 study plan.',
        lessons: [
          { title: 'Diagnostic Assessment & Error Pattern Audit', type: 'practice', duration: 60, resource: '#resource-diagnostic', summary: 'Map baseline band scores for all 4 modules.' },
          { title: 'Band 8.0 Listening Distractor & Accent Training', type: 'video', duration: 50, resource: '#resource-accents', summary: 'UK, Australian, and North American natural speech drills.' }
        ]
      },
      {
        title: 'Module 2: Precision Writing Lab',
        description: 'Upgrade grammar range, collocations, and logical progression.',
        lessons: [
          { title: 'Cohesion Without Clichés: Band 8+ Essay Architecture', type: 'live', duration: 65, resource: '#resource-cohesion', summary: 'Replace robotic linkers with natural referencing.' },
          { title: 'Complex Sentence Control & Lexical Precision', type: 'reading', duration: 45, resource: '#resource-lexical', summary: 'Eliminate recurring tense, article, and preposition slips.' }
        ]
      },
      {
        title: 'Module 3: Speaking Interviews & Full Simulation',
        description: 'Complete 1-to-1 speaking simulations and timed exam marathons.',
        lessons: [
          { title: 'Part 3 Abstract Discussion & Critical Framing', type: 'live', duration: 50, resource: '#resource-part3', summary: 'Defend viewpoints with examples and nuanced comparisons.' },
          { title: 'Final CD Mock Marathon Review Session', type: 'practice', duration: 60, resource: '#resource-final-mock', summary: 'Calibrate pacing and final exam-day checklist.' }
        ]
      }
    ],
    assignments: [
      { title: 'Band 8.0 Argumentative Essay Draft', instructions: 'Write a 280+ word Task 2 essay with clear thesis, two developed arguments, counter-perspective, and conclusion.', due_label: 'Week 4', max_score: 100 },
      { title: 'Recorded Speaking Cue Card Script & Reflection', instructions: 'Submit a 2-minute cue card outline plus 5 Part 3 follow-up answers using topic-specific vocabulary.', due_label: 'Week 8', max_score: 100 }
    ]
  },
  {
    slug: 'spoken-english',
    title: 'Spoken English',
    category: 'Fluency & Communication',
    level: 'Beginner to Upper-Intermediate',
    duration: '36 Total Classes',
    schedule: 'Sat · Mon · Wed (4:00 PM – 5:30 PM)',
    price_label: 'BDT 7,500',
    fee_bdt: 7500,
    mentor_slug: 'ielts-lead',
    short_desc: 'Overcome hesitation and build natural spoken fluency with 36 total classes, 4 workshops, and daily assessment and quiz.',
    overview: 'Focused entirely on real-world speaking confidence, pronunciation clarity, and spontaneous conversation. Features 36 total classes, 4 practical workshops, and daily assessment and quiz for steady progress.',
    benefits: [
      'Total Classes: 36',
      'Workshops: 4',
      'Daily Assessment and Quiz'
    ],
    modules: [
      {
        title: 'Module 1: Fluency Foundations',
        description: 'Think directly in English and stop translating sentence by sentence.',
        lessons: [
          { title: 'Confidence Reset & Everyday Sentence Builders', type: 'video', duration: 40, resource: '#resource-fluency', summary: 'Practical conversation starters and follow-up loops.' },
          { title: 'Pronunciation & Clear Consonant-Vowel Rhythm', type: 'practice', duration: 45, resource: '#resource-pronunciation', summary: 'Sound natural and easy to understand internationally.' }
        ]
      },
      {
        title: 'Module 2: Campus, Career & Visa Interviews',
        description: 'Speak clearly and persuasively in formal Q&A situations.',
        lessons: [
          { title: 'Structured Interview Answers (STAR & PPF Methods)', type: 'live', duration: 50, resource: '#resource-interviews', summary: 'Handle embassy and scholarship questions smoothly.' },
          { title: 'Group Discussion & Presentation Practice', type: 'practice', duration: 55, resource: '#resource-presentation', summary: 'Express opinions politely and lead discussions.' }
        ]
      }
    ],
    assignments: [
      { title: 'Self-Introduction & Study Goal Pitch', instructions: 'Submit a 150-word spoken script introducing your academic background and future study destination.', due_label: 'Week 2', max_score: 100 },
      { title: 'Mock Visa Interview Q&A Responses', instructions: 'Write clear spoken answers for 5 common student visa interview questions.', due_label: 'Week 6', max_score: 100 }
    ]
  },
  {
    slug: 'kids-english',
    title: "Kids' English",
    category: 'Foundation Program',
    level: 'Ages 6 – 13',
    duration: '10 Weeks (Interactive Batches)',
    schedule: 'Fri · Sat (3:30 PM – 5:00 PM)',
    price_label: 'BDT 6,500',
    fee_bdt: 6500,
    mentor_slug: 'admissions-head',
    short_desc: 'Fun, interactive English reading, phonics, vocabulary, and speaking program built specially for young learners.',
    overview: 'Designed to make English enjoyable and effortless from an early age. Through stories, role-play, phonics games, and guided reading, kids gain strong communication and classroom confidence.',
    benefits: [
      'Activity-based interactive classes with supportive mentors',
      'Phonics, reading comprehension & storytelling practice',
      'Confidence-building mini presentations and speaking games',
      'Monthly parent progress snapshot & feedback call'
    ],
    modules: [
      {
        title: 'Module 1: Phonics, Words & Reading Joy',
        description: 'Build strong pronunciation and everyday vocabulary through stories.',
        lessons: [
          { title: 'Sound Blending & Confident Reading Aloud', type: 'video', duration: 35, resource: '#resource-phonics', summary: 'Read short illustrated passages smoothly.' },
          { title: 'Picture Storytelling & Everyday Phrases', type: 'practice', duration: 40, resource: '#resource-stories', summary: 'Form complete sentences describing daily life.' }
        ]
      },
      {
        title: 'Module 2: Creative Speaking & Mini Grammar',
        description: 'Use natural grammar inside fun conversations and short paragraphs.',
        lessons: [
          { title: 'Show & Tell Speaking Workshop', type: 'live', duration: 40, resource: '#resource-show-tell', summary: 'Speak comfortably for 60 seconds in front of peers.' },
          { title: 'Simple Sentences, Questions & Writing Fun', type: 'reading', duration: 35, resource: '#resource-kids-writing', summary: 'Write a cheerful 6-sentence story about your hobby.' }
        ]
      }
    ],
    assignments: [
      { title: 'My Favorite Hobby Paragraph', instructions: 'Write 6–8 simple sentences describing a hobby or favorite book.', due_label: 'Week 4', max_score: 100 },
      { title: 'Mini Story Retelling Notes', instructions: 'Summarize a short story in 5 clear bullet points using new vocabulary words.', due_label: 'Week 8', max_score: 100 }
    ]
  },
  {
    slug: 'advanced-writing',
    title: 'Advanced Writing',
    category: 'Academic & Exam Writing',
    level: 'Upper-Intermediate to Advanced',
    duration: '6 Weeks (18 Writing Labs)',
    schedule: 'Sun · Tue · Thu (7:00 PM – 8:30 PM)',
    price_label: 'BDT 9,000',
    fee_bdt: 9000,
    mentor_slug: 'admissions-head',
    short_desc: 'Master IELTS Task 1 & 2, university SOPs, scholarship essays, and structured academic argumentation.',
    overview: 'A focused writing intensive for students stuck at Band 6.0–6.5 in Writing or preparing university Statements of Purpose (SOP). Every session breaks down real high-band samples and gives line-by-line editing feedback.',
    benefits: [
      'Line-by-line editing on 8 essays and academic reports',
      'Dedicated Statement of Purpose (SOP) & scholarship letter clinic',
      'Advanced coherence, tone, and lexical precision drills',
      'Side-by-side comparison of Band 6.0 vs Band 8.0 writing samples'
    ],
    modules: [
      {
        title: 'Module 1: Argument Depth & Structure',
        description: 'Move beyond generic ideas to sharp, evidence-backed reasoning.',
        lessons: [
          { title: 'Topic Analysis, Thesis Framing & Idea Generation', type: 'video', duration: 45, resource: '#resource-thesis', summary: 'Avoid off-topic arguments and plan essays in 5 minutes.' },
          { title: 'Paragraph Coherence & Logical Signposting', type: 'reading', duration: 45, resource: '#resource-paragraph', summary: 'Connect claims, explanations, and examples smoothly.' }
        ]
      },
      {
        title: 'Module 2: SOPs & Academic Polishing',
        description: 'Write compelling admissions narratives that stand out to committees.',
        lessons: [
          { title: 'Crafting a Winning Study Abroad SOP', type: 'live', duration: 55, resource: '#resource-sop', summary: 'Highlight academic fit, career goals, and motivation clearly.' },
          { title: 'Editing Workshop: Concision & Academic Tone', type: 'practice', duration: 45, resource: '#resource-editing', summary: 'Cut filler words and elevate sentence variety.' }
        ]
      }
    ],
    assignments: [
      { title: 'Problem-Solution Essay (270+ words)', instructions: 'Analyze urban traffic congestion and propose two realistic long-term solutions.', due_label: 'Week 3', max_score: 100 },
      { title: 'Personal Statement / SOP First Draft', instructions: 'Write a 400+ word SOP draft tailored to your target university and degree.', due_label: 'Week 6', max_score: 100 }
    ]
  },
  {
    slug: 'grammar-basic-writing',
    title: 'Grammar & Basic Writing',
    category: 'Foundation Program',
    level: 'Beginner to Intermediate',
    duration: '6 Weeks (18 Guided Lessons)',
    schedule: 'Sun · Tue · Thu (3:30 PM – 5:00 PM)',
    price_label: 'BDT 5,500',
    fee_bdt: 5500,
    mentor_slug: 'visa-specialist',
    short_desc: 'Build rock-solid English sentence structure, tenses, articles, and accurate paragraph writing before IELTS.',
    overview: 'The ideal launchpad before joining IELTS Standard or Spoken English. Master essential grammar visually—without boring rote rules—and turn knowledge straight into clean, accurate written sentences.',
    benefits: [
      'Practical grammar focused strictly on writing & speaking accuracy',
      'Weekly error-correction drills targeting common learner mistakes',
      'Step-by-step transition from simple sentences to structured paragraphs',
      'Direct readiness pathway into IELTS Standard batch'
    ],
    modules: [
      {
        title: 'Module 1: Core Tenses & Sentence Blueprints',
        description: 'Write grammatically correct simple and compound sentences every time.',
        lessons: [
          { title: 'Subject-Verb Agreement & Essential Tenses', type: 'video', duration: 40, resource: '#resource-tenses', summary: 'Choose the right tense cleanly in past, present, and future contexts.' },
          { title: 'Articles, Prepositions & Modifiers Made Simple', type: 'reading', duration: 40, resource: '#resource-articles', summary: 'Eliminate the top 10 daily grammar mistakes.' }
        ]
      },
      {
        title: 'Module 2: Complex Sentences & Clear Paragraphs',
        description: 'Combine ideas smoothly and write concise, error-free paragraphs.',
        lessons: [
          { title: 'Conjunctions, Relative Clauses & Punctuation', type: 'live', duration: 45, resource: '#resource-clauses', summary: 'Add sentence variety with correct comma usage.' },
          { title: 'Writing Clean 120-Word Opinion Paragraphs', type: 'practice', duration: 45, resource: '#resource-basic-para', summary: 'Structure a topic sentence, supporting detail, and conclusion.' }
        ]
      }
    ],
    assignments: [
      { title: 'Tense & Article Correction Sheet', instructions: 'Rewrite a 10-sentence paragraph correcting verb tense, agreement, and article mistakes.', due_label: 'Week 2', max_score: 100 },
      { title: 'Structured Opinion Paragraph (120+ words)', instructions: 'Write a clear paragraph explaining why learning English opens global opportunities.', due_label: 'Week 5', max_score: 100 }
    ]
  }
];

const MOCK_TESTS = [
  {
    slug: 'free-listening-mock',
    test_type: 'listening',
    title: 'Listening Mock Test',
    subtitle: 'CD Format · Campus Orientation & Academic Briefing',
    description: 'Practice realistic IELTS Listening comprehension with transcript-based audio cues, note-taking prompts, and instant skill-wise performance analysis.',
    duration_minutes: 15,
    total_questions: 8,
    instructions: [
      'Read the briefing transcript excerpt carefully as your audio prompt before answering.',
      'Select the single best answer for each of the 8 questions.',
      'Watch out for distractor dates, room numbers, and changed plans.',
      'Once you submit, your score, estimated band, and performance analysis are automatically saved to your Student Dashboard.'
    ],
    context_title: 'Audio Transcript Preview — International Student Orientation & Study Lab Briefing',
    context_text:
      'Coordinator: Welcome everyone to the EduMigration Pre-Departure & Campus Orientation briefing. Today we will cover three key updates for incoming international students. First, the Computer-Delivered (CD) Mock Test lab has moved from Room 204 to the third-floor Digital Center in Room 312 starting Monday, and morning sessions now begin at 9:30 AM instead of 9:00 AM. Second, scholarship verification interviews for UK and Canada applicants will run from October 14 to October 18. Please bring your original academic transcripts, passport copy, and one signed copy of your Statement of Purpose — bank statements are only needed later during visa lodgment. Third, the airport pickup team requests that students email their final flight itinerary at least 72 hours before departure. For students needing accommodation assistance, the partner hostel deposit of £350 is refundable if canceled at least two weeks before arrival.',
    questions: [
      {
        section: 'Section 1 — Campus Logistics',
        prompt: 'Where has the Computer-Delivered (CD) Mock Test lab been relocated?',
        options: ['Room 204, Second Floor', 'Room 312, Digital Center', 'Room 108, Main Hall', 'Room 410, Library Wing'],
        correct: 'Room 312, Digital Center',
        explanation: 'The coordinator clearly states the lab moved from Room 204 to the third-floor Digital Center in Room 312.',
        skill: 'Detail Extraction'
      },
      {
        section: 'Section 1 — Campus Logistics',
        prompt: 'What time do the morning lab sessions now begin?',
        options: ['8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM'],
        correct: '9:30 AM',
        explanation: 'Sessions changed from 9:00 AM to 9:30 AM — a classic IELTS distractor update.',
        skill: 'Distractor Handling'
      },
      {
        section: 'Section 2 — Scholarship Briefing',
        prompt: 'Which dates are allocated for UK and Canada scholarship verification interviews?',
        options: ['October 10–14', 'October 14–18', 'October 18–22', 'October 20–24'],
        correct: 'October 14–18',
        explanation: 'Interviews run specifically from October 14 to October 18.',
        skill: 'Number & Date Accuracy'
      },
      {
        section: 'Section 2 — Scholarship Briefing',
        prompt: 'Which document is NOT required during the scholarship verification interview?',
        options: ['Original academic transcripts', 'Passport copy', 'Signed Statement of Purpose', 'Bank statement'],
        correct: 'Bank statement',
        explanation: 'Bank statements are only required later during visa lodgment.',
        skill: 'Inference & Exceptions'
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'How far in advance must students email their final flight itinerary for airport pickup?',
        options: ['24 hours', '48 hours', '72 hours', '7 days'],
        correct: '72 hours',
        explanation: 'Students must email their itinerary at least 72 hours before departure.',
        skill: 'Number & Date Accuracy'
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'How much is the partner hostel deposit mentioned by the coordinator?',
        options: ['£250', '£300', '£350', '£450'],
        correct: '£350',
        explanation: 'The partner hostel deposit is stated as £350.',
        skill: 'Detail Extraction'
      },
      {
        section: 'Section 3 — Arrival & Support',
        prompt: 'Under what condition is the hostel deposit refundable?',
        options: ['If canceled within 24 hours of booking', 'If canceled at least two weeks before arrival', 'If the student changes degree program', 'It is non-refundable under all circumstances'],
        correct: 'If canceled at least two weeks before arrival',
        explanation: 'The deposit is refundable only if canceled at least two weeks before arrival.',
        skill: 'Condition Recognition'
      },
      {
        section: 'Section 4 — Main Idea',
        prompt: 'What is the overall purpose of the coordinator’s briefing?',
        options: ['To announce final exam grades', 'To explain updated orientation, interview, and arrival steps', 'To introduce new course tuition fees', 'To cancel the autumn intake'],
        correct: 'To explain updated orientation, interview, and arrival steps',
        explanation: 'The speaker organizes three updates: CD mock lab logistics, scholarship verification, and arrival/hostel support.',
        skill: 'Main Idea'
      }
    ]
  },
  {
    slug: 'free-reading-mock',
    test_type: 'reading',
    title: 'Reading Mock Test',
    subtitle: 'Academic Passage · Digital Learning & Global Mobility',
    description: 'Test your skimming, scanning, True/False/Not Given reasoning, and vocabulary-in-context on an IELTS Academic style reading passage.',
    duration_minutes: 20,
    total_questions: 8,
    instructions: [
      'Read the academic passage carefully before answering.',
      'For True / False / Not Given items, base your answer strictly on what the passage states.',
      'Manage your time evenly across all 8 questions.',
      'Submit to unlock instant explanations, estimated Reading band, and dashboard history.'
    ],
    context_title: 'Academic Passage — Reimagining University Preparation in a Connected Era',
    context_text:
      'Over the past decade, the pathway to international higher education has shifted dramatically. Previously, prospective students relied heavily on printed brochures, infrequent education fairs, and generic group lectures. Today, digital platforms combine adaptive language diagnostics with transparent admission tracking, enabling applicants from emerging regions to compete on a far more level playing field. Recent studies from three Southeast Asian education hubs indicate that students who complete timed computer-delivered mock tests at least six times prior to their official exam report markedly lower test anxiety and achieve, on average, 0.5 to 1.0 band higher in Reading and Listening than peers who study solely from paper textbooks. Yet educators caution that technology alone cannot replace structured mentorship. While automated scoring excels at flagging objective errors such as spelling slips or missed keywords, nuanced feedback on argument coherence, cultural register, and interview presence still depends on experienced human instructors. Consequently, the most effective preparation centers now adopt a blended model: data-driven practice labs paired with personalized counseling that guides students from initial proficiency assessment through scholarship matching and visa compliance.',
    questions: [
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'Printed brochures and education fairs were the only sources used by students in the past.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'FALSE',
        explanation: 'The passage says students "relied heavily on" them, not that they were the "only" sources.',
        skill: 'True/False/Not Given'
      },
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'Completing at least six timed computer-delivered mock tests is associated with reduced exam anxiety.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'TRUE',
        explanation: 'The text directly reports markedly lower test anxiety for students completing six or more timed CD mock tests.',
        skill: 'True/False/Not Given'
      },
      {
        section: 'Questions 1–3 — True / False / Not Given',
        prompt: 'All students in the Southeast Asian studies received full government scholarships.',
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correct: 'NOT GIVEN',
        explanation: 'Scholarship matching is mentioned later, but the passage never states study participants received full government scholarships.',
        skill: 'True/False/Not Given'
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'What average band advantage did frequent CD mock test takers achieve in Reading and Listening?',
        options: ['0.25 band higher', '0.5 to 1.0 band higher', '1.5 to 2.0 bands higher', 'No measurable difference'],
        correct: '0.5 to 1.0 band higher',
        explanation: 'The passage explicitly states "on average, 0.5 to 1.0 band higher in Reading and Listening."',
        skill: 'Scanning for Detail'
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'In which area does automated scoring still fall short compared with human mentors?',
        options: ['Counting missed keywords', 'Detecting spelling slips', 'Evaluating argument coherence and register', 'Measuring typing speed'],
        correct: 'Evaluating argument coherence and register',
        explanation: 'Nuanced feedback on argument coherence, cultural register, and interview presence still depends on human instructors.',
        skill: 'Inference'
      },
      {
        section: 'Questions 4–6 — Detail & Inference',
        prompt: 'What does the author mean by a "blended model" in the final sentence?',
        options: ['Mixing undergraduate and postgraduate classes', 'Combining digital practice labs with personalized human counseling', 'Offering only weekend online seminars', 'Replacing visas with remote degrees'],
        correct: 'Combining digital practice labs with personalized human counseling',
        explanation: 'The final sentence explicitly defines it: data-driven practice labs paired with personalized counseling.',
        skill: 'Vocabulary & Reference'
      },
      {
        section: 'Questions 7–8 — Vocabulary & Main Idea',
        prompt: 'Which word is closest in meaning to "markedly" as used in the passage?',
        options: ['Barely', 'Significantly', 'Accidentally', 'Temporarily'],
        correct: 'Significantly',
        explanation: '"Markedly lower test anxiety" means noticeably or significantly lower test anxiety.',
        skill: 'Vocabulary in Context'
      },
      {
        section: 'Questions 7–8 — Vocabulary & Main Idea',
        prompt: 'Which title best summarizes the entire passage?',
        options: ['Why Paper Textbooks Should Be Banned', 'The Hidden Costs of Studying Abroad', 'How Digital Practice and Human Mentoring Transform Exam Prep', 'A History of University Campus Architecture'],
        correct: 'How Digital Practice and Human Mentoring Transform Exam Prep',
        explanation: 'The passage balances the benefits of CD mock technology with the essential role of human mentorship.',
        skill: 'Main Idea'
      }
    ]
  },
  {
    slug: 'free-writing-mock',
    test_type: 'writing',
    title: 'Writing Mock Test',
    subtitle: 'Academic Task 2 · Essay Assessment & Rubric Analysis',
    description: 'Write a structured IELTS Task 2 response and receive instant automated analysis on word count, coherence, vocabulary richness, structure, and estimated Band score.',
    duration_minutes: 40,
    total_questions: 1,
    instructions: [
      'Write at least 250 words for a realistic Task 2 evaluation (minimum 60 words to submit).',
      'Organize your essay clearly into Introduction, Body Paragraph 1, Body Paragraph 2, and Conclusion.',
      'Use natural cohesive devices (however, furthermore, consequently, for instance).',
      'Your essay, rubric breakdown, and estimated band score are automatically saved to your Student Dashboard.'
    ],
    context_title: 'IELTS Academic Writing — Task 2 Prompt',
    context_text:
      'In many countries, an increasing number of students choose to pursue higher education abroad rather than studying at local universities. Do the advantages of studying abroad outweigh the disadvantages? Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
    questions: []
  }
];

async function seedDatabase(closeAfter = false) {
  await withTransaction(async (db) => {
    // Countries
    for (let idx = 0; idx < COUNTRIES.length; idx++) {
      const c = COUNTRIES[idx];
      const existing = await queryOne(db, 'SELECT id FROM countries WHERE code = ?', [c.code]);
      if (!existing) {
        await run(
          db,
          `INSERT INTO countries (code, name, iso, flag, sort_order) VALUES (?, ?, ?, ?, ?)`,
          [c.code, c.name, c.iso, c.flag, idx + 1],
          false
        );
      }
    }

    // Services
    for (let idx = 0; idx < SERVICES.length; idx++) {
      const s = SERVICES[idx];
      const existing = await queryOne(db, 'SELECT id FROM services WHERE label = ?', [s]);
      if (!existing) {
        await run(
          db,
          `INSERT INTO services (label, sort_order) VALUES (?, ?)`,
          [s, idx + 1],
          false
        );
      }
    }

    // Mentors
    const mentorIds = {};
    for (let idx = 0; idx < MENTORS.length; idx++) {
      const m = MENTORS[idx];
      let row = await queryOne(db, 'SELECT id FROM mentors WHERE slug = ?', [m.slug]);
      if (!row) {
        const res = await run(
          db,
          `INSERT INTO mentors (slug, name, role, specialty, experience, bio, initials, avatar_color, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [m.slug, m.name, m.role, m.specialty, m.experience, m.bio, m.initials, m.avatar_color, idx + 1],
          false
        );
        row = { id: res.lastInsertRowid };
      }
      if (row && row.id) mentorIds[m.slug] = row.id;
    }

    // IELTS Success Stories
    for (let idx = 0; idx < IELTS_STORIES.length; idx++) {
      const s = IELTS_STORIES[idx];
      const existing = await queryOne(db, 'SELECT id FROM ielts_stories WHERE name = ?', [s.name]);
      if (!existing) {
        await run(
          db,
          `INSERT INTO ielts_stories (initials, name, band, track, course, badge, quote, img_url, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [s.initials, s.name, s.band, s.track, s.course, s.badge, s.quote, s.img_url, idx + 1],
          false
        );
      }
    }

    // Visa Success Stories
    for (let idx = 0; idx < VISA_STORIES.length; idx++) {
      const v = VISA_STORIES[idx];
      const existingVisa = await queryOne(db, 'SELECT id FROM visa_stories WHERE name = ?', [v.name]);
      if (!existingVisa) {
        await run(
          db,
          `INSERT INTO visa_stories (initials, name, country, uni, degree, year, badge, quote, img_url, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [v.initials, v.name, v.country, v.uni, v.degree, v.year, v.badge, v.quote, v.img_url, idx + 1],
          false
        );
      } else {
        await run(
          db,
          `UPDATE visa_stories SET country = ?, uni = ?, degree = ?, year = ?, badge = ?, quote = ?, img_url = ?, sort_order = ? WHERE name = ?`,
          [v.country, v.uni, v.degree, v.year, v.badge, v.quote, v.img_url, idx + 1, v.name],
          false
        );
      }
    }

    // Student Reviews
    const reviewNames = STUDENT_REVIEWS.map((r) => r.name);
    if (reviewNames.length > 0) {
      const revPlaceholders = reviewNames.map(() => '?').join(', ');
      await run(db, `DELETE FROM student_reviews WHERE name NOT IN (${revPlaceholders})`, reviewNames, false);
    }
    for (let idx = 0; idx < STUDENT_REVIEWS.length; idx++) {
      const r = STUDENT_REVIEWS[idx];
      const existingRev = await queryOne(db, 'SELECT id FROM student_reviews WHERE name = ?', [r.name]);
      if (!existingRev) {
        await run(
          db,
          `INSERT INTO student_reviews (name, \`desc\`, url, sort_order) VALUES (?, ?, ?, ?)`,
          [r.name, r.desc, r.url, idx + 1],
          false
        );
      } else {
        await run(
          db,
          `UPDATE student_reviews SET \`desc\` = ?, url = ?, sort_order = ? WHERE name = ?`,
          [r.desc, r.url, idx + 1, r.name],
          false
        );
      }
    }

    // Universities
    const uniNames = UNIVERSITIES.map((u) => u.name);
    if (uniNames.length > 0) {
      const placeholders = uniNames.map(() => '?').join(', ');
      await run(db, `DELETE FROM universities WHERE name NOT IN (${placeholders})`, uniNames, false);
    }
    for (let idx = 0; idx < UNIVERSITIES.length; idx++) {
      const u = UNIVERSITIES[idx];
      const existingUni = await queryOne(db, 'SELECT id FROM universities WHERE name = ?', [u.name]);
      if (!existingUni) {
        await run(
          db,
          `INSERT INTO universities (name, country, city, degrees_json, video_url, is_featured, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [u.name, u.country, u.city, JSON.stringify(u.degrees), u.video || '', u.featured ? 1 : 0, idx + 1],
          false
        );
      } else {
        await run(
          db,
          `UPDATE universities
           SET country = ?, city = ?, degrees_json = ?, video_url = ?, is_featured = ?, sort_order = ?
           WHERE id = ?`,
          [u.country, u.city, JSON.stringify(u.degrees), u.video || '', u.featured ? 1 : 0, idx + 1, existingUni.id],
          false
        );
      }
    }

    // Courses, Modules, Lessons, Assignments
    for (let cIdx = 0; cIdx < COURSES.length; cIdx++) {
      const c = COURSES[cIdx];
      let existing = await queryOne(db, 'SELECT id FROM courses WHERE slug = ?', [c.slug]);
      if (!existing) {
        const res = await run(
          db,
          `INSERT INTO courses (slug, title, category, level, duration, schedule, price_label, fee_bdt, short_desc, overview, benefits_json, mentor_id, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.slug, c.title, c.category, c.level, c.duration, c.schedule,
            c.price_label, c.fee_bdt, c.short_desc, c.overview,
            JSON.stringify(c.benefits), mentorIds[c.mentor_slug] || null, cIdx + 1
          ],
          false
        );
        existing = { id: res.lastInsertRowid };
      } else {
        await run(
          db,
          `UPDATE courses
           SET title = ?, category = ?, level = ?, duration = ?, schedule = ?,
               price_label = ?, fee_bdt = ?, short_desc = ?, overview = ?,
               benefits_json = ?, mentor_id = ?, sort_order = ?
           WHERE id = ?`,
          [
            c.title, c.category, c.level, c.duration, c.schedule,
            c.price_label, c.fee_bdt, c.short_desc, c.overview,
            JSON.stringify(c.benefits), mentorIds[c.mentor_slug] || null, cIdx + 1,
            existing.id
          ],
          false
        );
      }

      const courseId = existing.id;
      const modCount = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM course_modules WHERE course_id = ?', [courseId]);
      if (!modCount || Number(modCount.cnt) === 0) {
        let firstModuleId = null;
        for (let mIdx = 0; mIdx < c.modules.length; mIdx++) {
          const mod = c.modules[mIdx];
          const modRes = await run(
            db,
            `INSERT INTO course_modules (course_id, title, description, sort_order) VALUES (?, ?, ?, ?)`,
            [courseId, mod.title, mod.description, mIdx + 1],
            false
          );
          if (!firstModuleId) firstModuleId = modRes.lastInsertRowid;
          for (let lIdx = 0; lIdx < mod.lessons.length; lIdx++) {
            const les = mod.lessons[lIdx];
            await run(
              db,
              `INSERT INTO course_lessons (module_id, course_id, title, lesson_type, duration_min, resource_url, summary, sort_order)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [modRes.lastInsertRowid, courseId, les.title, les.type, les.duration, les.resource, les.summary, lIdx + 1],
              false
            );
          }
        }

        for (let aIdx = 0; aIdx < c.assignments.length; aIdx++) {
          const asg = c.assignments[aIdx];
          await run(
            db,
            `INSERT INTO course_assignments (course_id, module_id, title, instructions, due_label, max_score, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [courseId, firstModuleId, asg.title, asg.instructions, asg.due_label, asg.max_score, aIdx + 1],
            false
          );
        }
      }
    }

    // Mock Tests & Questions
    for (let tIdx = 0; tIdx < MOCK_TESTS.length; tIdx++) {
      const mt = MOCK_TESTS[tIdx];
      let existing = await queryOne(db, 'SELECT id FROM mock_tests WHERE test_type = ?', [mt.test_type]);
      if (!existing) {
        const res = await run(
          db,
          `INSERT INTO mock_tests (slug, test_type, title, subtitle, description, duration_minutes, total_questions, instructions_json, context_title, context_text, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            mt.slug, mt.test_type, mt.title, mt.subtitle, mt.description,
            mt.duration_minutes, mt.total_questions, JSON.stringify(mt.instructions),
            mt.context_title, mt.context_text, tIdx + 1
          ],
          false
        );
        existing = { id: res.lastInsertRowid };
      }

      const testId = existing.id;
      const qCount = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM mock_test_questions WHERE mock_test_id = ?', [testId]);
      if ((!qCount || Number(qCount.cnt) === 0) && mt.questions.length > 0) {
        for (let qIdx = 0; qIdx < mt.questions.length; qIdx++) {
          const q = mt.questions[qIdx];
          await run(
            db,
            `INSERT INTO mock_test_questions (mock_test_id, section_label, prompt, options_json, correct_answer, explanation, skill_tag, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              testId, q.section, q.prompt, JSON.stringify(q.options),
              q.correct, q.explanation, q.skill, qIdx + 1
            ],
            false
          );
        }
      }
    }
  });

  if (closeAfter) {
    console.log('✅ EduMigration database seeded successfully!');
  }
}

if (require.main === module) {
  seedDatabase(true).catch((err) => {
    console.error('❌ Failed to seed database:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
