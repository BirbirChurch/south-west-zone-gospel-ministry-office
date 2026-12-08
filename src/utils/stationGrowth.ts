import type { AppLanguage } from '../i18n/LanguageContext';
import { getQuarterLabel } from './calculations';
import { t, txData } from '../i18n/translations';
import type { PlantingStation, QuarterKey } from '../types/mission';

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export function resolveStationQuarter(station: PlantingStation): QuarterKey {
  if (
    station.startedQuarter === 'Q1' ||
    station.startedQuarter === 'Q2' ||
    station.startedQuarter === 'Q3' ||
    station.startedQuarter === 'Q4'
  ) {
    return station.startedQuarter;
  }
  return 'Q1';
}

function parseNumericYear(year: string): number | null {
  const trimmed = year.trim();
  if (/^\d{4}$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }
  return null;
}

export function sortChronologicalYears(years: string[]): string[] {
  const unique = Array.from(new Set(years.map((y) => y.trim()).filter(Boolean)));
  return unique.sort((a, b) => {
    const numA = parseNumericYear(a);
    const numB = parseNumericYear(b);
    if (numA !== null && numB !== null) return numA - numB;
    if (numA !== null) return -1;
    if (numB !== null) return 1;
    return a.localeCompare(b);
  });
}

function shortYearLabel(year: string): string {
  return year;
}

function shortQuarterTag(q: QuarterKey, lang: AppLanguage): string {
  if (lang === 'en') return q;
  switch (q) {
    case 'Q1':
      return 'ሩ1';
    case 'Q2':
      return 'ሩ2';
    case 'Q3':
      return 'ሩ3';
    case 'Q4':
      return 'ሩ4';
  }
}

export interface StationQuarterPoint {
  key: string;
  year: string;
  yearLabel: string;
  quarter: QuarterKey;
  shortLabel: string;
  fullLabel: string;
  newStations: number;
  maturedInQuarter: number;
  cumulativeStations: number;
  qoqDelta: number;
  isSelectedYear: boolean;
  isYearStart: boolean;
  stationNames: string[];
}

export interface StationAnnualPoint {
  year: string;
  yearLabel: string;
  shortYear: string;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  newStations: number;
  maturedChurches: number;
  cumulativeStations: number;
  prevCumulative: number;
  yoyGrowthPct: number | null;
  paceChangeFromPrevYear: number | null;
  isSelectedYear: boolean;
}

export interface StationGrowthAnalysis {
  quarterlySeries: StationQuarterPoint[];
  annualSeries: StationAnnualPoint[];
  yearBoundaryLabels: Array<{ xKey: string; yearLabel: string }>;
  totalStations: number;
  totalChurches: number;
  latestYearLabel: string;
  latestYearNew: number;
  latestYearGrowthPct: number | null;
}

export function buildStationGrowthAnalysis(
  stations: PlantingStation[],
  availableYears: string[],
  selectedYear: string,
  lang: AppLanguage
): StationGrowthAnalysis {
  const stationYears = stations.map((s) => s.startedYear).filter(Boolean);
  const allKnownYears = sortChronologicalYears([
    ...availableYears,
    ...stationYears,
    selectedYear,
  ]);

  // Determine active year window so trailing future empty years don't dilute the chart
  // while always including any year that has stations AND up to selectedYear.
  const numericYearsWithData = stationYears
    .map(parseNumericYear)
    .filter((n): n is number => n !== null);
  const selectedNum = parseNumericYear(selectedYear);
  const maxActiveNum = Math.max(
    numericYearsWithData.length > 0 ? Math.max(...numericYearsWithData) : 2019,
    selectedNum ?? 0
  );

  const activeYears = allKnownYears.filter((y) => {
    const hasStations = stations.some((s) => s.startedYear === y);
    if (hasStations || y === selectedYear) return true;
    const num = parseNumericYear(y);
    if (num !== null) {
      const minDataNum =
        numericYearsWithData.length > 0 ? Math.min(...numericYearsWithData) : num;
      return num >= minDataNum && num <= maxActiveNum;
    }
    return false;
  });

  const quarterlySeries: StationQuarterPoint[] = [];
  const annualSeries: StationAnnualPoint[] = [];
  const yearBoundaryLabels: Array<{ xKey: string; yearLabel: string }> = [];

  let runningCumulative = 0;

  activeYears.forEach((year, yearIdx) => {
    const yearStations = stations.filter((s) => s.startedYear === year);
    const prevCumulative = runningCumulative;
    const qCounts: Record<QuarterKey, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };

    QUARTERS.forEach((quarter, qIdx) => {
      const matching = yearStations.filter((s) => resolveStationQuarter(s) === quarter);
      const added = matching.length;
      const matured = matching.filter((s) => s.status === 'church').length;
      qCounts[quarter] = added;
      runningCumulative += added;

      const sYear = shortYearLabel(year);
      const qTag = shortQuarterTag(quarter, lang);
      const shortLabel = `${sYear} ${qTag}`;
      const fullYear = txData(year, lang);
      const fullQuarter = getQuarterLabel(quarter, lang);

      if (qIdx === 0 && yearIdx > 0) {
        yearBoundaryLabels.push({
          xKey: shortLabel,
          yearLabel: fullYear,
        });
      }

      quarterlySeries.push({
        key: `${year}-${quarter}`,
        year,
        yearLabel: fullYear,
        quarter,
        shortLabel,
        fullLabel: `${fullYear} · ${fullQuarter}`,
        newStations: added,
        maturedInQuarter: matured,
        cumulativeStations: runningCumulative,
        qoqDelta: added,
        isSelectedYear: year === selectedYear,
        isYearStart: qIdx === 0,
        stationNames: matching.map((s) => txData(s.name, lang)),
      });
    });

    const newInYear = yearStations.length;
    const maturedInYear = stations.filter(
      (s) =>
        s.status === 'church' &&
        (s.becameChurchYear ? s.becameChurchYear === year : s.startedYear === year)
    ).length;

    const yoyGrowthPct =
      prevCumulative > 0 ? Math.round((newInYear / prevCumulative) * 100) : null;

    const prevAnnual = annualSeries[annualSeries.length - 1];
    const paceChangeFromPrevYear = prevAnnual ? newInYear - prevAnnual.newStations : null;

    annualSeries.push({
      year,
      yearLabel: txData(year, lang),
      shortYear: shortYearLabel(year),
      q1: qCounts.Q1,
      q2: qCounts.Q2,
      q3: qCounts.Q3,
      q4: qCounts.Q4,
      newStations: newInYear,
      maturedChurches: maturedInYear,
      cumulativeStations: runningCumulative,
      prevCumulative,
      yoyGrowthPct,
      paceChangeFromPrevYear,
      isSelectedYear: year === selectedYear,
    });
  });

  const latestAnnual =
    annualSeries.find((a) => a.year === selectedYear) ??
    annualSeries[annualSeries.length - 1];

  return {
    quarterlySeries,
    annualSeries,
    yearBoundaryLabels,
    totalStations: stations.length,
    totalChurches: stations.filter((s) => s.status === 'church').length,
    latestYearLabel: latestAnnual?.yearLabel ?? txData(selectedYear, lang),
    latestYearNew: latestAnnual?.newStations ?? 0,
    latestYearGrowthPct: latestAnnual?.yoyGrowthPct ?? null,
  };
}

export function formatGrowthTag(pct: number | null, lang: AppLanguage): string {
  if (pct === null) {
    return t(lang, 'መነሻ ዓመት', 'Baseline');
  }
  return `+${pct}% ${t(lang, 'ዓመታዊ እድገት', 'YoY')}`;
}
