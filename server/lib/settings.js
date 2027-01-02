const { nowUtcString, queryAll, queryOne, run, withTransaction } = require('../db');

const SITE_SETTINGS_DEFAULTS = {
  // Hero (EN / BN)
  hero_badge_en: 'IELTS Training Center & International Admission',
  hero_badge_bn: 'আইইএলটিএস ট্রেনিং সেন্টার এবং আন্তর্জাতিক ভর্তি সহায়তা',
  hero_title_line1_en: 'Smart & Transparent Path to',
  hero_title_line2_en: 'Study Abroad',
  hero_title_line1_bn: 'বিদেশে উচ্চশিক্ষার স্মার্ট ও',
  hero_title_line2_bn: 'স্বচ্ছ পথ',
  hero_desc_en: 'From IELTS to study abroad — choosing the right university and end-to-end student support at every step.',
  hero_desc_bn: 'আইইএলটিএস প্রস্তুতি থেকে বিদেশে পড়াশোনা — সঠিক বিশ্ববিদ্যালয় নির্বাচন ও প্রতিটি ধাপে সম্পূর্ণ শিক্ষার্থী সহায়তা।',
  hero_cta_1_en: 'Course Registration →',
  hero_cta_1_bn: 'কোর্স রেজিস্ট্রেশন →',
  hero_cta_2_en: 'Explore 1,200+ Universities',
  hero_cta_2_bn: '১,২০০+ বিশ্ববিদ্যালয় দেখুন',

  // Statistics (EN / BN)
  stat_1_num_en: 'High Visa Approval',
  stat_1_num_bn: 'উচ্চ ভিসা সাফল্য',
  stat_2_num_en: '85%',
  stat_2_num_bn: '৮৫%',
  stat_2_lbl_en: 'Success Rate',
  stat_2_lbl_bn: 'সাফল্যের হার',
  stat_3_num_en: '1,200+',
  stat_3_num_bn: '১,২০০+',
  stat_3_lbl_en: 'Universities',
  stat_3_lbl_bn: 'বিশ্ববিদ্যালয়',

  // 3 Steps (EN / BN)
  proc_heading_en: 'Your Study Abroad Journey in 3 Steps',
  proc_heading_bn: 'মাত্র ৩ ধাপে আপনার বিদেশ যাত্রা',
  step_1_title_en: 'Free Profile Assessment',
  step_1_title_bn: 'ফ্রি প্রোফাইল মূল্যায়ন',
  step_1_desc_en: 'Share your academic background and goals. Our counselors match you with the right IELTS course and study destination.',
  step_1_desc_bn: 'আপনার শিক্ষাগত যোগ্যতা ও লক্ষ্য শেয়ার করুন। আমাদের কাউন্সেলররা সঠিক আইইএলটিএস কোর্স ও দেশ নির্বাচন করতে সাহায্য করবেন।',
  step_2_title_en: 'IELTS Prep & Offer Letter',
  step_2_title_bn: 'আইইএলটিএস প্রস্তুতি ও অফার লেটার',
  step_2_desc_en: 'Prepare with CD Mock Tests, Lab Facilities, and Spoken English coaching while we fast-track your university offer letter.',
  step_2_desc_bn: 'সিডি মক টেস্ট, ল্যাব সুবিধা ও স্পোকেন ইংলিশ কোচিংয়ের মাধ্যমে প্রস্তুতি নিন, পাশাপাশি দ্রুত অফার লেটার পান।',
  step_3_title_en: 'Visa & Pre-Departure',
  step_3_title_bn: 'ভিসা ও প্রি-ডিপার্চার',
  step_3_desc_en: 'Transparent visa documentation with Zero Hidden Fees.',
  step_3_desc_bn: 'কোনো গোপন ফি ছাড়াই স্বচ্ছ ভিসা ডকুমেন্টেশন ও ফ্লাইট পূর্ববর্তী সহায়তা।',

  // Contact & Social Links
  phone_primary: '+880 1755-040404',
  phone_secondary: '+880 1677-899999',
  whatsapp_number: '8801755040404',
  contact_email: 'contact.edumigration@gmail.com',
  office_hours_en: 'Sat – Thu: 3:00 PM – 9:00 PM',
  office_hours_bn: 'শনি – বৃহঃ: বিকাল ৩:০০ – রাত ৯:০০',
  office_address_en: 'Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura.',
  office_address_bn: 'রোকেয়া ভিলা, রেজাউল বাকী রোড, জলেশ্বরীতলা, বগুড়া।',
  facebook_url: 'https://www.facebook.com/edumigrationbd',
  instagram_url: 'https://www.instagram.com/org.edumigration',
};

const ALLOWED_KEYS = new Set(Object.keys(SITE_SETTINGS_DEFAULTS));

async function getSiteSettings(db) {
  const rows = await queryAll(db, 'SELECT setting_key, setting_value FROM site_settings');
  const merged = { ...SITE_SETTINGS_DEFAULTS };
  for (const r of rows) {
    if (ALLOWED_KEYS.has(r.setting_key)) {
      merged[r.setting_key] = r.setting_value;
    }
  }
  return merged;
}

async function saveSiteSettings(updates) {
  const entries = Object.entries(updates || {}).filter(([k]) => ALLOWED_KEYS.has(k));
  const now = nowUtcString();
  await withTransaction(async (txDb) => {
    for (const [key, val] of entries) {
      const strVal = String(val ?? '').trim();
      const existing = await queryOne(txDb, 'SELECT setting_key FROM site_settings WHERE setting_key = ?', [key]);
      if (existing) {
        await run(
          txDb,
          'UPDATE site_settings SET setting_value = ?, updated_at = ? WHERE setting_key = ?',
          [strVal, now, key],
          false
        );
      } else {
        await run(
          txDb,
          'INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)',
          [key, strVal, now],
          false
        );
      }
    }
  });
}

module.exports = {
  SITE_SETTINGS_DEFAULTS,
  getSiteSettings,
  saveSiteSettings,
};
