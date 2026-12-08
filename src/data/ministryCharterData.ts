export interface BilingualText {
  am: string;
  en: string;
}

export interface HistoricalMilestone {
  yearEC: string;
  title: BilingualText;
  summary: BilingualText;
  highlights: BilingualText[];
}

export interface GlobalCountryDeployment {
  rank: number;
  country: BilingualText;
  families: number;
  unitLabel?: BilingualText;
}

export interface DeploymentCategoryBreakdown {
  key: 'local' | 'regional' | 'national' | 'international';
  label: BilingualText;
  scope: BilingualText;
  currentZone: number;
  fiveYearPlan: number;
}

export interface GuidelineItem {
  id: string;
  title: BilingualText;
  detail: BilingualText;
}

export interface OfficialFellowshipDeployment {
  fellowshipId: string;
  officialName: BilingualText;
  designation?: BilingualText;
  local: number;
  regional: number;
  national: number;
  international: number;
  total: number;
  genderBreakdown?: {
    local: { male: number; female: number };
    regional: { male: number; female: number };
    national: { male: number; female: number };
    international: { male: number; female: number };
  };
  sent2016: {
    national: number;
    regional: number;
    local: number;
    total: number;
  };
  note?: BilingualText;
}

export const CHARTER_MOTTO = {
  line1: {
    am: 'ወንጌል ለሁሉም',
    en: 'Gospel for All',
  },
  line2: {
    am: 'ሁሉም ለወንጌል',
    en: 'All for the Gospel',
  },
  scripture: {
    am: '1ኛ ዮሐ 5፡12',
    en: '1 John 5:12',
  },
};

export const UNITY_EXHORTATION = {
  text: {
    am: 'ስለዚህ ሁላችንም እጅ ለእጅ ተያይዘን ታችኛው ለላይኛው መዋቅር እንደ እግዚአብሔር ቃል በመታዘዝ ለቀጣዩ ትውልድ መሠረታዊ የሆነ ነገር ጥለን ማለፍ እንድንችል ያሳስበናል።',
    en: 'Therefore, let us all join hands together—lower structures honoring and obeying upper structures according to the Word of God—so that we may leave a lasting foundation for the next generation.',
  },
  verseRef: {
    am: '1ኛ ቆሮ 9፡23',
    en: '1 Cor 9:23',
  },
  verseQuote: {
    am: '«በወንጌልም ማህበርተኛ እሆን ዘንድ ስለወንጌል ሁሉን አደርጋለሁ»',
    en: '"I do all this for the sake of the gospel, that I may share in its blessings."',
  },
};

