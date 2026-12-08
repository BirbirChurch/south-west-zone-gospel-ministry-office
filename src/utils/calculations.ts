import type {
  EvangelismMetrics,
  Fellowship,
  GenderCount,
  Missionary,
  MissionaryCategory,
  MissionaryYearReport,
  QuarterKey,
} from '../types/mission';
import { emptyMetrics } from '../data/initialData';
import type { AppLanguage } from '../i18n/LanguageContext';
import {
  ACTIVITY_LABELS_BY_LANG,
  CATEGORY_LABELS_BY_LANG,
  QUARTER_LABELS_BY_LANG,
} from '../i18n/translations';

export const CATEGORY_LABELS: Record<MissionaryCategory, string> =
  CATEGORY_LABELS_BY_LANG.am;

export const ACTIVITY_LABELS: Record<keyof EvangelismMetrics, string> =
  ACTIVITY_LABELS_BY_LANG.am;

export const QUARTER_LABELS: Record<QuarterKey, string> =
  QUARTER_LABELS_BY_LANG.am;

export function getCategoryLabel(
  category: MissionaryCategory,
  lang: AppLanguage = 'am'
): string {
  return CATEGORY_LABELS_BY_LANG[lang][category];
}

export function getActivityLabel(
  key: keyof EvangelismMetrics,
  lang: AppLanguage = 'am'
): string {
  return ACTIVITY_LABELS_BY_LANG[lang][key];
}

export function getQuarterLabel(
  quarter: QuarterKey,
  lang: AppLanguage = 'am'
): string {
  return QUARTER_LABELS_BY_LANG[lang][quarter];
}

export function sumGender(g: GenderCount): number {
  return (g.male || 0) + (g.female || 0);
}

export function addGender(a: GenderCount, b: GenderCount): GenderCount {
  return {
    male: (a.male || 0) + (b.male || 0),
    female: (a.female || 0) + (b.female || 0),
  };
}

export function pct(part: number, total: number): string {
  if (!total || total <= 0) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

export function pctValue(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return (part / total) * 100;
}

export function addMetrics(a: EvangelismMetrics, b: EvangelismMetrics): EvangelismMetrics {
  return {
    witnessed: addGender(a.witnessed, b.witnessed),
    saved: addGender(a.saved, b.saved),
    restored: addGender(a.restored, b.restored),
    baptized: addGender(a.baptized, b.baptized),
    discipleship: addGender(a.discipleship, b.discipleship),
  };
}

export function getHalfYearMetrics(
  report: MissionaryYearReport | undefined,
  half: 1 | 2
): EvangelismMetrics {
  if (!report) return emptyMetrics();
  if (half === 1) {
    return addMetrics(report.quarters.Q1, report.quarters.Q2);
  }
  return addMetrics(report.quarters.Q3, report.quarters.Q4);
}

export function getAnnualMetrics(report: MissionaryYearReport | undefined): EvangelismMetrics {
  if (!report) return emptyMetrics();
  return addMetrics(getHalfYearMetrics(report, 1), getHalfYearMetrics(report, 2));
}

export function aggregateMetricsAcrossReports(
  reports: MissionaryYearReport[],
  period: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'H1' | 'H2' | 'ANNUAL'
): EvangelismMetrics {
  return reports.reduce((acc, rep) => {
    let slice: EvangelismMetrics;
    if (period === 'H1') slice = getHalfYearMetrics(rep, 1);
    else if (period === 'H2') slice = getHalfYearMetrics(rep, 2);
    else if (period === 'ANNUAL') slice = getAnnualMetrics(rep);
    else slice = rep.quarters[period];
    return addMetrics(acc, slice);
  }, emptyMetrics());
}

export interface FellowshipZoneTotals {
  totalMembers: GenderCount;
  gospelMinistryMembers: GenderCount;
  activePayingMembers: GenderCount;
  discontinuedMembers: GenderCount;
  nonParticipatingMembers: GenderCount;
}

export function aggregateFellowships(fellowships: Fellowship[]): FellowshipZoneTotals {
  return fellowships.reduce<FellowshipZoneTotals>(
    (acc, f) => ({
      totalMembers: addGender(acc.totalMembers, f.totalMembers),
      gospelMinistryMembers: addGender(acc.gospelMinistryMembers, f.gospelMinistryMembers),
      activePayingMembers: addGender(acc.activePayingMembers, f.activePayingMembers),
      discontinuedMembers: addGender(acc.discontinuedMembers, f.discontinuedMembers),
      nonParticipatingMembers: addGender(acc.nonParticipatingMembers, f.nonParticipatingMembers),
    }),
    {
      totalMembers: { male: 0, female: 0 },
      gospelMinistryMembers: { male: 0, female: 0 },
      activePayingMembers: { male: 0, female: 0 },
      discontinuedMembers: { male: 0, female: 0 },
      nonParticipatingMembers: { male: 0, female: 0 },
    }
  );
}

export interface SalaryStatus {
  isAdequate: boolean;
  shortfall: number;
  coveragePct: number;
  totalReceived: number;
  netGapAfterZone: number;
}

export function evaluateSalaryStatus(m: Missionary): SalaryStatus {
  const isAdequate = m.actualMonthlySalary >= m.requiredMonthlySalary;
  const shortfall = Math.max(0, m.requiredMonthlySalary - m.actualMonthlySalary);
  const coveragePct =
    m.requiredMonthlySalary > 0
      ? Math.min(200, (m.actualMonthlySalary / m.requiredMonthlySalary) * 100)
      : 100;
  const totalReceived = m.actualMonthlySalary + (m.zoneMonthlySupplement || 0);
  const netGapAfterZone = Math.max(0, m.requiredMonthlySalary - totalReceived);
  return {
    isAdequate,
    shortfall,
    coveragePct,
    totalReceived,
    netGapAfterZone,
  };
}

export function countMissionariesByGender(missionaries: Missionary[]): {
  male: number;
  female: number;
  total: number;
} {
  let male = 0;
  let female = 0;
  for (const m of missionaries) {
    if (m.gender === 'male') male++;
    else female++;
  }
  return { male, female, total: male + female };
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

export function formatBirr(n: number, lang: AppLanguage = 'am'): string {
  const unit = lang === 'en' ? 'ETB' : 'ብር';
  return `${new Intl.NumberFormat('en-US').format(n || 0)} ${unit}`;
}
