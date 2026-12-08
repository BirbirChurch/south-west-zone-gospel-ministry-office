import * as XLSX from 'xlsx';
import type { MissionStoreData, QuarterKey } from '../types/mission';
import type { AppLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import {
  aggregateFellowships,
  aggregateMetricsAcrossReports,
  countMissionariesByGender,
  evaluateSalaryStatus,
  getAnnualMetrics,
  getCategoryLabel,
  getHalfYearMetrics,
  pct,
  sumGender,
} from './calculations';
import { resolveStationQuarter } from './stationGrowth';
import {
  DEPLOYMENT_AND_FIVE_YEAR_PLAN,
  OFFICIAL_FELLOWSHIP_DEPLOYMENTS,
  ZONE_DEPLOYMENT_TOTALS,
} from '../data/ministryCharterData';

export function exportFullMissionWorkbook(
  data: MissionStoreData,
  selectedYear: string,
  lang: AppLanguage = 'am'
): void {
  const wb = XLSX.utils.book_new();
  const yearReports = data.reports.filter((r) => r.year === selectedYear);

  // Sheet 1: Executive Summary
  const zoneTotals = aggregateFellowships(data.fellowships);
  const sentCounts = countMissionariesByGender(data.missionaries);
  const annualAll = aggregateMetricsAcrossReports(yearReports, 'ANNUAL');
  const startedStations = data.plantingStations.length;
  const becameChurches = data.plantingStations.filter((s) => s.status === 'church').length;
  const activeStations = startedStations - becameChurches;

  const kCol = t(lang, 'መለኪያ', 'Metric');
  const vCol = t(lang, 'ዝርዝር / ዋጋ', 'Details / Value');

  const summaryRows = [
    { [kCol]: t(lang, 'ተቋም', 'Organization'), [vCol]: txData(data.departmentName, lang) },
    { [kCol]: t(lang, 'የክፍሉ አስተባባሪ', 'Department Coordinator'), [vCol]: txData(data.coordinatorName, lang) },
    { [kCol]: t(lang, 'የሪፖርት ዓመት', 'Reporting Year'), [vCol]: txData(selectedYear, lang) },
    { [kCol]: t(lang, 'አጠቃላይ ሕብረቶች ብዛት', 'Total Fellowships'), [vCol]: data.fellowships.length },
    {
      [kCol]: t(lang, 'ጠቅላላ የሕብረቶች አባላት (ወንድ / ሴት / ድምር)', 'Total Fellowship Members (M / F / Total)'),
      [vCol]: `${zoneTotals.totalMembers.male} / ${zoneTotals.totalMembers.female} / ${sumGender(zoneTotals.totalMembers)}`,
    },
    {
      [kCol]: t(lang, 'የተላኩ ሚሽነሪዎች (ወንድ / ሴት / ድምር)', 'Sent Missionaries (M / F / Total)'),
      [vCol]: `${sentCounts.male} / ${sentCounts.female} / ${sentCounts.total}`,
    },
    { [kCol]: t(lang, 'ወንጌል የተመሰከረላቸው (ዓመታዊ ድምር)', 'Gospel Witnessed (Annual Total)'), [vCol]: sumGender(annualAll.witnessed) },
    { [kCol]: t(lang, 'የዳኑ ሰዎች (ዓመታዊ ድምር)', 'Saved (Annual Total)'), [vCol]: sumGender(annualAll.saved) },
    { [kCol]: t(lang, 'በንስሐ የተመለሱ (ዓመታዊ ድምር)', 'Restored in Repentance (Annual Total)'), [vCol]: sumGender(annualAll.restored) },
    { [kCol]: t(lang, 'የተጠመቁ ሰዎች (ዓመታዊ ድምር)', 'Baptized (Annual Total)'), [vCol]: sumGender(annualAll.baptized) },
    { [kCol]: t(lang, 'የደቀመዝሙርነት ትምህርት የተማሩ (ዓመታዊ ድምር)', 'Completed Discipleship (Annual Total)'), [vCol]: sumGender(annualAll.discipleship) },
    { [kCol]: t(lang, 'በሂደት ላይ ያሉ የተከላ ጣቢያዎች', 'Active Planting Stations'), [vCol]: activeStations },
    { [kCol]: t(lang, 'አጥቢያ የሆኑ ጣቢያዎች', 'Matured Local Churches'), [vCol]: becameChurches },
    { [kCol]: t(lang, 'ጠቅላላ የተጀመሩ ጣቢያዎች (ጣቢያ + አጥቢያ)', 'Total Started Stations (Stations + Churches)'), [vCol]: startedStations },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 44 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, t(lang, 'አጠቃላይ ማጠቃለያ', 'Executive Summary'));

  // Sheet 2: Fellowship Membership & Ministry Participation + Sent Missionaries
  const fellowshipRows = data.fellowships.map((f) => {
    const totalMem = sumGender(f.totalMembers);
    const gmMem = sumGender(f.gospelMinistryMembers);
    const payMem = sumGender(f.activePayingMembers);
    const discMem = sumGender(f.discontinuedMembers);
    const nonMem = sumGender(f.nonParticipatingMembers);
    const sent = countMissionariesByGender(
      data.missionaries.filter((m) => m.sendingFellowshipId === f.id)
    );
    return {
      [t(lang, 'ሕብረት', 'Fellowship')]: txData(f.name, lang),
      [t(lang, 'ዞን / አካባቢ', 'Zone / Area')]: txData(f.zoneArea, lang),
      [t(lang, 'ጠቅላላ አባላት (ወንድ)', 'Total Members (M)')]: f.totalMembers.male,
      [t(lang, 'ጠቅላላ አባላት (ሴት)', 'Total Members (F)')]: f.totalMembers.female,
      [t(lang, 'ጠቅላላ አባላት (ድምር)', 'Total Members (Total)')]: totalMem,
      [t(lang, 'ጠቅላላ አባላት (%)', 'Total Members (%)')]: '100.0%',
      [t(lang, 'ወንጌል አገልግሎት አባል (ወንድ)', 'Gospel Ministry Members (M)')]: f.gospelMinistryMembers.male,
      [t(lang, 'ወንጌል አገልግሎት አባል (ሴት)', 'Gospel Ministry Members (F)')]: f.gospelMinistryMembers.female,
      [t(lang, 'ወንጌል አገልግሎት አባል (ድምር)', 'Gospel Ministry Members (Total)')]: gmMem,
      [t(lang, 'ወንጌል አገልግሎት አባል (%)', 'Gospel Ministry Members (%)')]: pct(gmMem, totalMem),
      [t(lang, 'እየከፈሉ ያሉ (ወንድ)', 'Active Paying (M)')]: f.activePayingMembers.male,
      [t(lang, 'እየከፈሉ ያሉ (ሴት)', 'Active Paying (F)')]: f.activePayingMembers.female,
      [t(lang, 'እየከፈሉ ያሉ (ድምር)', 'Active Paying (Total)')]: payMem,
      [t(lang, 'እየከፈሉ ያሉ (%)', 'Active Paying (%)')]: pct(payMem, totalMem),
      [t(lang, 'ያቋረጡ (ወንድ)', 'Discontinued (M)')]: f.discontinuedMembers.male,
      [t(lang, 'ያቋረጡ (ሴት)', 'Discontinued (F)')]: f.discontinuedMembers.female,
      [t(lang, 'ያቋረጡ (ድምር)', 'Discontinued (Total)')]: discMem,
      [t(lang, 'ያቋረጡ (%)', 'Discontinued (%)')]: pct(discMem, totalMem),
      [t(lang, 'ያልተሳተፉ (ወንድ)', 'Non-Participating (M)')]: f.nonParticipatingMembers.male,
      [t(lang, 'ያልተሳተፉ (ሴት)', 'Non-Participating (F)')]: f.nonParticipatingMembers.female,
      [t(lang, 'ያልተሳተፉ (ድምር)', 'Non-Participating (Total)')]: nonMem,
      [t(lang, 'ያልተሳተፉ (%)', 'Non-Participating (%)')]: pct(nonMem, totalMem),
      [t(lang, 'የተላኩ ሚሽነሪዎች (ወንድ)', 'Sent Missionaries (M)')]: sent.male,
      [t(lang, 'የተላኩ ሚሽነሪዎች (ሴት)', 'Sent Missionaries (F)')]: sent.female,
      [t(lang, 'የተላኩ ሚሽነሪዎች (ድምር)', 'Sent Missionaries (Total)')]: sent.total,
    };
  });

  const allTotalMem = sumGender(zoneTotals.totalMembers);
  const allGmMem = sumGender(zoneTotals.gospelMinistryMembers);
  const allPayMem = sumGender(zoneTotals.activePayingMembers);
  const allDiscMem = sumGender(zoneTotals.discontinuedMembers);
  const allNonMem = sumGender(zoneTotals.nonParticipatingMembers);
  fellowshipRows.push({
    [t(lang, 'ሕብረት', 'Fellowship')]: t(lang, 'የሁሉም ሕብረቶች ጠቅላላ ድምር', 'Combined Total (All Fellowships)'),
    [t(lang, 'ዞን / አካባቢ', 'Zone / Area')]: t(lang, 'ደቡብ ምዕራብ ቀጠና', 'Southwest Zone'),
    [t(lang, 'ጠቅላላ አባላት (ወንድ)', 'Total Members (M)')]: zoneTotals.totalMembers.male,
    [t(lang, 'ጠቅላላ አባላት (ሴት)', 'Total Members (F)')]: zoneTotals.totalMembers.female,
    [t(lang, 'ጠቅላላ አባላት (ድምር)', 'Total Members (Total)')]: allTotalMem,
    [t(lang, 'ጠቅላላ አባላት (%)', 'Total Members (%)')]: '100.0%',
    [t(lang, 'ወንጌል አገልግሎት አባል (ወንድ)', 'Gospel Ministry Members (M)')]: zoneTotals.gospelMinistryMembers.male,
    [t(lang, 'ወንጌል አገልግሎት አባል (ሴት)', 'Gospel Ministry Members (F)')]: zoneTotals.gospelMinistryMembers.female,
    [t(lang, 'ወንጌል አገልግሎት አባል (ድምር)', 'Gospel Ministry Members (Total)')]: allGmMem,
    [t(lang, 'ወንጌል አገልግሎት አባል (%)', 'Gospel Ministry Members (%)')]: pct(allGmMem, allTotalMem),
    [t(lang, 'እየከፈሉ ያሉ (ወንድ)', 'Active Paying (M)')]: zoneTotals.activePayingMembers.male,
    [t(lang, 'እየከፈሉ ያሉ (ሴት)', 'Active Paying (F)')]: zoneTotals.activePayingMembers.female,
    [t(lang, 'እየከፈሉ ያሉ (ድምር)', 'Active Paying (Total)')]: allPayMem,
    [t(lang, 'እየከፈሉ ያሉ (%)', 'Active Paying (%)')]: pct(allPayMem, allTotalMem),
    [t(lang, 'ያቋረጡ (ወንድ)', 'Discontinued (M)')]: zoneTotals.discontinuedMembers.male,
    [t(lang, 'ያቋረጡ (ሴት)', 'Discontinued (F)')]: zoneTotals.discontinuedMembers.female,
    [t(lang, 'ያቋረጡ (ድምር)', 'Discontinued (Total)')]: allDiscMem,
    [t(lang, 'ያቋረጡ (%)', 'Discontinued (%)')]: pct(allDiscMem, allTotalMem),
    [t(lang, 'ያልተሳተፉ (ወንድ)', 'Non-Participating (M)')]: zoneTotals.nonParticipatingMembers.male,
    [t(lang, 'ያልተሳተፉ (ሴት)', 'Non-Participating (F)')]: zoneTotals.nonParticipatingMembers.female,
    [t(lang, 'ያልተሳተፉ (ድምር)', 'Non-Participating (Total)')]: allNonMem,
    [t(lang, 'ያልተሳተፉ (%)', 'Non-Participating (%)')]: pct(allNonMem, allTotalMem),
    [t(lang, 'የተላኩ ሚሽነሪዎች (ወንድ)', 'Sent Missionaries (M)')]: sentCounts.male,
    [t(lang, 'የተላኩ ሚሽነሪዎች (ሴት)', 'Sent Missionaries (F)')]: sentCounts.female,
    [t(lang, 'የተላኩ ሚሽነሪዎች (ድምር)', 'Sent Missionaries (Total)')]: sentCounts.total,
  });

  const wsFellowships = XLSX.utils.json_to_sheet(fellowshipRows);
  XLSX.utils.book_append_sheet(wb, wsFellowships, t(lang, 'የሕብረቶች አባላትና ተሳትፎ', 'Fellowships & Members'));

  // Sheet 3: Missionary Quarterly, Half-Year, Annual Reports
  const reportRows: Record<string, string | number>[] = [];
  for (const m of data.missionaries) {
    const rep = yearReports.find((r) => r.missionaryId === m.id);
    const fel = data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
    const periods: Array<{ label: string; key: QuarterKey | 'H1' | 'H2' | 'ANNUAL' }> = [
      { label: t(lang, '1ኛ ሩብ ዓመት', 'Q1'), key: 'Q1' },
      { label: t(lang, '2ኛ ሩብ ዓመት', 'Q2'), key: 'Q2' },
      { label: t(lang, '1ኛ ግማሽ ዓመት (1+2)', '1st Half (Q1+Q2)'), key: 'H1' },
      { label: t(lang, '3ኛ ሩብ ዓመት', 'Q3'), key: 'Q3' },
      { label: t(lang, '4ኛ ሩብ ዓመት', 'Q4'), key: 'Q4' },
      { label: t(lang, '2ኛ ግማሽ ዓመት (3+4)', '2nd Half (Q3+Q4)'), key: 'H2' },
      { label: t(lang, 'የአንድ ዓመት ጠቅላላ', 'Full Year Total'), key: 'ANNUAL' },
    ];
    for (const p of periods) {
      const metrics =
        p.key === 'H1'
          ? getHalfYearMetrics(rep, 1)
          : p.key === 'H2'
            ? getHalfYearMetrics(rep, 2)
            : p.key === 'ANNUAL'
              ? getAnnualMetrics(rep)
              : rep?.quarters[p.key] ?? {
                  witnessed: { male: 0, female: 0 },
                  saved: { male: 0, female: 0 },
                  restored: { male: 0, female: 0 },
                  baptized: { male: 0, female: 0 },
                  discipleship: { male: 0, female: 0 },
                };
      reportRows.push({
        [t(lang, 'ዓመት', 'Year')]: txData(selectedYear, lang),
        [t(lang, 'የሚሽነሪ ስም', 'Missionary Name')]: txData(m.fullName, lang),
        [t(lang, 'ምድብ', 'Category')]: getCategoryLabel(m.category, lang),
        [t(lang, 'ላኪ ሕብረት', 'Sending Fellowship')]: txData(fel, lang),
        [t(lang, 'ክፍለ ጊዜ', 'Period')]: p.label,
        [t(lang, 'ወንጌል የተመሰከረላቸው (ወ)', 'Witnessed (M)')]: metrics.witnessed.male,
        [t(lang, 'ወንጌል የተመሰከረላቸው (ሴ)', 'Witnessed (F)')]: metrics.witnessed.female,
        [t(lang, 'ወንጌል የተመሰከረላቸው (ድምር)', 'Witnessed (Total)')]: sumGender(metrics.witnessed),
        [t(lang, 'የዳኑ (ወ)', 'Saved (M)')]: metrics.saved.male,
        [t(lang, 'የዳኑ (ሴ)', 'Saved (F)')]: metrics.saved.female,
        [t(lang, 'የዳኑ (ድምር)', 'Saved (Total)')]: sumGender(metrics.saved),
        [t(lang, 'በንስሐ የተመለሱ (ወ)', 'Restored (M)')]: metrics.restored.male,
        [t(lang, 'በንስሐ የተመለሱ (ሴ)', 'Restored (F)')]: metrics.restored.female,
        [t(lang, 'በንስሐ የተመለሱ (ድምር)', 'Restored (Total)')]: sumGender(metrics.restored),
        [t(lang, 'የተጠመቁ (ወ)', 'Baptized (M)')]: metrics.baptized.male,
        [t(lang, 'የተጠመቁ (ሴ)', 'Baptized (F)')]: metrics.baptized.female,
        [t(lang, 'የተጠመቁ (ድምር)', 'Baptized (Total)')]: sumGender(metrics.baptized),
        [t(lang, 'ደቀመዝሙርነት የተማሩ (ወ)', 'Discipleship (M)')]: metrics.discipleship.male,
        [t(lang, 'ደቀመዝሙርነት የተማሩ (ሴ)', 'Discipleship (F)')]: metrics.discipleship.female,
        [t(lang, 'ደቀመዝሙርነት የተማሩ (ድምር)', 'Discipleship (Total)')]: sumGender(metrics.discipleship),
      });
    }
  }
  const wsReports = XLSX.utils.json_to_sheet(reportRows);
  XLSX.utils.book_append_sheet(wb, wsReports, t(lang, 'የሚሽነሪዎች ሪፖርት', 'Missionary Reports'));

  // Sheet 4: Missionary Profiles & Financial Support Adequacy
  const missionaryRows = data.missionaries.map((m) => {
    const fel = data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
    const sal = evaluateSalaryStatus(m);
    return {
      [t(lang, 'የሚሽነሪ ስም', 'Missionary Name')]: txData(m.fullName, lang),
      [t(lang, 'ጾታ', 'Gender')]: m.gender === 'male' ? t(lang, 'ወንድ', 'Male') : t(lang, 'ሴት', 'Female'),
      [t(lang, 'ምድብ', 'Category')]: getCategoryLabel(m.category, lang),
      [t(lang, 'ላኪ ሕብረት', 'Sending Fellowship')]: txData(fel, lang),
      [t(lang, 'ላኪ አጥቢያ', 'Sending Church')]: txData(m.sendingChurchName, lang),
      [t(lang, 'የአገልግሎት ቦታ', 'Field Location')]: txData(m.fieldLocation, lang),
      [t(lang, 'የተመደበበት ዓመት', 'Start Year')]: txData(m.startYear, lang),
      [t(lang, 'ስልክ', 'Phone')]: m.phone,
      [t(lang, 'እንደ አካባቢ ሁኔታ የሚያስፈልግ ደመወዝ (ብር)', 'Required Monthly Salary (ETB)')]: m.requiredMonthlySalary,
      [t(lang, 'አጥቢያው የሚከፍለው (ብር)', 'Church Pays Monthly (ETB)')]: m.actualMonthlySalary,
      [t(lang, 'ጉድለት (ብር)', 'Shortfall (ETB)')]: sal.shortfall,
      [t(lang, 'የቀጠና ተጨማሪ ድጋፍ (ብር)', 'Zone Supplement (ETB)')]: m.zoneMonthlySupplement,
      [t(lang, 'የክፍያ ሁኔታ', 'Salary Status')]: sal.isAdequate
        ? t(lang, 'እንደ አካባቢ ሁኔታ በቂ የሚከፍል', 'Adequate for Location')
        : t(lang, 'ከተፈለገው በታች የሚከፍል', 'Below Required'),
    };
  });
  const wsMissionaries = XLSX.utils.json_to_sheet(missionaryRows);
  XLSX.utils.book_append_sheet(wb, wsMissionaries, t(lang, 'ሚሽነሪዎችና የገንዘብ ድጋፍ', 'Missionaries & Support'));

  // Sheet 5: Planting Stations & Matured Churches
  const stationRows = data.plantingStations.map((s) => {
    const fel = data.fellowships.find((f) => f.id === s.fellowshipId)?.name ?? '';
    const mis = data.missionaries.find((m) => m.id === s.missionaryId)?.fullName ?? '';
    return {
      [t(lang, 'የተከላ ጣቢያ / አጥቢያ ስም', 'Station / Church Name')]: txData(s.name, lang),
      [t(lang, 'አድራሻ / ቦታ', 'Location')]: txData(s.location, lang),
      [t(lang, 'ተጠሪ ሕብረት', 'Fellowship')]: txData(fel, lang),
      [t(lang, 'የጀመረው ሚሽነሪ', 'Started By')]: txData(mis, lang),
      [t(lang, 'የተጀመረበት ዓመት', 'Started Year')]: txData(s.startedYear, lang),
      [t(lang, 'የተጀመረበት ሩብ ዓመት', 'Started Quarter')]: resolveStationQuarter(s),
      [t(lang, 'አሁን ያለበት ደረጃ', 'Current Status')]:
        s.status === 'church' ? t(lang, 'አጥቢያ ሆኗል', 'Matured Church') : t(lang, 'የተከላ ጣቢያ', 'Planting Station'),
      [t(lang, 'አጥቢያ የሆነበት ዓመት', 'Matured Year')]: s.becameChurchYear || '-',
      [t(lang, 'የአማኞች ብዛት', 'Believers Count')]: s.believersCount,
      [t(lang, 'ማስታወሻ', 'Notes')]: txData(s.notes, lang),
    };
  });
  const wsStations = XLSX.utils.json_to_sheet(stationRows);
  XLSX.utils.book_append_sheet(wb, wsStations, t(lang, 'የተከላ ጣቢያዎችና አጥቢያዎች', 'Planting Stations'));

  // Sheet 6: Centennial 5-Year Plan & Official Fellowship Deployments (2016 E.C.)
  const officialRows: Record<string, string | number>[] = data.fellowships.map((f) => {
    const off = OFFICIAL_FELLOWSHIP_DEPLOYMENTS[f.id];
    return {
      [t(lang, 'ሕብረት (ኦፊሴላዊ ስም)', 'Fellowship (Official Name)')]: off
        ? off.officialName[lang]
        : txData(f.name, lang),
      [t(lang, 'ደረጃ / ማስታወሻ', 'Designation / Note')]:
        off?.designation?.[lang] || off?.note?.[lang] || '-',
      [t(lang, 'አከባቢያዊ', 'Local')]: off?.local ?? 0,
      [t(lang, 'ክልላዊ', 'Regional')]: off?.regional ?? 0,
      [t(lang, 'ብሔራዊ', 'National')]: off?.national ?? 0,
      [t(lang, 'ሚስዮናዊ', 'Missionary')]: off?.international ?? 0,
      [t(lang, 'ኦፊሴላዊ ድምር', 'Official Total')]: off?.total ?? 0,
      [t(lang, '2016 ዓ/ም ብሔራዊ', '2016 E.C. National')]: off?.sent2016.national ?? 0,
      [t(lang, '2016 ዓ/ም ክልላዊ', '2016 E.C. Regional')]: off?.sent2016.regional ?? 0,
      [t(lang, '2016 ዓ/ም አከባቢያዊ', '2016 E.C. Local')]: off?.sent2016.local ?? 0,
      [t(lang, '2016 ዓ/ም ጠቅላላ', '2016 E.C. Total')]: off?.sent2016.total ?? 0,
    };
  });

  officialRows.push({
    [t(lang, 'ሕብረት (ኦፊሴላዊ ስም)', 'Fellowship (Official Name)')]: t(
      lang,
      'የቀጠናው ወቅታዊ ጠቅላላ (175)',
      'Southwest Zone Active Total (175)'
    ),
    [t(lang, 'ደረጃ / ማስታወሻ', 'Designation / Note')]: t(
      lang,
      'በአሁኑ ወቅት በቀጠናው በአገልግሎት ላይ ያሉ',
      'Currently deployed across Southwest Zone'
    ),
    [t(lang, 'አከባቢያዊ', 'Local')]: 62,
    [t(lang, 'ክልላዊ', 'Regional')]: 70,
    [t(lang, 'ብሔራዊ', 'National')]: 41,
    [t(lang, 'ሚስዮናዊ', 'Missionary')]: 2,
    [t(lang, 'ኦፊሴላዊ ድምር', 'Official Total')]: ZONE_DEPLOYMENT_TOTALS.currentActive,
    [t(lang, '2016 ዓ/ም ብሔራዊ', '2016 E.C. National')]: '-',
    [t(lang, '2016 ዓ/ም ክልላዊ', '2016 E.C. Regional')]: '-',
    [t(lang, '2016 ዓ/ም አከባቢያዊ', '2016 E.C. Local')]: '-',
    [t(lang, '2016 ዓ/ም ጠቅላላ', '2016 E.C. Total')]: '-',
  });

  officialRows.push({
    [t(lang, 'ሕብረት (ኦፊሴላዊ ስም)', 'Fellowship (Official Name)')]: t(
      lang,
      'የ100ኛ ዓመት የ5 ዓመት ዕቅድ (4,517)',
      'Centennial 5-Year Strategic Goal (4,517)'
    ),
    [t(lang, 'ደረጃ / ማስታወሻ', 'Designation / Note')]: t(
      lang,
      'በ5 ዓመት ውስጥ ለመላክ የታቀደ',
      'Planned deployment over 5 years'
    ),
    [t(lang, 'አከባቢያዊ', 'Local')]:
      DEPLOYMENT_AND_FIVE_YEAR_PLAN.find((d) => d.key === 'local')?.fiveYearPlan ?? 1500,
    [t(lang, 'ክልላዊ', 'Regional')]:
      DEPLOYMENT_AND_FIVE_YEAR_PLAN.find((d) => d.key === 'regional')?.fiveYearPlan ?? 2000,
    [t(lang, 'ብሔራዊ', 'National')]:
      DEPLOYMENT_AND_FIVE_YEAR_PLAN.find((d) => d.key === 'national')?.fiveYearPlan ?? 1000,
    [t(lang, 'ሚስዮናዊ', 'Missionary')]:
      DEPLOYMENT_AND_FIVE_YEAR_PLAN.find((d) => d.key === 'international')?.fiveYearPlan ?? 17,
    [t(lang, 'ኦፊሴላዊ ድምር', 'Official Total')]: ZONE_DEPLOYMENT_TOTALS.fiveYearTarget,
    [t(lang, '2016 ዓ/ም ብሔራዊ', '2016 E.C. National')]: '-',
    [t(lang, '2016 ዓ/ም ክልላዊ', '2016 E.C. Regional')]: '-',
    [t(lang, '2016 ዓ/ም አከባቢያዊ', '2016 E.C. Local')]: '-',
    [t(lang, '2016 ዓ/ም ጠቅላላ', '2016 E.C. Total')]: '-',
  });

  const wsOfficial = XLSX.utils.json_to_sheet(officialRows);
  XLSX.utils.book_append_sheet(wb, wsOfficial, t(lang, 'የ5 ዓመት ዕቅድ እና 2016 ሪፖርት', '5-Yr Plan & 2016 Report'));

  const safeYear = selectedYear.replace(/\s+/g, '_');
  const fileName =
    lang === 'en'
      ? `Southwest_Zone_Mission_Report_${safeYear}.xlsx`
      : `ደቡብ_ምዕራብ_ቀጠና_ሚሽን_ሪፖርት_${safeYear}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