export const HISTORICAL_MILESTONES: HistoricalMilestone[] = [
  {
    yearEC: '1920 ዓ/ም',
    title: {
      am: 'የኢትዮጵያ ቃለ ሕይወት ቤተክርስቲያን ታሪካዊ መነሻ',
      en: 'Historical Founding of Ethiopian Kale Heywet Church',
    },
    summary: {
      am: 'የኢትዮጵያ ቃ/ሕ/ቤ/ክ አመሰራረት ታሪካዊ መነሻ በዶ/ር ቶማስ ላንቤ በሚባል ሚስዮናዊ የሚመራና አስራ አንድ (11) አባላትን የያዘ የሚስዮናውያን ቡድን በ1920 ዓ/ም ወደ ኢትዮጵያ በመግባት መንፈሳዊና ማኅበራዊ አገልግሎት መስጠት ጀምሯል።',
      en: 'The historical origin of Ethiopian Kale Heywet Church began in 1920 E.C. when an 11-member missionary team led by Dr. Thomas Lambie entered Ethiopia to provide spiritual and social ministry.',
    },
    highlights: [
      {
        am: 'መሪ፦ ዶ/ር ቶማስ ላንቤ (ከ11 የሚስዮናውያን አባላት ጋር)',
        en: 'Leader: Dr. Thomas Lambie (with 11 missionary members)',
      },
    ],
  },
  {
    yearEC: '1920 – 1929 ዓ/ም',
    title: {
      am: 'የ15 የወንጌል ስብከት ጣቢያዎች መከፈትና 92 አገልጋዮች ስምሪት',
      en: '15 Gospel Preaching Stations & 92 Evangelists Before Wartime',
    },
    summary: {
      am: 'አገልግሎታቸው በፋሽስት ኢጣልያ ወረራ ወቅት በጦርነቱ ሳቢያ ሚስዮናውያን ከሀገር በመውጣት እስከተቋረጠበት እስከ 1929 ዓ/ም ድረስ 15 የወንጌል ስብከት ጣቢያዎችን በደቡብ፣ በሰሜን፣ በምዕራብና በሰሜን ምዕራብ በመክፈት 92 የወንጌል አገልጋዮችን በማሰማራት ሰፊ አገልግሎት አበረከቱ።',
      en: 'Until the Fascist Italian invasion forced missionaries to leave in 1929 E.C., they opened 15 preaching stations across South, North, West, and Northwest Ethiopia and deployed 92 evangelists.',
    },
    highlights: [
      {
        am: 'በጦርነቱ ሳቢያ ሚስዮናውያን ከአገር በወጡበት ወቅት በሁሉም ሰበካ ጣቢያዎች በክርስቶስ አምነው የዳኑት ብዛት 100 ያህል ሲሆኑ የውሃ ጥምቀት ሥርዓት የፈጸሙት 53 ብቻ እንደነበሩ የታሪክ መጻሕፍት ይመሰክራሉ።',
        en: 'When missionaries departed during the war, historical records testify that about 100 believers were saved across all preaching stations and only 53 had been water-baptized.',
      },
      {
        am: 'በክርስቶስ ፍቅር ልባቸው የነደደባቸውና በመንፈስ ቅዱስ የተቀጣጠሉ ጥቂት አባቶች ብሔራዊ ድንዛዜ በሰፈነበት ዘመን ወንጌልን በገበያ መሃል፣ በለቅሶና በሠርግ ሥነ-ሥርዓቶች፣ በደቦ (በህብረት ሥራ)፣ በባዕድ አምልኮ ስፍራ እና ቤት ለቤት በማቀጣጠል ብዙ ሺዎችን ከሞት ፍርሃትና ከሰይጣን እስራት ነጥቀው አወጡ።',
        en: 'A few Spirit-ignited fathers preached in markets, funerals, weddings, community labor (Debo), traditional worship sites, and house-to-house during harsh times, rescuing thousands from the fear of death and bondage of Satan.',
      },
    ],
  },
  {
    yearEC: '1984 – 1988 ዓ/ም',
    title: {
      am: 'በወንጌል ማኅበርተኛ ተሳትፎ ራስን በማሻሻል የማሳደግ ተልዕኮ',
      en: 'Self-Supporting Gospel Partner Mobilization Movement',
    },
    summary: {
      am: 'የወንጌል አገልግሎት ተልዕኮ «በወንጌል ማኅበርተኛ ተሳትፎ ራስን በማሻሻል ማሳደግ» የጀመረው በ1984 ዓ/ም በወላይታ ቀጠና ሲሆን በ1988 ዓ/ም በኢትዮጵያ ቃ/ሕ/ቤ/ክ አገልግሎት እንዲጀመር ተቀባይነት አገኘ።',
      en: 'The mission movement "Growing & Self-Improving Through Gospel Partner Participation" began in 1984 E.C. in Wolaita Zone and was officially adopted across Ethiopian Kale Heywet Church in 1988 E.C.',
    },
    highlights: [
      {
        am: 'መሪዎችና ምዕመናን የምስራቹን ቃል ከቤተሰቦቻቸው ጀምረው ወደ ጎረቤት፣ ከዚያም ወደ አጎራባች ክልልና ወደ አገር አቀፍ ወንጌል በማሰራጨት ከ1,300 የሚበልጡ ብሔራዊ ወንጌላውያን ተልከዋል።',
        en: 'Leaders and believers spread the gospel from families to neighbors, neighboring regions, and nationwide—mobilizing over 1,300 national evangelists.',
      },
    ],
  },
  {
    yearEC: '1990 ዓ/ም – ዛሬ',
    title: {
      am: 'ዓለም አቀፍ ሚስዮናውያን ተልዕኮ (አፍሪካ፣ እስያ እና መካከለኛው ሩቅ ምስራቅ)',
      en: 'International Missions Outreach (Africa, Asia & Middle/Far East)',
    },
    summary: {
      am: 'ከ1990 ዓ/ም ጀምሮ አገልግሎቱ ከአገር አቀፍ ወደ አፍሪካ፣ እስያ እና መካከለኛው ሩቅ ምስራቅ አገራት 36 ሚስዮናውያንን በመላክ የወንጌል ተልዕኮ አገልግሎት እያገለገለች ትገኛለች።',
      en: 'Since 1990 E.C., EKHC expanded from national outreach to Africa, Asia, and the Middle/Far East, deploying 36 missionaries globally.',
    },
    highlights: [
      {
        am: 'በአፍሪካ አህጉር 11 ሀገራት (31 ቤተሰቦችና የልጆች አገልጋዮች) እና በእስያ አህጉር 4 ሀገራት (6 ቤተሰቦች)',
        en: '11 African countries (31 families & children workers) and 4 Asian countries (6 families)',
      },
    ],
  },
  {
    yearEC: '1968 ዓ/ም – 100ኛ ዓመት',
    title: {
      am: 'የደቡብ ምዕራብ ቀጠና አገልግሎት እና የ5 ዓመት ዕቅድ',
      en: 'Southwest Zone Ministry (Est. 1968 E.C.) & Centennial 5-Year Plan',
    },
    summary: {
      am: 'ደቡብ ምዕራብ ቀጠና በ1968 ዓ/ም ተመስርቶ በቀጠናችን ክልል ውስጥ ወንጌል ባልተደረሱ የማኅበረሰብ ክልሎች ወንጌል መድረስ ቀዳሚ አጀንዳ በማድረግ በደቡብ ኦሞ፣ በአሌ ወረዳ፣ በገረሴ ኮሻሌ፣ በደራሼ ጉማይዴ፣ በኮንሶ ጋቶና ግዶሌ እና በመላው ኢትዮጵያ የቤተክርስቲያን ተከላ ሥራ በስፋት እየሰራ ይገኛል።',
      en: 'Established in 1968 E.C., Southwest Zone made reaching unreached communities its foremost agenda—planting churches across South Omo, Ale Woreda, Gerese Koshale, Derashe Gumayde, Konso Gato & Gidole, and all across Ethiopia.',
    },
    highlights: [
      {
        am: 'ዛሬ ላይ 62 አከባቢያዊ፣ 70 ክልላዊ፣ 41 ብሔራዊ እና 2 ሚስዮናዊ — በድምሩ 175 አገልጋዮችን በማሰማራት አገልግሎቷን ቀጥላለች።',
        en: 'Today, 62 Local, 70 Regional, 41 National, and 2 Missionaries—175 total workers—are actively serving.',
      },
      {
        am: '100ኛ ዓመት ለማክበር እያኮበኮበች ባለችበት በዚህ ወቅት በ5 ዓመት ዕቅድ 17 ሚስዮናዊ፣ 1,000 ብሔራዊ፣ 2,000 ክልላዊ እና 1,500 አከባቢያዊ ወንጌላዊ (4,517) ለመላክ ሞብላይዜሽን ሥራ እየሰራ ይገኛል።',
        en: 'Preparing for the Centennial celebration, the 5-Year Plan mobilizes 17 Missionaries, 1,000 National, 2,000 Regional, and 1,500 Local evangelists (4,517 total).',
      },
    ],
  },
];

