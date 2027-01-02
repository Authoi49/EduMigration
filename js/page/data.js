    const EDU_DATA = {
      countries: [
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
        { initials: 'AC', name: 'Anoy Chowdhury', country: 'Malaysia', uni: 'Asia Pacific University of Technology & Innovation (APU)', degree: 'BSc Software Engineering', year: '2026', badge: '25% Merit Scholarship', quote: 'Received my offer letter in just 12 days along with a fast-track student visa.', img: 'https://placehold.co/260x170/0A70D6/FFFFFF?text=APU+Campus' },
        { initials: 'TA', name: 'Tahsan Ahmed', country: 'Canada', uni: 'Algoma University', degree: 'BSc Computer Science', year: '2026', badge: 'SOP Support · Merit Bursary', quote: 'Everything from my scholarship application to pre-departure planning was seamless.', img: 'https://placehold.co/260x170/059669/FFFFFF?text=Canada+Visa' }
      ],
      mentors: [
        { name: 'Senior IELTS Instructor', role: 'IELTS & Spoken English Lead', bio: 'Specializes in Academic Writing, Speaking fluency, and CD Mock Test evaluation.' },
        { name: 'Head of Global Admissions', role: 'International Admission Advisor', bio: 'Guides students through university shortlisting, SOP support, and scholarship applications.' },
        { name: 'Visa Compliance Specialist', role: 'Student Visa & Pre-Departure', bio: 'Handles transparent documentation, fast-track offer letters, and airport pickup planning.' }
      ],
      studentReviews: [
        { name: 'Asia Pacific University of Technology & Innovation (APU)', desc: 'Student experience & visa approval journey.', url: 'https://youtu.be/2tlXQHKGmJc' },
        { name: 'MAHSA University', desc: 'Quick look at campus life and student admission.', url: 'https://youtube.com/shorts/-XrkEkT-h4E' },
        { name: 'SEGi University', desc: 'Admission and offer letter process overview.', url: 'https://youtu.be/bWNLv-GflX8' },
        { name: 'University of Cyberjaya', desc: 'Student review and arrival story.', url: 'https://youtu.be/baA6IAFOXYw' }
      ],
      universities: [
        // UK
        { name: 'University of Greenwich', country: 'UK', city: 'London', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        { name: 'University of Hertfordshire', country: 'UK', city: 'Hatfield', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        { name: 'The University of Law', country: 'UK', city: 'London & Multi-Campus', degrees: ['Bachelor', 'Masters', 'Diploma'] },
        // USA
        { name: 'Westcliff University', country: 'USA', city: 'Irvine, California', degrees: ['Bachelor', 'Masters'] },
        { name: 'Southern New Hampshire University', country: 'USA', city: 'Manchester, New Hampshire', degrees: ['Bachelor', 'Masters'] },
        { name: 'Texas State University', country: 'USA', city: 'San Marcos, Texas', degrees: ['Bachelor', 'Masters'] },
        { name: 'California State University, Sacramento', country: 'USA', city: 'Sacramento, California', degrees: ['Bachelor', 'Masters'] },
        // Canada
        { name: 'Algoma University', country: 'Canada', city: 'Sault Ste. Marie, Ontario', degrees: ['Bachelor', 'Masters'] },
        { name: 'Alexander College', country: 'Canada', city: 'Burnaby, BC', degrees: ['Foundation', 'Bachelor', 'Diploma'] },
        // Australia
        { name: 'Kaplan Business School', country: 'Australia', city: 'Sydney', degrees: ['Diploma', 'Bachelor', 'Masters'] },
        { name: 'Griffith University', country: 'Australia', city: 'Gold Coast & Brisbane', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        // New Zealand
        { name: 'University of Waikato', country: 'New Zealand', city: 'Hamilton & Tauranga', degrees: ['Foundation', 'Bachelor', 'Masters', 'Diploma'] },
        { name: 'University of Auckland', country: 'New Zealand', city: 'Auckland', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        // Cyprus
        { name: 'UCLan Cyprus (University of Central Lancashire)', country: 'Cyprus', city: 'Pyla, Larnaca', degrees: ['Foundation', 'Bachelor', 'Masters'] },
        // Malaysia
        { name: 'Asia Pacific University of Technology & Innovation (APU)', country: 'Malaysia', city: 'Kuala Lumpur', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'] },
        { name: 'MAHSA University', country: 'Malaysia', city: 'Bandar Saujana Putra, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'] },
        { name: 'SEGi University', country: 'Malaysia', city: 'Kota Damansara, Petaling Jaya', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'] },
        { name: 'University of Cyberjaya', country: 'Malaysia', city: 'Cyberjaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'] },
        { name: 'Lincoln University College', country: 'Malaysia', city: 'Petaling Jaya, Selangor', degrees: ['Foundation', 'Diploma', 'Bachelor', 'Masters'] }
      ],
      universityProfiles: {
        'University of Greenwich': {
          website: 'https://www.gre.ac.uk',
          summary: 'Historic London university at the Old Royal Naval College with Greenwich, Avery Hill & Medway campuses across Business, Computing, Engineering, Architecture & Health.',
          highlights: 'London · UNESCO Campus · CAS & UGIC Pathways'
        },
        'University of Hertfordshire': {
          website: 'https://www.herts.ac.uk',
          summary: '125-acre campus 25 minutes north of central London offering 300+ career-focused degrees across Computer Science, AI, Business, Engineering & Creative Media.',
          highlights: '34,000+ Students · 110+ Countries · HIC Pathways'
        },
        'The University of Law': {
          website: 'https://www.law.ac.uk',
          summary: 'One of the UK’s largest specialist law schools with campuses in London Bloomsbury, Moorgate, Birmingham, Manchester, Leeds & more — plus Business & Tech.',
          highlights: 'LLB, LLM & SQE · 120+ Nationalities · Career Support'
        },
        'Westcliff University': {
          website: 'https://www.westcliff.edu',
          summary: 'Career-focused university in Irvine, California offering BBA, MBA, IT, Engineering, Education (TESOL), Law & Nursing for students from 130+ countries.',
          highlights: 'Irvine, CA · F-1 & DSO Support · Practical Learning'
        },
        'Southern New Hampshire University': {
          website: 'https://www.snhu.edu',
          summary: '300-acre campus in Manchester, New Hampshire offering 100+ career-focused undergraduate and graduate programs with merit scholarships and F-1 guidance.',
          highlights: '100+ Degrees · Merit Scholarships · On-Campus Housing'
        },
        'Texas State University': {
          website: 'https://www.txst.edu',
          summary: 'Major public university in San Marcos, Texas offering 200+ bachelor’s and graduate degrees spanning Business, Engineering, Sciences & International Studies.',
          highlights: '200+ Majors · Public University · San Marcos, TX'
        },
        'California State University, Sacramento': {
          website: 'https://www.csus.edu',
          summary: 'Public CSU campus in California’s capital offering diverse undergraduate, graduate & credential degrees with dedicated ISSS international student services.',
          highlights: 'Sacramento, CA · CSU System · Global Lounge & ISSS'
        },
        'Algoma University': {
          website: 'https://algomau.ca',
          summary: 'Ontario public university offering Computer Science, Data Science & AI, Business Analytics, Global Business & Social Work with campus residences and scholarships.',
          highlights: 'Sault Ste. Marie · Scholarships · UHIP & Permit Support'
        },
        'Alexander College': {
          website: 'https://alexandercollege.ca',
          summary: 'Burnaby, BC college offering 140+ BC Transfer System courses, Associate of Arts & Science degrees, BBA in e-Business & EAP English pathways.',
          highlights: 'BC Transfer Credits · Free Tutoring · EAP Pathway'
        },
        'Kaplan Business School': {
          website: 'https://www.kbs.edu.au',
          summary: 'Specialist higher education provider in Sydney offering Diploma, Bachelor of Business, MBA & Master of Professional Accounting across flexible trimesters.',
          highlights: 'Sydney CBD · Business & Accounting · Multi-Campus'
        },
        'Griffith University': {
          website: 'https://www.griffith.edu.au',
          summary: 'Major Queensland public research university offering 200+ degrees across IT, Cyber Security, Health, Engineering, Aviation, Design & Business.',
          highlights: 'Gold Coast & Brisbane · GELI English · Scholarships'
        },
        'University of Waikato': {
          website: 'https://www.waikato.ac.nz',
          summary: 'Park-like Hamilton and coastal Tauranga campuses offering flexible degrees in Computing, Engineering, Business, Science, Health & Law with pathway programs.',
          highlights: 'Hamilton & Tauranga · Waikato College Pathways'
        },
        'University of Auckland': {
          website: 'https://www.auckland.ac.nz',
          summary: 'New Zealand’s leading City Campus university in central Auckland across Arts, Business, Engineering, Law, Science, Medical & Health Sciences.',
          highlights: 'Auckland CBD · Domestic-Rate PhDs · ELA Pathways'
        },
        'UCLan Cyprus (University of Central Lancashire)': {
          website: 'https://www.uclancyprus.ac.cy',
          summary: 'First branch campus of UCLan UK in Pyla, Larnaca offering recognized Double Degrees (UK & Cyprus) in Business, Law, Computing, Design & Psychology.',
          highlights: 'UK + Cyprus Double Degree · QAA Accredited'
        },
        'Asia Pacific University of Technology & Innovation (APU)': {
          website: 'https://www.apu.edu.my',
          summary: 'Technology Park campus in Bukit Jalil, Kuala Lumpur offering APU–DMU (UK) Dual Degrees in Computing, Engineering, Business, Games & Creative Media.',
          highlights: '130+ Countries · APU–DMU UK Dual Degree · APLC'
        },
        'MAHSA University': {
          website: 'https://www.mahsa.edu.my',
          summary: 'Multidisciplinary Malaysian university known for Medicine (MBBS), Dentistry, Pharmacy, Nursing, Business, Engineering & IT with EMGS visa support.',
          highlights: 'Health Sciences & Tech · Greater KL · Residences'
        },
        'SEGi University': {
          website: 'https://www.segi.edu.my',
          summary: 'Flagship Kota Damansara campus in Greater Kuala Lumpur hosting 90+ nationalities across Business, IT, Engineering, Medicine, Law & Hospitality.',
          highlights: '90+ Nationalities · EMGS Support · Greater KL'
        },
        'University of Cyberjaya': {
          website: 'https://cyberjaya.edu.my',
          summary: '5-star SETARA-rated private university in Malaysia’s smart-tech city offering Medicine, Pharmacy, Health Sciences, Psychology, Business & IT.',
          highlights: '5-Star SETARA · Cyberjaya Tech Hub · VAL Support'
        },
        'Lincoln University College': {
          website: 'https://lincoln.edu.my',
          summary: 'Located in Petaling Jaya near Kuala Lumpur offering Foundation to PhD programs across Medicine, Health Sciences, Business, Computing & Hospitality.',
          highlights: 'Petaling Jaya · 10 km from KL · EMGS Visa Guidance'
        }
      }
    };
    if (typeof window !== 'undefined' && window.__EDU_BOOTSTRAP__) {
      const b = window.__EDU_BOOTSTRAP__;
      if (Array.isArray(b.countries)) EDU_DATA.countries = b.countries;
      if (Array.isArray(b.services)) EDU_DATA.services = b.services;
      if (Array.isArray(b.ieltsSuccessList)) EDU_DATA.ieltsSuccessList = b.ieltsSuccessList;
      if (Array.isArray(b.visaSuccessList)) EDU_DATA.visaSuccessList = b.visaSuccessList;
      if (Array.isArray(b.mentors)) EDU_DATA.mentors = b.mentors;
      if (Array.isArray(b.studentReviews)) EDU_DATA.studentReviews = b.studentReviews;
      if (Array.isArray(b.universities)) EDU_DATA.universities = b.universities;
    }

