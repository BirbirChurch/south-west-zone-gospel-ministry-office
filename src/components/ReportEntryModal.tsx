import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type {
  EvangelismMetrics,
  Missionary,
  MissionaryYearReport,
  QuarterKey,
} from '../types/mission';
import { emptyMetrics } from '../data/initialData';
import {
  getActivityLabel,
  getCategoryLabel,
  getQuarterLabel,
  getAnnualMetrics,
  getHalfYearMetrics,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface ReportEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  missionaries: Missionary[];
  reports: MissionaryYearReport[];
  availableYears: string[];
  initialMissionaryId?: string;
  initialYear: string;
  initialQuarter?: QuarterKey;
  onSaveQuarter: (
    missionaryId: string,
    year: string,
    quarter: QuarterKey,
    metrics: EvangelismMetrics
  ) => void;
}

const ACTIVITY_KEYS: Array<keyof EvangelismMetrics> = [
  'witnessed',
  'saved',
  'restored',
  'baptized',
  'discipleship',
];

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export const ReportEntryModal: React.FC<ReportEntryModalProps> = ({
  isOpen,
  onClose,
  missionaries,
  reports,
  availableYears,
  initialMissionaryId,
  initialYear,
  initialQuarter = 'Q1',
  onSaveQuarter,
}) => {
  const { lang } = useLanguage();
  const [missionaryId, setMissionaryId] = useState(
    initialMissionaryId || missionaries[0]?.id || ''
  );
  const [year, setYear] = useState(initialYear);
  const [customYear, setCustomYear] = useState('');
  const [quarter, setQuarter] = useState<QuarterKey>(initialQuarter);
  const [metrics, setMetrics] = useState<EvangelismMetrics>(emptyMetrics());
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMissionaryId(initialMissionaryId || missionaries[0]?.id || '');
    setYear(initialYear);
    setQuarter(initialQuarter);
    setCustomYear('');
    setSavedNotice(false);
  }, [isOpen, initialMissionaryId, initialYear, initialQuarter, missionaries]);

  const activeYear = customYear.trim() || year;
  const currentReport = reports.find(
    (r) => r.missionaryId === missionaryId && r.year === activeYear
  );

  useEffect(() => {
    if (!isOpen) return;
    const existing = currentReport?.quarters[quarter];
    setMetrics(existing ? JSON.parse(JSON.stringify(existing)) : emptyMetrics());
  }, [isOpen, missionaryId, activeYear, quarter, currentReport]);

  if (!isOpen) return null;

  const selectedMissionary = missionaries.find((m) => m.id === missionaryId);
  const previewReport: MissionaryYearReport = currentReport
    ? {
        ...currentReport,
        quarters: {
          ...currentReport.quarters,
          [quarter]: metrics,
        },
      }
    : {
        id: 'preview',
        missionaryId,
        year: activeYear,
        updatedAt: '',
        quarters: {
          Q1: emptyMetrics(),
          Q2: emptyMetrics(),
          Q3: emptyMetrics(),
          Q4: emptyMetrics(),
          [quarter]: metrics,
        },
      };

  const h1 = getHalfYearMetrics(previewReport, 1);
  const h2 = getHalfYearMetrics(previewReport, 2);
  const annual = getAnnualMetrics(previewReport);

  const handleFieldChange = (
    activity: keyof EvangelismMetrics,
    gender: 'male' | 'female',
    value: string
  ) => {
    const num = Math.max(0, parseInt(value || '0', 10) || 0);
    setMetrics((prev) => ({
      ...prev,
      [activity]: {
        ...prev[activity],
        [gender]: num,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionaryId || !activeYear) return;
    onSaveQuarter(missionaryId, activeYear, quarter, metrics);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {t(
                lang,
                'የሚሽነሪ ሩብ ዓመት ሪፖርት መሙያ እና ማስተካከያ',
                'Missionary Quarterly Report Entry & Editor'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'የተመዘገበው መረጃ በወንጌል አገልግሎት፣ በመንፈሳዊ ዘርፍ እና በአስተዳደር ገጾች ቀጥታ ይታያል።',
                'Saved records sync live across Gospel Ministry, Spiritual Sector, and Administration pages.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={t(lang, 'ዝጋ', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'የሚሽነሪ ስም', 'Missionary Name')}
              </label>
              <select
                value={missionaryId}
                onChange={(e) => setMissionaryId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {missionaries.map((m) => (
                  <option key={m.id} value={m.id}>
                    {txData(m.fullName, lang)} ({getCategoryLabel(m.category, lang)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(
                  lang,
                  'የሪፖርት ዓመት',
                  'Reporting Year'
                )}
              </label>
              <select
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setCustomYear('');
                }}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {txData(y, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'ወይም ሌላ ዓመት ጻፍ (አማራጭ)', 'Or Enter Custom Year (Optional)')}
              </label>
              <input
                type="text"
                value={customYear}
                onChange={(e) => setCustomYear(e.target.value)}
                placeholder={t(lang, 'ለምሳሌ፡ 2017 ወይም 2022', 'e.g. 2017 or 2022')}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {selectedMissionary && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              <span className="font-semibold text-slate-900">
                {txData(selectedMissionary.fullName, lang)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getCategoryLabel(selectedMissionary.category, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t(lang, 'የአገልግሎት ቦታ:', 'Field Location:')}{' '}
                {txData(selectedMissionary.fieldLocation, lang)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(lang, 'ላኪ አጥቢያ:', 'Sending Church:')}{' '}
                {txData(selectedMissionary.sendingChurchName, lang)}
              </span>
            </div>
          )}

          {/* Quarter selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'ሩብ ዓመት ይምረጡ', 'Select Quarter')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-slate-100 rounded-xl">
              {QUARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuarter(q)}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    quarter === q
                      ? 'bg-[#0f2922] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  {getQuarterLabel(q, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* 5 Detailed Activities */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ዝርዝር የወንጌል ተግባር', 'Evangelism Activity')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3 w-28">
                    {t(lang, 'ወንድ', 'Male')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3 w-28">
                    {t(lang, 'ሴት', 'Female')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3 w-24">
                    {t(lang, 'ድምር', 'Total')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ACTIVITY_KEYS.map((key) => {
                  const row = metrics[key];
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {getActivityLabel(key, lang)}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={row.male}
                          onChange={(e) => handleFieldChange(key, 'male', e.target.value)}
                          className="w-full min-h-[40px] rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-num text-sm focus:border-emerald-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={row.female}
                          onChange={(e) => handleFieldChange(key, 'female', e.target.value)}
                          className="w-full min-h-[40px] rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-num text-sm focus:border-emerald-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-num font-bold text-slate-900">
                        {sumGender(row)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Live Half-year and Annual Summary Preview */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-800">
                {t(
                  lang,
                  `በግማሽ ዓመት እና በአንድ ዓመት ቀጥታ ማጠቃለያ (${txData(activeYear, lang)})`,
                  `Live Half-Year & Full-Year Summary (${txData(activeYear, lang)})`
                )}
              </h3>
              <span className="text-xs text-slate-500">
                {t(lang, 'ወንድ + ሴት = ድምር', 'Male + Female = Total')}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="font-semibold text-slate-700">
                  {t(lang, '1ኛ ግማሽ ዓመት (1ኛ + 2ኛ ሩብ)', '1st Half (Q1 + Q2)')}
                </div>
                <div className="mt-2 space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span>{t(lang, 'የተመሰከረላቸው:', 'Witnessed:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h1.witnessed)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'የዳኑ / የተጠመቁ:', 'Saved / Baptized:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h1.saved)} / {sumGender(h1.baptized)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'ደቀመዝሙርነት:', 'Discipleship:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h1.discipleship)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="font-semibold text-slate-700">
                  {t(lang, '2ኛ ግማሽ ዓመት (3ኛ + 4ኛ ሩብ)', '2nd Half (Q3 + Q4)')}
                </div>
                <div className="mt-2 space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span>{t(lang, 'የተመሰከረላቸው:', 'Witnessed:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h2.witnessed)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'የዳኑ / የተጠመቁ:', 'Saved / Baptized:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h2.saved)} / {sumGender(h2.baptized)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'ደቀመዝሙርነት:', 'Discipleship:')}</span>
                    <span className="font-num font-semibold text-slate-900">
                      {sumGender(h2.discipleship)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="font-bold text-emerald-950">
                  {t(lang, 'የአንድ ዓመት ጠቅላላ ድምር', 'Full Year Total')}
                </div>
                <div className="mt-2 space-y-1 text-emerald-900">
                  <div className="flex justify-between">
                    <span>{t(lang, 'የተመሰከረላቸው:', 'Witnessed:')}</span>
                    <span className="font-num font-bold">{sumGender(annual.witnessed)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'የዳኑ / የተጠመቁ:', 'Saved / Baptized:')}</span>
                    <span className="font-num font-bold">
                      {sumGender(annual.saved)} / {sumGender(annual.baptized)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'በንስሐ / ደቀመዝሙር:', 'Restored / Discipleship:')}</span>
                    <span className="font-num font-bold">
                      {sumGender(annual.restored)} / {sumGender(annual.discipleship)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              {savedNotice && (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {getQuarterLabel(quarter, lang)}{' '}
                    {t(lang, 'ሪፖርት ተቀምጧል!', 'report saved!')}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {t(lang, 'ዝጋ', 'Close')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#0f2922] text-sm font-semibold text-white hover:bg-[#163b31] transition-colors whitespace-nowrap"
              >
                {t(lang, 'ሪፖርቱን አስቀምጥ', 'Save Report')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