export const GLOBAL_MISSION_AFRICA: GlobalCountryDeployment[] = [
  { rank: 1, country: { am: 'ደቡብ ሱዳን', en: 'South Sudan' }, families: 4 },
  { rank: 2, country: { am: 'ሰሜን ሱዳን', en: 'North Sudan' }, families: 1 },
  { rank: 3, country: { am: 'ኬንያ', en: 'Kenya' }, families: 3 },
  { rank: 4, country: { am: 'ሶማሌ', en: 'Somalia' }, families: 1 },
  { rank: 5, country: { am: 'ቻድ', en: 'Chad' }, families: 1 },
  { rank: 6, country: { am: 'ማላዊ', en: 'Malawi' }, families: 1 },
  { rank: 7, country: { am: 'ጊኒ', en: 'Guinea' }, families: 1 },
  { rank: 8, country: { am: 'ማሊ', en: 'Mali' }, families: 1 },
  { rank: 9, country: { am: 'ናይጄሪያ', en: 'Nigeria' }, families: 5 },
  { rank: 10, country: { am: 'ጋና', en: 'Ghana' }, families: 2 },
  {
    rank: 11,
    country: { am: 'ኤርትራ', en: 'Eritrea' },
    families: 11,
    unitLabel: { am: 'የልጆች አገልጋዮች', en: "children's workers" },
  },
];

export const GLOBAL_MISSION_ASIA: GlobalCountryDeployment[] = [
  { rank: 12, country: { am: 'ህንድ', en: 'India' }, families: 2 },
  { rank: 13, country: { am: 'ባንግላዴሽ', en: 'Bangladesh' }, families: 1 },
  { rank: 14, country: { am: 'ቻይና', en: 'China' }, families: 1 },
  { rank: 15, country: { am: 'ፓኪስታን', en: 'Pakistan' }, families: 2 },
];

