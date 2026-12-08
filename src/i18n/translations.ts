import type {
  EvangelismMetrics,
  MissionaryCategory,
  NavSection,
  QuarterKey,
  UserRole,
} from '../types/mission';
import type { AppLanguage } from './LanguageContext';

export function t(lang: AppLanguage, am: string, en: string): string {
  return lang === 'en' ? en : am;
}

export const CATEGORY_LABELS_BY_LANG: Record<
  AppLanguage,
  Record<MissionaryCategory, string>
> = {
  am: {
    international: 'ዓለም አቀፋዊ ሚሽነሪ',
    national: 'አገር አቀፋዊ ሚሽነሪ',
    regional: 'ክልላዊ ሚሽነሪ',
    local: 'አከባቢያዊ ሚሽነሪ',
  },
  en: {
    international: 'International Missionary',
    national: 'National Missionary',
    regional: 'Regional Missionary',
    local: 'Local Missionary',
  },
};

export const CATEGORY_DESCRIPTIONS_BY_LANG: Record<
  AppLanguage,
  Record<MissionaryCategory, string>
> = {
  am: {
    international: 'ከኢትዮጵያ ውጭ በተለያዩ ሀገራት የተላኩ ሚሽነሪዎች',
    national: 'በኢትዮጵያ ውስጥ ከቀጠናው ውጭ በተለያዩ ክልሎች የተላኩ ሚሽነሪዎች',
    regional: 'በደቡብ ምዕራብ እና አጎራባች ክልሎች የሚያገለግሉ ሚሽነሪዎች',
    local: 'በአካባቢው ዞኖች እና ወረዳዎች የተመደቡ ሚሽነሪዎች',
  },
  en: {
    international: 'Missionaries sent outside Ethiopia to international mission fields',
    national: 'Missionaries sent across Ethiopia outside the Southwest Zone',
    regional: 'Missionaries serving within Southwest and neighboring regions',
    local: 'Missionaries deployed across local zones and woredas',
  },
};

export const ACTIVITY_LABELS_BY_LANG: Record<
  AppLanguage,
  Record<keyof EvangelismMetrics, string>
> = {
  am: {
    witnessed: 'ወንጌል የተመሰከረላቸው',
    saved: 'የዳኑ ሰዎች',
    restored: 'በንስሐ የተመለሱ',
    baptized: 'የተጠመቁ ሰዎች',
    discipleship: 'የደቀመዝሙርነት ትምህርት የተማሩ',
  },
  en: {
    witnessed: 'Gospel Witnessed',
    saved: 'Saved',
    restored: 'Restored in Repentance',
    baptized: 'Baptized',
    discipleship: 'Completed Discipleship',
  },
};

export const QUARTER_LABELS_BY_LANG: Record<
  AppLanguage,
  Record<QuarterKey, string>
> = {
  am: {
    Q1: '1ኛ ሩብ ዓመት',
    Q2: '2ኛ ሩብ ዓመት',
    Q3: '3ኛ ሩብ ዓመት',
    Q4: '4ኛ ሩብ ዓመት',
  },
  en: {
    Q1: '1st Quarter (Q1)',
    Q2: '2nd Quarter (Q2)',
    Q3: '3rd Quarter (Q3)',
    Q4: '4th Quarter (Q4)',
  },
};

export const SECTION_LABELS_BY_LANG: Record<
  AppLanguage,
  Record<NavSection, string>
> = {
  am: {
    overview: 'አጠቃላይ ዳሽቦርድ',
    zone: 'የደቡብ ምዕራብ ቀጠና',
    fellowships: 'የሕብረቶች ገጽ',
    gospel: 'የወንጌል አገልግሎት',
    spiritual: 'የመንፈሳዊ ዘርፍ',
    admin: 'የአስተዳደር ገጽ',
    missionaries: 'የሚሽነሪዎች ፕሮፋይል',
    superadmin: 'ሁሉ ተቆጣጣሪ አድሚን',
  },
  en: {
    overview: 'Overview Dashboard',
    zone: 'Southwest Zone',
    fellowships: 'Fellowships',
    gospel: 'Gospel Ministry',
    spiritual: 'Spiritual Sector',
    admin: 'Administration',
    missionaries: 'Missionary Profiles',
    superadmin: 'Super Admin',
  },
};

export const SECTION_SHORT_LABELS_BY_LANG: Record<
  AppLanguage,
  Record<NavSection, string>
