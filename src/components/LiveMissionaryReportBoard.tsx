import React, { useMemo, useState } from 'react';
import { Calendar, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import type {
  EvangelismMetrics,
  Fellowship,
  Missionary,
  MissionaryCategory,
  MissionaryYearReport,
  QuarterKey,
} from '../types/mission';
import {
  aggregateMetricsAcrossReports,
  formatNumber,
  getActivityLabel,
  getAnnualMetrics,
  getCategoryLabel,
  getHalfYearMetrics,
  sumGender,
} from '../utils/calculations';
import { emptyMetrics } from '../data/initialData';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface LiveMissionaryReportBoardProps {
  contextLabel: string;
  missionaries: Missionary[];
  fellowships: Fellowship[];
  reports: MissionaryYearReport[];
  selectedYear: string;
  availableYears: string[];
  onYearChange: (year: string) => void;
  onAddYear: (yearLabel: string) => void;
  onOpenEntryModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport?: (reportId: string) => void;
}

type PeriodView = 'ANNUAL' | 'H1' | 'H2' | 'Q1' | 'Q2' | 'Q3' | 'Q4';

const ACTIVITY_KEYS: Array<keyof EvangelismMetrics> = [
  'witnessed',
  'saved',
  'restored',
  'baptized',
  'discipleship',
];

export const LiveMissionaryReportBoard: React.FC<LiveMissionaryReportBoardProps> = ({
  contextLabel,
  missionaries,
  fellowships,
  reports,
  selectedYear,
  availableYears,
  onYearChange,
  onAddYear,
  onOpenEntryModal,
  onDeleteReport,
}) => {
  const { lang } = useLanguage();
  const [period, setPeriod] = useState<PeriodView>('ANNUAL');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MissionaryCategory>('all');
  const [search, setSearch] = useState('');
  const [newYearInput, setNewYearInput] = useState('');
  const [showAddYear, setShowAddYear] = useState(false);
  const [confirmDeleteReport, setConfirmDeleteReport] = useState<{
    reportId: string;
    missionaryName: string;
  } | null>(null);

  const PERIOD_OPTIONS: Array<{ id: PeriodView; label: string }> = [
    { id: 'ANNUAL', label: t(lang, 'የአንድ ዓመት ጠቅላላ', 'Full Year') },
    { id: 'H1', label: t(lang, '1ኛ ግማሽ ዓመት (1+2)', '1st Half (Q1+Q2)') },
    { id: 'H2', label: t(lang, '2ኛ ግማሽ ዓመት (3+4)', '2nd Half (Q3+Q4)') },
    { id: 'Q1', label: t(lang, '1ኛ ሩብ ዓመት', 'Q1') },
    { id: 'Q2', label: t(lang, '2ኛ ሩብ ዓመት', 'Q2') },
    { id: 'Q3', label: t(lang, '3ኛ ሩብ ዓመት', 'Q3') },
    { id: 'Q4', label: t(lang, '4ኛ ሩብ ዓመት', 'Q4') },
  ];

  const filteredMissionaries = useMemo(() => {
    return missionaries.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const felName =
          fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
        return (
          m.fullName.toLowerCase().includes(q) ||
          txData(m.fullName, 'en').toLowerCase().includes(q) ||
          m.fieldLocation.toLowerCase().includes(q) ||
          txData(m.fieldLocation, 'en').toLowerCase().includes(q) ||
          felName.toLowerCase().includes(q) ||
          txData(felName, 'en').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [missionaries, fellowships, categoryFilter, search]);

  const yearReports = useMemo(() => {
    const ids = new Set(filteredMissionaries.map((m) => m.id));
    return reports.filter((r) => r.year === selectedYear && ids.has(r.missionaryId));
  }, [reports, selectedYear, filteredMissionaries]);

  const totals = useMemo(
    () => aggregateMetricsAcrossReports(yearReports, period),
    [yearReports, period]
  );

  const getMetricsForMissionary = (missionaryId: string): EvangelismMetrics => {
    const rep = reports.find((r) => r.missionaryId === missionaryId && r.year === selectedYear);
    if (!rep) return emptyMetrics();
    if (period === 'ANNUAL') return getAnnualMetrics(rep);
    if (period === 'H1') return getHalfYearMetrics(rep, 1);
    if (period === 'H2') return getHalfYearMetrics(rep, 2);
    return rep.quarters[period];
  };

  const handleCreateYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newYearInput.trim()) return;
    onAddYear(newYearInput.trim());
    setNewYearInput('');
    setShowAddYear(false);
  };

  const maleShort = t(lang, 'ወ', 'M');
  const femaleShort = t(lang, 'ሴ', 'F');
  const totalShort = t(lang, 'ድምር', 'Total');

  return (
    <section className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-emerald-800">{contextLabel}</div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                `የሚሽነሪዎች ሩብ ዓመት፣ ግማሽ ዓመት እና ዓመታዊ ሪፖርት (${txData(selectedYear, lang)})`,
                `Missionaries Quarterly, Half-Year & Annual Report (${txData(selectedYear, lang)})`
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {t(
                lang,
                'ለእያንዳንዱ ሚሽነሪ ከ1ኛ እስከ 4ኛ ሩብ ዓመት የተመዘገቡ ዝርዝር ተግባራት (ወንድ / ሴት / ድምር) ቀጥታ ማጠቃለያ።',
                'Live summary of Q1–Q4 evangelism activities per missionary (Male / Female / Total).'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg px-2.5 py-1.5 border border-slate-200">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
              <select
                value={selectedYear}
                onChange={(e) => onYearChange(e.target.value)}
                aria-label={t(lang, 'የሪፖርት ዓመት', 'Reporting Year')}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none min-h-[32px]"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {txData(y, lang)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowAddYear((v) => !v)}
              className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {t(lang, '+ ዓመት ጨምር', '+ Add Year')}
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenEntryModal(
                  filteredMissionaries[0]?.id,
                  period === 'Q1' || period === 'Q2' || period === 'Q3' || period === 'Q4'
                    ? period
                    : 'Q1'
                )
              }
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'ሪፖርት አስገባ / አርም', 'Add / Edit Report')}</span>
            </button>
          </div>
        </div>

        {showAddYear && (
          <form onSubmit={handleCreateYear} className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newYearInput}
              onChange={(e) => setNewYearInput(e.target.value)}
              placeholder={t(lang, 'አዲስ ዓመት (ለምሳሌ 2016 ወይም 2022)', 'New year (e.g. 2016 or 2022)')}
              className="min-h-[40px] w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              {t(lang, 'ዓመቱን ጨምር', 'Add Year')}
            </button>
          </form>
        )}

        {/* Filter bar */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | MissionaryCategory)
              }
              aria-label={t(lang, 'የሚሽነሪ ምድብ', 'Missionary Category')}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">{t(lang, 'ሁሉም የሚሽነሪ ምድቦች', 'All Missionary Categories')}</option>
              <option value="international">{getCategoryLabel('international', lang)}</option>
              <option value="national">{getCategoryLabel('national', lang)}</option>
              <option value="regional">{getCategoryLabel('regional', lang)}</option>
              <option value="local">{getCategoryLabel('local', lang)}</option>
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'ሚሽነሪ ወይም ሕብረት ፈልግ...', 'Search missionary or fellowship...')}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 5 Activity Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {ACTIVITY_KEYS.map((key) => {
          const val = totals[key];
          return (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between"
            >
              <div className="text-xs font-medium text-slate-600 leading-snug">
                {getActivityLabel(key, lang)}
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold font-num text-slate-900">
                  {formatNumber(sumGender(val))}
                </span>
                <span className="text-[11px] font-num text-slate-500">
                  {maleShort} {formatNumber(val.male)} · {femaleShort} {formatNumber(val.female)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Per-Missionary Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-left font-semibold px-4 py-3 sticky left-0 bg-slate-50 z-10 min-w-[200px]">
                  {t(lang, 'ሚሽነሪ / ምድብ / ሕብረት', 'Missionary / Category / Fellowship')}
                </th>
                {ACTIVITY_KEYS.map((key) => (
                  <th
                    key={key}
                    colSpan={3}
                    className="text-center font-semibold px-2 py-2 border-l border-slate-200"
                  >
                    {getActivityLabel(key, lang)}
                  </th>
                ))}
                <th className="text-center font-semibold px-3 py-2 border-l border-slate-200">
                  {t(lang, 'ማስተካከያ', 'Edit')}
                </th>
              </tr>
              <tr className="bg-slate-50/60 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="text-left px-4 py-1.5 sticky left-0 bg-slate-50/90 z-10">
                  {PERIOD_OPTIONS.find((p) => p.id === period)?.label}
                </th>
                {ACTIVITY_KEYS.map((key) => (
                  <React.Fragment key={key}>
                    <th className="text-right font-medium px-2 py-1.5 border-l border-slate-200">
                      {maleShort}
                    </th>
                    <th className="text-right font-medium px-2 py-1.5">{femaleShort}</th>
                    <th className="text-right font-bold px-2 py-1.5 text-slate-800">
                      {totalShort}
                    </th>
                  </React.Fragment>
                ))}
                <th className="px-3 py-1.5 border-l border-slate-200"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMissionaries.length === 0 ? (
                <tr>
                  <td colSpan={17} className="px-6 py-10 text-center text-sm text-slate-500">
                    {t(
                      lang,
                      'በተመረጠው ማጣሪያ የተገኘ ሚሽነሪ የለም።',
                      'No missionaries match the current filter.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredMissionaries.map((m) => {
                  const mMetrics = getMetricsForMissionary(m.id);
                  const felName =
                    fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                        <div className="font-semibold text-slate-900">
                          {txData(m.fullName, lang)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span>{getCategoryLabel(m.category, lang)}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{txData(felName, lang)}</span>
                        </div>
                      </td>
                      {ACTIVITY_KEYS.map((key) => {
                        const cell = mMetrics[key];
                        return (
                          <React.Fragment key={key}>
                            <td className="text-right font-num px-2 py-3 text-slate-600 border-l border-slate-100">
                              {formatNumber(cell.male)}
                            </td>
                            <td className="text-right font-num px-2 py-3 text-slate-600">
                              {formatNumber(cell.female)}
                            </td>
                            <td className="text-right font-num font-bold px-2 py-3 text-slate-900 bg-slate-50/40">
                              {formatNumber(sumGender(cell))}
                            </td>
                          </React.Fragment>
                        );
                      })}
                      <td className="px-3 py-2 text-center border-l border-slate-100">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenEntryModal(
                                m.id,
                                period === 'Q1' || period === 'Q2' || period === 'Q3' || period === 'Q4'
                                  ? period
                                  : 'Q1'
                              )
                            }
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t(lang, 'አርም', 'Edit')}</span>
                          </button>
                          {onDeleteReport && (() => {
                            const rep = reports.find(
                              (r) => r.missionaryId === m.id && r.year === selectedYear
                            );
                            if (!rep) return null;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteReport({
                                    reportId: rep.id,
                                    missionaryName: txData(m.fullName, lang),
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                                title={t(lang, 'የዓመቱን ሪፖርት ሰርዝ', 'Delete year report')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold">
                <td className="px-4 py-3 sticky left-0 bg-[#0f2922] z-10">
                  {t(
                    lang,
                    `ጠቅላላ ድምር (${filteredMissionaries.length} ሚሽነሪዎች)`,
                    `Total (${filteredMissionaries.length} missionaries)`
                  )}
                </td>
                {ACTIVITY_KEYS.map((key) => {
                  const cell = totals[key];
                  return (
                    <React.Fragment key={key}>
                      <td className="text-right font-num px-2 py-3 border-l border-white/15">
                        {formatNumber(cell.male)}
                      </td>
                      <td className="text-right font-num px-2 py-3">
                        {formatNumber(cell.female)}
                      </td>
                      <td className="text-right font-num font-bold px-2 py-3 bg-white/10">
                        {formatNumber(sumGender(cell))}
                      </td>
                    </React.Fragment>
                  );
                })}
                <td className="px-3 py-3 border-l border-white/15 text-center text-[11px] text-emerald-200">
                  {PERIOD_OPTIONS.find((p) => p.id === period)?.label}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {confirmDeleteReport && onDeleteReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'የዚህን ዓመት ሪፖርት ለመሰረዝ እርግጠኛ ነዎት?', 'Delete this year report?')}
            </h3>
            <p className="text-xs text-slate-600">
              {confirmDeleteReport.missionaryName} · {txData(selectedYear, lang)}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteReport(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReport(confirmDeleteReport.reportId);
                  setConfirmDeleteReport(null);
                }}
                className="min-h-[38px] px-4 rounded-lg bg-red-700 text-xs font-semibold text-white"
              >
                {t(lang, 'አዎ፣ ሰርዝ', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