export const DEPLOYMENT_AND_FIVE_YEAR_PLAN: DeploymentCategoryBreakdown[] = [
  {
    key: 'local',
    label: { am: 'አከባቢያዊ የወንጌል መልዕክተኛ', en: 'Local Gospel Messenger / Evangelist' },
    scope: {
      am: 'በአጎራባች ህብረት የሚሰማራ ወንጌላዊ ነው',
      en: 'An evangelist deployed in a neighboring fellowship',
    },
    currentZone: 62,
    fiveYearPlan: 1500,
  },
  {
    key: 'regional',
    label: { am: 'ክልላዊ መልዕክተኛ', en: 'Regional Messenger / Evangelist' },
    scope: {
      am: 'በቀጠና ውስጥ ባሉት ህብረት የሚሰማራ ወንጌላዊ ነው',
      en: 'An evangelist deployed across fellowships within the zone',
    },
    currentZone: 70,
    fiveYearPlan: 2000,
  },
  {
    key: 'national',
    label: { am: 'ብሔራዊ መልዕክተኛ', en: 'National Messenger / Evangelist' },
    scope: {
      am: 'በዋናው ጽ/ቤት አማካይነት የሚሰማራ ወንጌላዊ ነው',
      en: 'An evangelist deployed nationwide through the EKHC Head Office',
    },
    currentZone: 41,
    fiveYearPlan: 1000,
  },
  {
    key: 'international',
    label: { am: 'ዓለም አቀፍ መልዕክተኛ / ሚስዮናዊ', en: 'International Messenger / Missionary' },
    scope: {
      am: 'ከኢትዮጵያ ውጪ የሚሰማራ ወንጌላዊ ነው',
      en: 'A gospel messenger deployed outside Ethiopia',
    },
    currentZone: 2,
    fiveYearPlan: 17,
  },
];

export const ZONE_DEPLOYMENT_TOTALS = {
  currentActive: 175,
  fiveYearTarget: 4517,
  ekhcNationalEvangelists: 1300,
  ekhcGlobalMissionaries: 36,
};

export const INCOME_GUIDELINES: GuidelineItem[] = [
  {
    id: 'inc-1',
    title: {
      am: '1. ከወንጌል ማኅበርተኛ አባላት የሚሰበሰብ (በየወሩ / በየሳምንቱ)',
      en: '1. Weekly & Monthly Gospel Partner Contributions',
    },
    detail: {
      am: 'ከወንጌል ማኅበርተኛ አባላት በየሳምንቱና በየወሩ በቋሚነት የሚሰበሰብ ገቢ።',
      en: 'Regular weekly and monthly financial contributions collected from Gospel Partner members.',
    },
  },
  {
    id: 'inc-2',
    title: {
      am: '2. ከልዩ ልዩ ዘርፎች እና ገቢ ካላቸው ክፍሎች የሚገባ 10%',
      en: '2. 10% Allocation from All Church Sectors & Income Units',
    },
    detail: {
      am: 'ከአስተዳደር 10%፣ ከሴቶች 10%፣ ከወጣቶች 10%፣ ከመተሳሰብ ህብረት 10%፣ ከልማት 10%፣ ከልጆች አገልግሎት 10% እና ገቢ ካላቸው ዘርፎች ሁሉ የሚገባ።',
      en: '10% from Administration, Women’s Ministry, Youth Ministry, Mutual Care Fellowship (Metasaseb), Development, Children’s Ministry, and all income-generating sectors.',
    },
  },
  {
    id: 'inc-3',
    title: {
      am: '3. ከተለያዩ ግለሰቦችና ድርጅት የተደረገ ድጋፍ',
      en: '3. Support from Individuals & Partner Organizations',
    },
    detail: {
      am: 'የወንጌልን አገልግሎት ለማስፋፋት ከተለያዩ ግለሰቦችና ድርጅቶች የተደረገ የገንዘብ ድጋፍ።',
      en: 'Financial gifts and support contributed by various individuals and partner organizations.',
    },
  },
  {
    id: 'inc-4',
    title: {
      am: '4. ከወንጌል በዓል ቀን የገባ 10% ለየመዋቅር ሁሉ',
      en: '4. 10% from Gospel Holiday Celebrations Across Structures',
    },
    detail: {
      am: 'በየመዋቅሩ ሁሉ ከሚከበር የወንጌል በዓል ቀን የሚገባ 10% ድርሻ።',
      en: '10% of offerings collected on Gospel Holiday celebration days across every church structure.',
    },
  },
  {
    id: 'inc-5',
    title: {
      am: '5. ከዓመታዊ የወንጌል ኮንፈራንስ የገባ',
      en: '5. Annual Gospel Conference Offerings',
    },
    detail: {
      am: 'ከዓመታዊ የወንጌል ኮንፈራንስ ላይ የሚሰበሰብ ስጦታና ገቢ።',
      en: 'Offerings and pledges gathered during the annual Gospel Ministry Conference.',
    },
  },
  {
    id: 'inc-6',
    title: {
      am: '6. በወር አንድ ጊዜ በጌታ እራት ዕለት የገባ',
      en: '6. Monthly Lord’s Supper Collection',
    },
    detail: {
      am: 'በወር አንድ ጊዜ በጌታ እራት ዕለት ለወንጌል አገልግሎት የሚገባ ስጦታ።',
      en: 'Once-a-month mission offering collected on the day of the Lord’s Supper.',
    },
  },
  {
    id: 'inc-7',
    title: {
      am: '7. በልዩ ልዩ በዓላት ቀን ከገባው 10% (መስከረም 1፣ ገና እና ስቅለት)',
      en: '7. 10% from Major Annual Holidays (Meskerem 1, Genna, Good Friday)',
    },
    detail: {
      am: 'በልዩ ልዩ በዓላት ቀን—ለምሳሌ መስከረም 1፣ ገና እና የስቅለት በዓላት ጊዜ—ከገባው ገቢ 10%።',
      en: '10% from special holiday offerings collected on Meskerem 1 (New Year), Genna (Christmas), and Siklet (Good Friday).',
    },
  },
];