> = {
  am: {
    overview: 'ዳሽቦርድ',
    zone: 'ቀጠና',
    fellowships: 'ሕብረቶች',
    gospel: 'ወንጌል',
    spiritual: 'መንፈሳዊ',
    admin: 'አስተዳደር',
    missionaries: 'ሚሽነሪዎች',
    superadmin: 'አድሚን',
  },
  en: {
    overview: 'Dashboard',
    zone: 'Zone',
    fellowships: 'Fellowships',
    gospel: 'Gospel',
    spiritual: 'Spiritual',
    admin: 'Admin',
    missionaries: 'Missionaries',
    superadmin: 'SuperAdmin',
  },
};

export const ROLE_LABELS_BY_LANG: Record<AppLanguage, Record<UserRole, string>> = {
  am: {
    super_admin: 'ሁሉ ተቆጣጣሪ አድሚን',
    coordinator: 'የሕብረት / ክፍል አስተባባሪ',
    reporter: 'የሪፖርት አስገቢ',
  },
  en: {
    super_admin: 'Super Admin',
    coordinator: 'Fellowship / Dept Coordinator',
    reporter: 'Report Entry User',
  },
};

// Dictionary for Ethiopian Church / Fellowship / Missionary names & phrases
const DATA_EN_MAP: Record<string, string> = {
  // Department & Coordinator
  'ደቡብ ምዕራብ ቀጠና ቃለ ሕይወት ቤተክርስቲያን ሚሽን ክፍል':
    'Southwest Zone Kale Heywet Church Mission Department',
  'መጋቢ ደስታ ደኤ': "Pastor Desta De'e",
  'መጋቢ ደስታ ደኤ (የዋና አድሚን)': "Pastor Desta De'e (Super Admin)",
  'በአገልግሎት ላይ': 'Active in Service',

  // 16 Fellowships
  'አርባንጭና አከባቢዋ': 'Arba Minch & Surroundings',
  'ምዕራብ አባያ': 'Mirab Abaya',
  'ቦሮዳ': 'Boroda',
  'ሾጮራ': 'Shochora',
  'ዳራማሎ': 'Daramalo',
  'ድግዶ': 'Digdo',
  'ኤዞ': 'Ezo',
  'ጋሞ': 'Gamo',
  'ቦንኬ': 'Bonke',
  'ስርባ አንኮ': 'Sirba Anko',
  'ካንባ ሀኒቃ': 'Kamba Hanika',
  'ጋርዳ ማርታ': 'Garda Marta',
  'ቦኮ ባልታ': 'Boko Balta',
  'ታምፒ': 'Tampi',
  'ሸሌ': 'Shele',
  'አሌ': 'Ale',

  // Ordered Local Churches
  'ብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን አጥቢያ': 'Birbir Town Kale Heywet Local Church',
  'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)':
    'Birbir Kale Heywet Church (Gospel Ministry)',

  // Ordered Evangelists
  'ወንጌላዊ ደስታ ጉጋላ': 'Evang. Desta Gugala',
  'ወንጌላዊ ውቤቱ መለሴ': 'Evang. Wubetu Melesse',
  'ወንጌላዊ አትንኩት አወቀ': 'Evang. Atnikut Aweke',
  'ወንጌላዊ ብርሃኑ ጳውሎስ': 'Evang. Birhanu Paulos',
  'ወንጌላዊ ልኬ ጌዙ': 'Evang. Like Gezu',
  'ወንጌላዊ ደምሴ ሎሪሶ': 'Evang. Demissie Loriso',
  'ወንጌላዊ አሸናፊ ማዶሌ': 'Evang. Ashenafi Madole',
  'ወንጌላዊ ሉቃስ ሳይኞ': 'Evang. Lukas Sayigno',
  'ወንጌላዊ ዘመኑ ባዘዘው': 'Evang. Zemenu Bazezew',
  'ወንጌላዊ አምሳሉ': 'Evang. Amsalu',

  // Ordered Field Locations
  'ቤንሻንጉል': 'Benishangul',
  'አማራ': 'Amhara',
  'ጂንካ ዩኒቨርሲቲ': 'Jinka University',
  'አርባምንጭ ዩኒቨርሲቲ': 'Arba Minch University',
  'ኦሮሚያ': 'Oromia',
  'ደጋ ዶነ': 'Dega Done',
};

export function txData(value: string | undefined, lang: AppLanguage): string {
  if (!value) return '';
  if (lang === 'am') return value;
  return DATA_EN_MAP[value] ?? value;
}
