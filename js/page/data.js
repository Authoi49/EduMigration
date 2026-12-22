    const EDU_DATA = {
      countries: [
        { code: 'USA', name: 'USA', iso: 'us', flag: '🇺🇸' },
        { code: 'UK', name: 'UK', iso: 'gb', flag: '🇬🇧' },
        { code: 'Canada', name: 'Canada', iso: 'ca', flag: '🇨🇦' },
        { code: 'Austria', name: 'Austria', iso: 'at', flag: '🇦🇹' },
        { code: 'New Zealand', name: 'New Zealand', iso: 'nz', flag: '🇳🇿' },
        { code: 'Malta', name: 'Malta', iso: 'mt', flag: '🇲🇹' },
        { code: 'Cyprus', name: 'Cyprus', iso: 'cy', flag: '🇨🇾' },
        { code: 'Europe', name: 'Europe', iso: 'eu', flag: '🇪🇺' },
        { code: 'Malaysia', name: 'Malaysia', iso: 'my', flag: '🇲🇾' },
        { code: 'South Korea', name: 'South Korea', iso: 'kr', flag: '🇰🇷' }
      ],
      services: [
        'Scholarship Available', 'Visa Assistance', 'Personalized Counseling',
        'IELTS', 'PTE', 'Spoken & Grammar', 'Advanced Writing',
        'CD Mock Test', 'Lab Facilities', 'Zero Hidden Fees',
        'Offer Letter Fast-Track', 'SOP Support'
      ],
      ieltsSuccessList: [
        { initials: 'TO', name: 'Tasnim Tabassum Oishi', band: '8.5', track: 'IELTS Academic · 2026', course: 'IELTS Premium', badge: 'CD Mock Test Series', quote: 'I received international-standard mock test mentoring at EduMigration.', img: 'https://placehold.co/240x160/0F3D75/FFFFFF?text=IELTS+Reel' },
        { initials: 'SH', name: 'Sabbir Hossain', band: '7.5', track: 'IELTS Academic · 2026', course: 'Spoken & Grammar · Fast Track', badge: 'Spoken & Grammar · Fast Track', quote: 'I used to hesitate speaking English, but 1-to-1 speaking practice gave me real confidence.', img: 'https://placehold.co/240x160/0D9488/FFFFFF?text=IELTS+Reel' },
        { initials: 'NN', name: 'Nusrat Nipa', band: '7.5', track: 'IELTS Academic · 2026', course: 'Advanced Writing', badge: 'Writing Task 1 & 2', quote: 'Focused feedback on Writing Task 1 & 2 helped me achieve my target score in weeks.', img: 'https://placehold.co/240x160/0B2D59/FFFFFF?text=IELTS+Reel' },
        { initials: 'JF', name: 'Jannatul Ferdous', band: '7.0', track: 'IELTS Academic · 2026', course: 'Full CD Mock Test Series', badge: 'Full CD Mock Test Series', quote: 'Taking 10 full mock tests before exam day completely removed my nervousness.', img: 'https://placehold.co/240x160/0A70D6/FFFFFF?text=IELTS+Reel' }
      ],
      visaSuccessList: [
        { initials: 'AR', name: 'Arisha Hossain Rakhi', country: 'UK', uni: 'University of Greenwich', degree: 'BBA (Hons)', year: '2026', badge: 'Fast-Track Offer · Scholarship', quote: 'From documentation to visa approval, EduMigration stood beside me at every single step.', img: 'https://placehold.co/260x170/0B4782/FFFFFF?text=EduMigration' },
        { initials: 'NM', name: 'Nusrat Jahan Mim', country: 'South Korea', uni: 'Korea University', degree: 'Bachelor of Business Administration', year: '2026', badge: 'Global Korea Partner', quote: 'No hidden costs and timely updates at every step — thanks to the EduMigration team!', img: 'https://placehold.co/260x170/0F3D75/FFFFFF?text=Korea+Uni' },
        { initials: 'AC', name: 'Anoy Chowdhury', country: 'Malaysia', uni: 'Asia Pacific University (APU)', degree: 'BSc Software Engineering', year: '2026', badge: '25% Merit Scholarship', quote: 'Received my offer letter in just 12 days along with a fast-track student visa.', img: 'https://placehold.co/260x170/0A70D6/FFFFFF?text=APU+Campus' },
        { initials: 'TA', name: 'Tahsan Ahmed', country: 'Canada', uni: 'Seneca Polytechnic', degree: 'BSc Computer Science', year: '2026', badge: 'SOP Support · Merit Bursary', quote: 'Everything from my scholarship application to pre-departure planning was seamless.', img: 'https://placehold.co/260x170/059669/FFFFFF?text=Canada+Visa' }
      ],
      mentors: [
        { name: 'Senior IELTS Instructor', role: 'IELTS & Spoken English Lead', bio: 'Specializes in Academic Writing, Speaking fluency, and CD Mock Test evaluation.' },
        { name: 'Head of Global Admissions', role: 'International Admission Advisor', bio: 'Guides students through university shortlisting, SOP support, and scholarship applications.' },
        { name: 'Visa Compliance Specialist', role: 'Student Visa & Pre-Departure', bio: 'Handles transparent documentation, fast-track offer letters, and airport pickup planning.' }
      ],
      studentReviews: [
        { name: 'University of Malaya (UM)', desc: 'Student experience & visa approval journey.', url: 'https://youtu.be/2tlXQHKGmJc' },
        { name: 'IIUM Campus Shorts', desc: 'Quick look at campus life and student admission.', url: 'https://youtube.com/shorts/-XrkEkT-h4E' },
        { name: 'Universiti Kebangsaan Malaysia (UKM)', desc: 'Admission and offer letter process overview.', url: 'https://youtu.be/bWNLv-GflX8' },
        { name: 'Universiti Putra Malaysia (UPM)', desc: 'Student review and arrival story.', url: 'https://youtu.be/baA6IAFOXYw' }
      ],
      universities: [
        { name: 'University of Malaya (UM)', country: 'Malaysia', city: 'Kuala Lumpur', degrees: ['Foundation', 'Bachelor', 'Masters'], video: 'https://youtu.be/2tlXQHKGmJc' },
        { name: 'International Islamic University Malaysia (IIUM)', country: 'Malaysia', city: 'Gombak', degrees: ['Foundation', 'Bachelor', 'Masters'], video: 'https://youtube.com/shorts/-XrkEkT-h4E' },
        { name: 'Universiti Kebangsaan Malaysia (UKM)', country: 'Malaysia', city: 'Bangi', degrees: ['Bachelor', 'Masters'], video: 'https://youtu.be/bWNLv-GflX8' },
        { name: 'Universiti Putra Malaysia (UPM)', country: 'Malaysia', city: 'Serdang', degrees: ['Bachelor', 'Masters'], video: 'https://youtu.be/baA6IAFOXYw' },
        { name: "Taylor's University", country: 'Malaysia', city: 'Subang Jaya', degrees: ['Foundation', 'Bachelor', 'Masters', 'Diploma'] },
        { name: 'Asia Pacific University (APU)', country: 'Malaysia', city: 'Kuala Lumpur', degrees: ['Foundation', 'Bachelor', 'Masters', 'Diploma'] },
        { name: 'University of Hertfordshire', country: 'UK', city: 'Hatfield', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        { name: 'Seneca Polytechnic', country: 'Canada', city: 'Toronto', degrees: ['Diploma', 'Bachelor'] },
        { name: 'Arizona State University', country: 'USA', city: 'Tempe', degrees: ['Bachelor', 'Masters'] },
        { name: 'University of Auckland', country: 'New Zealand', city: 'Auckland', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        { name: 'University of Malta', country: 'Malta', city: 'Msida', degrees: ['Bachelor', 'Masters'] },
        { name: 'Sejong University', country: 'South Korea', city: 'Seoul', degrees: ['Bachelor', 'Masters'] }
      ]
    };