export const EXPENSE_GUIDELINES: GuidelineItem[] = [
  {
    id: 'exp-1',
    title: {
      am: '1. ለተከላ ጣቢያ የተደረገ ድጋፍ',
      en: '1. Support for Church Planting Stations',
    },
    detail: {
      am: 'ለምሳሌ፦ ቤተክርስቲያን መገንባት፣ መቃብር ቦታ መግዛት፣ አገልጋይ ማስተማር እና አገልጋይ መቅጠር።',
      en: 'For example: building church facilities, purchasing burial land, training workers, and hiring local evangelists.',
    },
  },
  {
    id: 'exp-2',
    title: {
      am: '2. ለወንጌላዊውና ለቤተሰቡ የተደረገ ድጋፍ',
      en: '2. Support for the Evangelist & Family',
    },
    detail: {
      am: 'ለምሳሌ፦ ለሥልጠና፣ ለአልባሳት፣ ለስልክ፣ ለሕክምና እና ለትራንስፖርት የሚውል ድጋፍ።',
      en: 'For example: training, clothing, telephone communication, medical care, and transportation.',
    },
  },
  {
    id: 'exp-3',
    title: {
      am: '3. ለወንጌል ሥርጭት አገልግሎት ለተለያዩ ዘርፎች የተደረገ ድጋፍ',
      en: '3. Evangelism Outreach Support Across Sectors',
    },
    detail: {
      am: 'ለምሳሌ፦ ለወንጌል ሥርጭት ቡድን፣ ለመዘምራን ህብረት እና ለተለያዩ ዘርፎች የሚደረግ ድጋፍ።',
      en: 'For example: support for gospel outreach teams, choir fellowships, and partner ministry sectors.',
    },
  },
  {
    id: 'exp-4',
    title: {
      am: '4. ለውስጥ አደረጃጀት የወጣ ወጪ',
      en: '4. Internal Organizational & Administrative Expenses',
    },
    detail: {
      am: 'የወንጌል አገልግሎት ክፍሉን የውስጥ አደረጃጀት ለማስኬድ የወጣ ወጪ።',
      en: 'Operational and internal organizational costs to run the Gospel Ministry structure.',
    },
  },
];

