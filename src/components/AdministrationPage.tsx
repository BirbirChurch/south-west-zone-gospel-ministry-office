import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Wallet, X } from 'lucide-react';
import type { MissionStoreData, Missionary, QuarterKey } from '../types/mission';
import {
  countMissionariesByGender,
  evaluateSalaryStatus,
  formatBirr,
  getCategoryLabel,
} from '../utils/calculations';
import { LiveMissionaryReportBoard } from './LiveMissionaryReportBoard';
import { IncomeExpenseAndCommitteePanel } from './MinistryCharterSection';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface AdministrationPageProps {
  data: MissionStoreData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  onAddYear: (yearLabel: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport?: (reportId: string) => void;
  onUpdateMissionarySalary: (
    missionaryId: string,
    patch: Pick<Missionary, 'requiredMonthlySalary' | 'actualMonthlySalary' | 'zoneMonthlySupplement'>
  ) => void;
}

export const AdministrationPage: React.FC<AdministrationPageProps> = ({
  data,
  selectedYear,
  onYearChange,
  onAddYear,
  onOpenReportModal,
  onDeleteReport,
  onUpdateMissionarySalary,
}) => {
  const { lang } = useLanguage();
  const [salaryFilter, setSalaryFilter] = useState<'all' | 'adequate' | 'below'>('all');
  const [editingSalaryMissionary, setEditingSalaryMissionary] = useState<Missionary | null>(null);
  const [requiredSalaryInput, setRequiredSalaryInput] = useState(0);
  const [actualSalaryInput, setActualSalaryInput] = useState(0);
  const [zoneSupplementInput, setZoneSupplementInput] = useState(0);

  const salaryRows = useMemo(() => {
    return data.missionaries.map((m) => {
      const fellowship =
        data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
      return {
        missionary: m,
        fellowship,
        status: evaluateSalaryStatus(m),
      };
    });
  }, [data.missionaries, data.fellowships]);

  const adequateCount = salaryRows.filter((r) => r.status.isAdequate).length;
  const belowCount = salaryRows.length - adequateCount;
  const totalRequiredMonthly = data.missionaries.reduce(
    (sum, m) => sum + (m.requiredMonthlySalary || 0),
    0
  );
  const totalPaidMonthly = data.missionaries.reduce(
    (sum, m) => sum + (m.actualMonthlySalary || 0),
    0
  );
  const totalShortfallMonthly = salaryRows.reduce(
    (sum, r) => sum + r.status.shortfall,
    0
  );

  const filteredSalaryRows = salaryRows.filter((r) => {
    if (salaryFilter === 'adequate') return r.status.isAdequate;
    if (salaryFilter === 'below') return !r.status.isAdequate;
    return true;
  });

  const combinedSentCounts = useMemo(
    () => countMissionariesByGender(data.missionaries),
    [data.missionaries]
  );

  const openSalaryEdit = (m: Missionary) => {
    setEditingSalaryMissionary(m);
    setRequiredSalaryInput(m.requiredMonthlySalary);
    setActualSalaryInput(m.actualMonthlySalary);
    setZoneSupplementInput(m.zoneMonthlySupplement);
  };

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSalaryMissionary) return;
    onUpdateMissionarySalary(editingSalaryMissionary.id, {
      requiredMonthlySalary: requiredSalaryInput,
      actualMonthlySalary: actualSalaryInput,
      zoneMonthlySupplement: zoneSupplementInput,
    });
    setEditingSalaryMissionary(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="text-xs font-semibold text-emerald-800">
          {t(lang, 'የአስተዳደርና የገንዘብ ድጋፍ ክትትል ገጽ', 'Administration & Financial Support Tracking')}
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-0.5">
          {t(
            lang,
            'የአስተዳደር፣ የሕብረቶች ስርጭት እና የደመወዝ ማወቂያ ገጽ',
            'Administration, Fellowship Distribution & Salary Adequacy'
          )}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {t(
            lang,
            'የሚሽነሪዎች ሪፖርት ቀጥታ እይታ፣ ከእያንዳንዱ ሕብረት የተላኩ ሚሽነሪዎች ብዛት (ወ/ሴ/ድምር) እና እንደ አካባቢ ሁኔታ የሚከፍሉ እና ከተፈለገው በታች የሚከፍሉ አጥቢያዎች መለያ።',
            'Live missionary report board, sent missionaries per fellowship (Male/Female/Total), and detector for adequate vs. underpaid sending churches.'
          )}
        </p>
      </div>

      {/* Financial Support & Salary Adequacy Detector */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t(lang, 'ወርሃዊ የሚያስፈልግ ድምር', 'Monthly Required Total')}</span>
              <Wallet className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold font-num text-slate-900">
              {formatBirr(totalRequiredMonthly, lang)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'እንደ አካባቢ ሁኔታ የተተመነ', 'Benchmarked by field living cost')}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">
              {t(lang, 'በአጥቢያዎች እየተከፈለ ያለ', 'Currently Paid by Churches')}
            </div>
            <div className="mt-1.5 text-xl font-bold font-num text-emerald-800">
              {formatBirr(totalPaidMonthly, lang)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'ወርሃዊ መደበኛ ድጋፍ', 'Regular monthly support')}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">
              {t(lang, 'እንደ አካባቢ ሁኔታ የሚከፍሉ አጥቢያዎች', 'Adequately Paying Churches')}
            </div>
            <div className="mt-1.5 text-xl font-bold font-num text-emerald-700">
              {adequateCount} {t(lang, 'ሚሽነሪዎች', 'Missionaries')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'ሙሉ ደመወዝ የተሟላላቸው', 'Full required salary met')}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">
              {t(lang, 'ከተፈለገው በታች የሚከፍሉ አጥቢያዎች', 'Underpaid Sending Churches')}
            </div>
            <div className="mt-1.5 text-xl font-bold font-num text-red-700">
              {belowCount} ({formatBirr(totalShortfallMonthly, lang)}{' '}
              {t(lang, 'ጉድለት', 'Shortfall')})
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'ልዩ ክትትል እና ድጋፍ የሚያስፈልጋቸው', 'Requiring follow-up & supplement')}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'የገንዘብ ድጋፍ ክትትል እና የአጥቢያ ደመወዝ ክፍያ ማወቂያ',
                  'Financial Support & Sending Church Salary Detector'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  lang,
                  'እንደ አካባቢው ሁኔታ በቂ የሚከፍሉ አጥቢያዎችን እና ከተፈለገው በታች የሚከፍሉ አጥቢያዎችን በቀጥታ ይለያል።',
                  'Automatically identifies churches paying adequate support vs. paying below local requirements.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSalaryFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  salaryFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t(lang, 'ሁሉም', 'All')} ({salaryRows.length})
              </button>
              <button
                type="button"
                onClick={() => setSalaryFilter('adequate')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  salaryFilter === 'adequate'
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {t(lang, 'በቂ የሚከፍሉ', 'Adequate')} ({adequateCount})
              </button>
              <button
                type="button"
                onClick={() => setSalaryFilter('below')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  salaryFilter === 'below'
                    ? 'bg-white text-red-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {t(lang, 'ከተፈለገው በታች', 'Below Required')} ({belowCount})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ሚሽነሪ / ምድብ', 'Missionary / Category')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ላኪ ሕብረት እና አጥቢያ', 'Sending Fellowship & Church')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'የሚያስፈልግ (በአካባቢ ሁኔታ)', 'Required Salary')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'አጥቢያው የሚከፍለው', 'Church Paid')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'ጉድለት', 'Shortfall')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'የቀጠና ተጨማሪ ድጋፍ', 'Zone Supplement')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'የአጥቢያው የክፍያ ደረጃ', 'Church Payment Status')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'ማስተካከያ', 'Edit')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSalaryRows.map(({ missionary, fellowship, status }) => (
                  <tr key={missionary.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {txData(missionary.fullName, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {getCategoryLabel(missionary.category, lang)} ·{' '}
                        {txData(missionary.fieldLocation, lang)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {txData(missionary.sendingChurchName, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500">{txData(fellowship, lang)}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      {formatBirr(missionary.requiredMonthlySalary, lang)}
                    </td>
                    <td className="px-4 py-3 text-right font-num font-bold text-slate-900">
                      {formatBirr(missionary.actualMonthlySalary, lang)}
                    </td>
                    <td className="px-4 py-3 text-right font-num font-bold">
                      {status.shortfall > 0 ? (
                        <span className="text-red-700">
                          -{formatBirr(status.shortfall, lang)}
                        </span>
                      ) : (
                        <span className="text-slate-400">{formatBirr(0, lang)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-emerald-800">
                      {formatBirr(missionary.zoneMonthlySupplement, lang)}
                    </td>
                    <td className="px-4 py-3">
                      {status.isAdequate ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t(lang, 'እንደ አካባቢ ሁኔታ በቂ የሚከፍል', 'Adequate by Local Cost')}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{t(lang, 'ከተፈለገው በታች የሚከፍል', 'Below Required Level')}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openSalaryEdit(missionary)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t(lang, 'ክፍያ አርም', 'Edit Pay')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Missionaries Sent Per Fellowship + Combined Zone Total */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            {t(
              lang,
              'ከየትኛው ሕብረት የተላኩ ሚሽነሪዎች (ወንድ / ሴት / ድምር) እና የሁሉም ሕብረቶች ማጠቃለያ',
              'Sent Missionaries Per Fellowship (Male / Female / Total) & Combined Summary'
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              lang,
              'የመረጃ አያያዙን በተሻለ ሁኔታ ለማቀናጀት ከእያንዳንዱ ሕብረት የተላኩ ሚሽነሪዎች እና የሁሉም ሕብረቶች ድምር',
              'Breakdown by missionary category and gender sent by each fellowship across the zone'
            )}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'ሕብረት', 'Fellowship')}
                </th>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'አካባቢ / ዞን', 'Area / Zone')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ዓለም አቀፋዊ', 'International')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'አገር አቀፋዊ', 'National')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ክልላዊ', 'Regional')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'አከባቢያዊ', 'Local')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ወንድ', 'Male')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ሴት', 'Female')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ጠቅላላ ድምር', 'Grand Total')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.fellowships.map((f) => {
                const list = data.missionaries.filter((m) => m.sendingFellowshipId === f.id);
                const counts = countMissionariesByGender(list);
                return (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {txData(f.name, lang)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{txData(f.zoneArea, lang) || '-'}</td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      {list.filter((m) => m.category === 'international').length}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      {list.filter((m) => m.category === 'national').length}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      {list.filter((m) => m.category === 'regional').length}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      {list.filter((m) => m.category === 'local').length}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">{counts.male}</td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">{counts.female}</td>
                    <td className="px-4 py-3 text-right font-num font-bold text-slate-900">
                      {counts.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold">
                <td className="px-4 py-3" colSpan={2}>
                  {t(lang, 'የሁሉም ሕብረቶች በአንድ ላይ ጠቅላላ ድምር', 'Combined Total (All Fellowships)')}
                </td>
                <td className="px-4 py-3 text-right font-num">
                  {data.missionaries.filter((m) => m.category === 'international').length}
                </td>
                <td className="px-4 py-3 text-right font-num">
                  {data.missionaries.filter((m) => m.category === 'national').length}
                </td>
                <td className="px-4 py-3 text-right font-num">
                  {data.missionaries.filter((m) => m.category === 'regional').length}
                </td>
                <td className="px-4 py-3 text-right font-num">
                  {data.missionaries.filter((m) => m.category === 'local').length}
                </td>
                <td className="px-4 py-3 text-right font-num">{combinedSentCounts.male}</td>
                <td className="px-4 py-3 text-right font-num">{combinedSentCounts.female}</td>
                <td className="px-4 py-3 text-right font-num font-bold bg-white/15">
                  {combinedSentCounts.total}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Income (10% Rules), Expenses & 3-Signatory Local Committee Guidelines */}
      <IncomeExpenseAndCommitteePanel defaultExpanded={false} />

      {/* Live Synced Missionary Report Board in Administration Page */}
      <LiveMissionaryReportBoard
        contextLabel={t(
          lang,
          'የአስተዳደር ገጽ — ቀጥታ የሚታይ የሚሽነሪዎች ሪፖርት',
          'Administration — Live Synced Missionary Report Board'
        )}
        missionaries={data.missionaries}
        fellowships={data.fellowships}
        reports={data.reports}
        selectedYear={selectedYear}
        availableYears={data.availableYears}
        onYearChange={onYearChange}
        onAddYear={onAddYear}
        onOpenEntryModal={onOpenReportModal}
        onDeleteReport={onDeleteReport}
      />

      {/* Salary Edit Modal */}
      {editingSalaryMissionary && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {t(lang, 'የደመወዝ እና የገንዘብ ድጋፍ ማስተካከያ', 'Edit Salary & Financial Support')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {txData(editingSalaryMissionary.fullName, lang)} ·{' '}
                  {txData(editingSalaryMissionary.sendingChurchName, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSalaryMissionary(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSalary} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'እንደ አካባቢ ሁኔታ የሚያስፈልግ ወርሃዊ ደመወዝ (ብር)',
                    'Required Monthly Salary by Field Cost (ETB)'
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  value={requiredSalaryInput}
                  onChange={(e) => setRequiredSalaryInput(parseInt(e.target.value || '0', 10) || 0)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'ላኪው አጥቢያ እየከፈለ ያለው ወርሃዊ ደመወዝ (ብር)',
                    'Monthly Salary Paid by Sending Church (ETB)'
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  value={actualSalaryInput}
                  onChange={(e) => setActualSalaryInput(parseInt(e.target.value || '0', 10) || 0)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'ከቀጠና ሚሽን ክፍል የሚጨመር ወርሃዊ ድጋፍ (ብር)',
                    'Zone Mission Monthly Supplement (ETB)'
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  value={zoneSupplementInput}
                  onChange={(e) => setZoneSupplementInput(parseInt(e.target.value || '0', 10) || 0)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                />
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                {actualSalaryInput >= requiredSalaryInput ? (
                  <span className="font-semibold text-emerald-800">
                    {t(
                      lang,
                      'ሁኔታ፦ እንደ አካባቢ ሁኔታ በቂ የሚከፍል አጥቢያ',
                      'Status: Paying adequate salary by local standards'
                    )}
                  </span>
                ) : (
                  <span className="font-semibold text-red-700">
                    {t(
                      lang,
                      `ሁኔታ፦ ከተፈለገው በታች የሚከፍል አጥቢያ (ጉድለት ${formatBirr(requiredSalaryInput - actualSalaryInput, lang)})`,
                      `Status: Paying below required level (Shortfall ${formatBirr(requiredSalaryInput - actualSalaryInput, lang)})`
                    )}
                  </span>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSalaryMissionary(null)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
