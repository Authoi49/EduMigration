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
      ieltsSuccessList: [],
      visaSuccessList: [],
      mentors: [],
      studentReviews: [],
      universities: [],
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