export const THEOLOGICAL_FOUNDATION = {
  callingTitle: {
    am: 'የቤ/ክያን ሕይወትና አገልግሎት መሰረታዊ አቋም (ኤፌ 2፡8-10)',
    en: 'Foundational Stance on Church Life & Ministry (Eph 2:8-10)',
  },
  callingDescription: {
    am: 'ቤ/ክያን በዋናነት እንደ ጌታዋ አገልጋይ ናት (ማቴ 16፡18-19)።',
    en: 'Above all, the Church is a servant just like her Lord (Matt 16:18-19 & Eph 2:8-10).',
  },
  servantMeaningTitle: {
    am: 'ቤ/ክያን አገልጋይ ናት ሲባል ምን ማለት ነው?',
    en: 'What Does It Mean That the Church Is a Servant?',
  },
  servantMeaningPoints: [
    {
      am: 'እግዚ/ር ራሱ አገልጋይ እንደሆነ ታበስራለች',
      en: 'She proclaims that God Himself is a servant',
    },
    {
      am: 'ቤ/ክያን ራሷ አገልጋይ ናት',
      en: 'The Church herself is a servant',
    },
    {
      am: 'በቤ/ክያን ያሉ አባላት ሁሉ አገልጋዮች ናቸው',
      en: 'All members in the Church are servants',
    },
    {
      am: 'ከእግዚ/ር ልዩ ስጦታና ጥሪ ያላቸው አገልጋዮች ናቸው',
      en: 'They are servants endowed with unique spiritual gifts and calling from God',
    },
  ] as BilingualText[],
  whomChurchServesTitle: {
    am: '3. ቤ/ክያን ማንን ታገለግላለች?',
    en: '3. Whom Does the Church Serve?',
  },
  whomChurchServesPoints: [
    {
      am: 'በፍቅር ያገለገላትን እግዚ/ርንና ፈቃዱን ነው።',
      en: 'God, who loved and served her, and His will.',
    },
    {
      am: 'በጌታ ደም የተዋጁትን ቅዱሳንን ነው።',
      en: 'The saints redeemed by the blood of the Lord.',
    },
    {
      am: 'ገና በጌታ አምኖ ያልዳኑትን ነው።',
      en: 'Those who have not yet believed in the Lord and been saved.',
    },
  ] as BilingualText[],
  messengerTitle: {
    am: 'መዋቅራዊ የቤ/ክያን ኃላፊነት (የሐዋ 15፡22) · የወንጌል መልዕክተኞችና ስምርት አስተዳደር',
    en: 'Structural Church Responsibility (Acts 15:22) · Messengers & Deployment Governance',
  },
};

export interface LocalCommitteeRole {
  role: BilingualText;
  count: string;
  responsibility: BilingualText;
  subItems?: BilingualText[];
}

export const LOCAL_COMMITTEE_STRUCTURE: LocalCommitteeRole[] = [
  {
    role: { am: 'ሰብሳቢ — ከቤ/ክያን ሽማግሌዎች አንድ ተወካይ', en: 'Chairperson — 1 Elder Representative' },
    count: '1',
    responsibility: {
      am: 'ከቤተክርስቲያን ሽማግሌዎች ተወክሎ የአጥቢያውን የወንጌል አገልግሎት ኮሚቴ ይመራል፤ ከ3ቱ የባንክ ፈራሚዎች አንዱ ነው።',
      en: 'Represents the Church Elders Board, chairs the local Gospel Ministry Committee, and serves as bank signatory.',
    },
  },
  {
    role: { am: 'ጸሐፊ — ከወንጌላውያን አንድ አስተባባሪ', en: 'Secretary — 1 Evangelists Coordinator' },
    count: '1',
    responsibility: {
      am: 'ከወንጌላውያን መካከል አንድ አስተባባሪ ሆኖ ቃለ ጉባኤና ሪፖርቶችን ያቀናጃል፤ የባንክ ፈራሚ ነው።',
      en: 'Represents evangelists as coordinator, maintains records/minutes, and serves as bank signatory.',
    },
  },
  {
    role: { am: 'ገንዘብ ያዥ — ከጉባኤ ሸክምና ጥሪ ያላቸው', en: 'Treasurer — Burdened & Called Member' },
    count: '1',
    responsibility: {
      am: 'ከጉባኤ አባላት ሸክምና ጥሪ ካላቸው ሶስት አባላት አንዱ ሆኖ ገንዘብን ይይዛል፤ በ3 ሰዎች ፊርማ የሚንቀሳቀስ የባንክ አካውንት ያንቀሳቅሳል።',
      en: 'Selected among 3 burdened & called congregation members; operates the 3-signatory bank account.',
    },
  },
  {
    role: { am: 'ሒሳብ ሹም — ከጉባኤ ሸክምና ጥሪ ያላቸው', en: 'Accountant — Burdened & Called Member' },
    count: '1',
    responsibility: {
      am: 'ከጉባኤ አባላት ሸክምና ጥሪ ካላቸው ሶስት አባላት አንዱ ሆኖ የ10% ድርሻዎችንና ደረሰኞችን ይመዘግባል።',
      en: 'Selected among 3 burdened & called congregation members; audits ledgers and 10% sector allocations.',
    },
  },
  {
    role: {
      am: 'ሞብላይዘር — ከጉባኤ ሸክምና ጥሪ ያላቸው',
      en: 'Mobilizer — Burdened & Called Member',
    },
    count: '1',
    responsibility: {
      am: 'ጉባኤውን በሚከተሉት 3 የአገልግሎት አቅጣጫዎች ያነሳሳል፦',
      en: 'Mobilizes the congregation across 3 dedicated pillars:',
    },
    subItems: [
      { am: '1/ ለጸሎት አገልግሎት', en: '1/ Prayer Ministry' },
      { am: '2/ ለሥርጭት አገልግሎት', en: '2/ Evangelism Outreach Ministry' },
      { am: '3/ ለስጦታ አገልግሎት', en: '3/ Financial Giving Ministry' },
    ],
  },
];

export const OFFICIAL_FELLOWSHIP_ORDER: string[] = [
  'fel-mirab-abaya',
  'fel-arbaminch',
  'fel-daramalo',
  'fel-gamo',
  'fel-boroda',
  'fel-kamba-hanika',
  'fel-sirba-anko',
  'fel-boko-balta',
  'fel-tampi',
  'fel-shele',
  'fel-ale',
  'fel-garda-marta',
  'fel-bonke',
  'fel-ezo',
  'fel-digdo',
  'fel-shochora',
];

export const OFFICIAL_FELLOWSHIP_DEPLOYMENTS: Record<string, OfficialFellowshipDeployment> = {
  'fel-mirab-abaya': {
    fellowshipId: 'fel-mirab-abaya',
    officialName: {
      am: 'የምዕራብ ዓባያ አጥቢያዎች ህብረት',
      en: 'Mirab Abaya Local Churches Fellowship',
    },
    local: 10,
    regional: 17,
    national: 26,
    international: 1,
    total: 54,
    genderBreakdown: {
      local: { male: 9, female: 1 },
      regional: { male: 17, female: 0 },
      national: { male: 26, female: 0 },
      international: { male: 1, female: 0 },
    },
    sent2016: {
      national: 3,
      regional: 5,
      local: 6,
      total: 14,
    },
    note: {
      am: 'በጾታ፦ ወንድ 53 (ወይም በሰንጠረዥ ድምር 54) እና ሴት 1 · ጠቅላላ 54 አገልጋዮች (በ2016 ዓ/ም 14 ተልከዋል)።',
      en: 'Official register: 10 Local (9M, 1F), 17 Regional (17M), 26 National (26M), 1 Missionary (1M) = 54 total; 14 sent in 2016 E.C.',
    },
  },
  'fel-arbaminch': {
    fellowshipId: 'fel-arbaminch',
    officialName: {
      am: 'የአርባ ምንጭና አከባቢዋ አጥቢያዎች ህብረት',
      en: 'Arba Minch & Surroundings Fellowship',
    },
    local: 12,
    regional: 20,
    national: 15,
    international: 0,
    total: 47,
    sent2016: {
      national: 3,
      regional: 3,
      local: 2,
      total: 8,
    },
  },
  'fel-daramalo': {
    fellowshipId: 'fel-daramalo',
    officialName: {
      am: 'የዳራ ማሎ አጥቢያዎች ህብረት',
      en: 'Dara Malo Local Churches Fellowship',
    },
    local: 1,
    regional: 8,
    national: 4,
    international: 0,
    total: 13,
    sent2016: {
      national: 4,
      regional: 2,
      local: 0,
      total: 6,
    },
  },
  'fel-gamo': {
    fellowshipId: 'fel-gamo',
    officialName: {
      am: 'የጋሞ አጥቢያዎች ህብረት',
      en: 'Gamo Local Churches Fellowship',
    },
    local: 0,
    regional: 1,
    national: 0,
    international: 0,
    total: 1,
    sent2016: {
      national: 0,
      regional: 0,
      local: 0,
      total: 0,
    },
    note: {
      am: 'በኦፊሴላዊ ድምር 1 ክልላዊ ወንጌላዊ የተመዘገበ።',
      en: 'Official roster lists 1 Regional evangelist (Total: 1).',
    },
  },
  'fel-boroda': {
    fellowshipId: 'fel-boroda',
    officialName: {
      am: 'የቦሮዳ አጥቢያዎች ህብረት',
      en: 'Boroda Local Churches Fellowship',
    },
    local: 1,
    regional: 4,
    national: 1,
    international: 0,
    total: 6,
    sent2016: {
      national: 1,
      regional: 0,
      local: 0,
      total: 1,
    },
    note: {
      am: 'በክልላዊ 4ቱ ላይ «በቀጠና መረጃ የሉም» የሚል ማስታወሻ ተመዝግቧል።',
      en: 'Note on the 4 regional evangelists: "Not yet recorded in Zone registry".',
    },
  },
  'fel-kamba-hanika': {
    fellowshipId: 'fel-kamba-hanika',
    officialName: {
      am: 'የካምባ ሐኒቃ አጥቢያዎች ህብረት',
      en: 'Kamba Hanika Local Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 1,
    international: 0,
    total: 1,
    sent2016: {
      national: 0,
      regional: 0,
      local: 0,
      total: 1,
    },
    note: {
      am: 'በ2016 ዓ/ም የተላኩ ጠቅላላ ድምር 1 ተመዝግቧል።',
      en: 'Recorded 2016 E.C. total sent count: 1.',
    },
  },
  'fel-sirba-anko': {
    fellowshipId: 'fel-sirba-anko',
    officialName: {
      am: 'የሶርባ አንኮ አጥቢያዎች ህብረት',
      en: 'Sirba Anko Local Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-boko-balta': {
    fellowshipId: 'fel-boko-balta',
    officialName: {
      am: 'የቦኮ ባልታ አጥቢያዎች ህብረት',
      en: 'Boko Balta Local Churches Fellowship',
    },
    local: 0,
    regional: 1,
    national: 0,
    international: 0,
    total: 1,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-tampi': {
    fellowshipId: 'fel-tampi',
    officialName: {
      am: 'የታምፒ አጥቢያዎች ህብረት',
      en: 'Tampi Local Churches Fellowship',
    },
    local: 2,
    regional: 0,
    national: 0,
    international: 0,
    total: 2,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-shele': {
    fellowshipId: 'fel-shele',
    officialName: {
      am: 'የሼሌ አጥቢያዎች ህብረት',
      en: 'Shele Local Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-ale': {
    fellowshipId: 'fel-ale',
    officialName: {
      am: 'የአሌ አጥቢያዎች ህብረት',
      en: 'Ale Local Churches Fellowship',
    },
    local: 0,
    regional: 3,
    national: 0,
    international: 0,
    total: 3,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
    note: {
      am: 'ከማርታ ጋርዳ ጋር በሪፖርቱ ላይ ክልላዊ 3 (ድምር 3) ተብሎ ተጠቅሷል።',
      en: 'Listed jointly with Marta Garda in the official summary (Regional: 3, Total: 3).',
    },
  },
  'fel-garda-marta': {
    fellowshipId: 'fel-garda-marta',
    officialName: {
      am: 'የማርታ ጋርዳ አጥቢያዎች ህብረት',
      en: 'Marta Garda Local Churches Fellowship',
    },
    local: 0,
    regional: 3,
    national: 0,
    international: 0,
    total: 3,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
    note: {
      am: 'ከአሌ አጥቢያዎች ህብረት ጋር ክልላዊ 3 (ድምር 3) ተብሎ ተጠቅሷል።',
      en: 'Listed jointly with Ale Fellowship in the official summary (Regional: 3, Total: 3).',
    },
  },
  'fel-bonke': {
    fellowshipId: 'fel-bonke',
    officialName: {
      am: 'የቦንኬ አጥቢያዎች ህብረት',
      en: 'Bonke Local Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-ezo': {
    fellowshipId: 'fel-ezo',
    officialName: {
      am: 'የኤዞ ታዳጊ አጥቢያዎች ህብረት',
      en: 'Ezo Emerging Churches Fellowship',
    },
    designation: {
      am: 'ታዳጊ አጥቢያዎች ህብረት',
      en: 'Emerging Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-digdo': {
    fellowshipId: 'fel-digdo',
    officialName: {
      am: 'የድግዶ ታዳጊ አጥቢያዎች ህብረት',
      en: 'Digdo Emerging Churches Fellowship',
    },
    designation: {
      am: 'ታዳጊ አጥቢያዎች ህብረት',
      en: 'Emerging Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
  'fel-shochora': {
    fellowshipId: 'fel-shochora',
    officialName: {
      am: 'የሾጮራ ታዳጊ አጥቢያዎች ህብረት',
      en: 'Shochora Emerging Churches Fellowship',
    },
    designation: {
      am: 'ታዳጊ አጥቢያዎች ህብረት',
      en: 'Emerging Churches Fellowship',
    },
    local: 0,
    regional: 0,
    national: 0,
    international: 0,
    total: 0,
    sent2016: { national: 0, regional: 0, local: 0, total: 0 },
  },
};
