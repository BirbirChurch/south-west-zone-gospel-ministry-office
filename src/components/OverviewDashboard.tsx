import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardList,
  Download,
  Plus,
  Users,
} from 'lucide-react';
import type { MissionStoreData, MissionaryCategory, NavSection, QuarterKey } from '../types/mission';
import {
  aggregateFellowships,
  aggregateMetricsAcrossReports,
  countMissionariesByGender,
  evaluateSalaryStatus,
  formatBirr,
  formatNumber,
  getCategoryLabel,
  getQuarterLabel,
  pct,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import { StationGrowthChart } from './StationGrowthChart';
import { CHARTER_MOTTO, ZONE_DEPLOYMENT_TOTALS } from '../data/ministryCharterData';
import { computeDocumentTotals } from '../utils/planImportExport';

interface OverviewDashboardProps {
  data: MissionStoreData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenCharter?: () => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onExportExcel: () => void;
}

const CATEGORIES: MissionaryCategory[] = ['international', 'national', 'regional', 'local'];

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  data,
  selectedYear,
  onYearChange,
  onNavigate,
  onOpenCharter,
  onOpenReportModal,
  onExportExcel,
}) => {
  const { lang } = useLanguage();
  const zoneTotals = useMemo(() => aggregateFellowships(data.fellowships), [data.fellowships]);
  const missionaryGender = useMemo(
    () => countMissionariesByGender(data.missionaries),
    [data.missionaries]
  );

  const yearReports = useMemo(
    () => data.reports.filter((r) => r.year === selectedYear),
    [data.reports, selectedYear]
  );

  const annualTotals = useMemo(
    () => aggregateMetricsAcrossReports(yearReports, 'ANNUAL'),
    [yearReports]
  );

  const quarterlyBreakdown = useMemo(() => {
    const quarters: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];
    return quarters.map((q) => {
      const m = aggregateMetricsAcrossReports(yearReports, q);
      return {
        quarter: q,
        label: getQuarterLabel(q, lang),
        witnessed: sumGender(m.witnessed),
        saved: sumGender(m.saved),
        baptized: sumGender(m.baptized),
        discipleship: sumGender(m.discipleship),
      };
    });
  }, [yearReports, lang]);

  const maxQuarterWitnessed = Math.max(
    1,
    ...quarterlyBreakdown.map((q) => q.witnessed)
  );

  const categorySummary = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const groupMissionaries = data.missionaries.filter((m) => m.category === cat);
      const ids = new Set(groupMissionaries.map((m) => m.id));
      const catReports = yearReports.filter((r) => ids.has(r.missionaryId));
      const annual = aggregateMetricsAcrossReports(catReports, 'ANNUAL');
      const gender = countMissionariesByGender(groupMissionaries);
      const stations = data.plantingStations.filter((s) => ids.has(s.missionaryId));
      return {
        category: cat,
        label: getCategoryLabel(cat, lang),
        missionaryCount: gender,
        saved: sumGender(annual.saved),
        baptized: sumGender(annual.baptized),
        discipleship: sumGender(annual.discipleship),
        stationsStarted: stations.length,
        churchesMatured: stations.filter((s) => s.status === 'church').length,
      };
    });
  }, [data.missionaries, data.plantingStations, yearReports, lang]);

  const underpaidMissionaries = useMemo(() => {
    return data.missionaries
      .map((m) => ({
        missionary: m,
        salary: evaluateSalaryStatus(m),
      }))
      .filter((item) => !item.salary.isAdequate);
  }, [data.missionaries]);

  const totalStationsStarted = data.plantingStations.length;
  const maturedChurches = data.plantingStations.filter((s) => s.status === 'church').length;
  const activeStationsOnly = totalStationsStarted - maturedChurches;

  const totalMembersCount = sumGender(zoneTotals.totalMembers);
  const gmMembersCount = sumGender(zoneTotals.gospelMinistryMembers);
  const activePayingCount = sumGender(zoneTotals.activePayingMembers);

  const maleShort = t(lang, 'ወ', 'M');
  const femaleShort = t(lang, 'ሴ', 'F');

  const planTotals = useMemo(() => {
    const yearPlans = (data.plans || []).filter((p) => p.year === selectedYear);
    const items = yearPlans.flatMap((p) => p.items);
    return {
      docsCount: yearPlans.length,
      zoneDocsCount: yearPlans.filter((p) => p.scopeType === 'zone').length,
      felDocsCount: yearPlans.filter((p) => p.scopeType === 'fellowship').length,
      ...computeDocumentTotals(items),
    };
  }, [data.plans, selectedYear]);

  return (
    <div className="space-y-6">
      {/* Coordinator Identity & Overview Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
              <img
                src="/src/assets/images/coordinator_desta_avatar_1795334273378.jpg"
                alt={txData(data.coordinatorName, lang)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-800">
                {txData(data.departmentName, lang)}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 text-balance">
                {t(lang, 'አስተባባሪ፦', 'Coordinator:')} {txData(data.coordinatorName, lang)}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span>
                  {data.fellowships.length} {t(lang, 'ሕብረቶች', 'Fellowships')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {missionaryGender.total} {t(lang, 'የተላኩ ሚሽነሪዎች', 'Sent Missionaries')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t(lang, 'የሪፖርት ዓመት፦', 'Reporting Year:')} {txData(selectedYear, lang)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedYear}
              onChange={(e) => onYearChange(e.target.value)}
              aria-label={t(lang, 'የሪፖርት ዓመት', 'Reporting Year')}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-700 focus:outline-none"
            >
              {data.availableYears.map((y) => (
                <option key={y} value={y}>
                  {t(lang, 'ዓመት:', 'Year:')} {txData(y, lang)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onOpenReportModal(undefined, 'Q1')}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'አዲስ ሪፖርት አስገባ', 'Add New Report')}</span>
            </button>

            <button
              type="button"
              onClick={onExportExcel}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-800" />
              <span>{t(lang, 'ወደ Excel አውርድ', 'Export to Excel')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Official Gospel Motto & Zone Centennial 5-Year Mandate Strip */}
      <section className="rounded-2xl border border-slate-200 bg-[#0f2922] text-white px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-semibold">
            <span>{CHARTER_MOTTO.scripture[lang]}</span>
            <span aria-hidden="true">·</span>
            <span>{t(lang, 'ከ1968 ዓ/ም ጀምሮ የደቡብ ምዕራብ ቀጠና አገልግሎት', 'Southwest Zone Ministry Since 1968 E.C.')}</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-white">
            {CHARTER_MOTTO.line1[lang]} · {CHARTER_MOTTO.line2[lang]}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <div className="text-emerald-200/90">{t(lang, 'በቀጠናው አሁን ያሉ አገልጋዮች', 'Zone Active Workers')}</div>
            <div className="text-base font-bold font-num text-white mt-0.5">
              {formatNumber(ZONE_DEPLOYMENT_TOTALS.currentActive)}{' '}
              <span className="text-[11px] font-normal text-emerald-200">
                ({t(lang, '62 አከባቢ · 70 ክልል · 41 ብሔራዊ · 2 ሚስዮን', '62 Local · 70 Reg · 41 Nat · 2 Int')})
              </span>
            </div>
          </div>
          <div>
            <div className="text-amber-200">{t(lang, 'የ100ኛ ዓመት 5 ዓመት ዕቅድ', 'Centennial 5-Yr Goal')}</div>
            <div className="text-base font-bold font-num text-amber-300 mt-0.5">
              {formatNumber(ZONE_DEPLOYMENT_TOTALS.fiveYearTarget)}{' '}
              <span className="text-[11px] font-normal text-amber-100">
                ({t(lang, '17 ሚስዮን · 1,000 ብሔራዊ · 2,000 ክልል · 1,500 አከባቢ', '17 Int · 1,000 Nat · 2,000 Reg · 1,500 Loc')})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => (onOpenCharter ? onOpenCharter() : onNavigate('gospel'))}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t(lang, 'ታሪክ፣ መመሪያ እና ዕቅድ', 'Charter & 5-Yr Plan')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'የወንጌል አገልግሎት አባላት (ሁሉም ሕብረቶች)', 'Gospel Ministry Members (All Fellowships)')}</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {formatNumber(gmMembersCount)}{' '}
            <span className="text-sm font-semibold text-emerald-800">
              ({pct(gmMembersCount, totalMembersCount)})
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600 space-y-0.5">
            <div className="font-num">
              {t(lang, 'ወንድ፦', 'Male:')}{' '}
              <span className="font-semibold text-slate-900">
                {formatNumber(zoneTotals.gospelMinistryMembers.male)}
              </span>
              <span aria-hidden="true"> · </span>
              {t(lang, 'ሴት፦', 'Female:')}{' '}
              <span className="font-semibold text-slate-900">
                {formatNumber(zoneTotals.gospelMinistryMembers.female)}
              </span>
              <span aria-hidden="true"> · </span>
              {t(lang, 'ጠቅላላ አባል፦', 'Total Members:')}{' '}
              <span className="font-semibold text-slate-800">
                {formatNumber(totalMembersCount)}
              </span>
            </div>
            <div>
              {t(lang, 'አሁን እየከፈሉ ያሉ፦', 'Active Paying:')}{' '}
              <span className="font-num font-semibold text-emerald-700">
                {formatNumber(activePayingCount)} ({maleShort} {formatNumber(zoneTotals.activePayingMembers.male)} · {femaleShort} {formatNumber(zoneTotals.activePayingMembers.female)})
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(lang, 'የተላኩ ሚሽነሪዎች (ሁሉም ሕብረቶች)', 'Sent Missionaries (All Fellowships)')}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {formatNumber(missionaryGender.total)}
          </div>
          <div className="mt-2 text-xs text-slate-600 space-y-0.5">
            <div>
              {t(lang, 'ወንድ፦', 'Male:')}{' '}
              <span className="font-num font-semibold text-slate-900">{missionaryGender.male}</span>
              <span aria-hidden="true"> · </span>
              {t(lang, 'ሴት፦', 'Female:')}{' '}
              <span className="font-num font-semibold text-slate-900">{missionaryGender.female}</span>
            </div>
            <div>{t(lang, 'በ4 የአገልግሎት ምድቦች የተደራጁ', 'Organized across 4 ministry categories')}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(
              lang,
              `የወንጌል ውጤት (${txData(selectedYear, lang)} ጠቅላላ)`,
              `Gospel Impact (${txData(selectedYear, lang)} Total)`
            )}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-emerald-800">
            {formatNumber(sumGender(annualTotals.saved))} {t(lang, 'የዳኑ', 'Saved')}
          </div>
          <div className="mt-2 text-xs text-slate-600 space-y-0.5">
            <div>
              {t(lang, 'የተመሰከረላቸው፦', 'Witnessed:')}{' '}
              <span className="font-num font-semibold text-slate-900">
                {formatNumber(sumGender(annualTotals.witnessed))}
              </span>
            </div>
            <div>
              {t(lang, 'የተጠመቁ / ደቀመዝሙር፦', 'Baptized / Discipleship:')}{' '}
              <span className="font-num font-semibold text-slate-900">
                {formatNumber(sumGender(annualTotals.baptized))} /{' '}
                {formatNumber(sumGender(annualTotals.discipleship))}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'የተከላ ጣቢያዎችና አጥቢያዎች', 'Planting Stations & Churches')}</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {totalStationsStarted} {t(lang, 'ጠቅላላ', 'Total')}
          </div>
          <div className="mt-2 text-xs text-slate-600 space-y-0.5">
            <div>
              {t(lang, 'በሂደት ላይ ያሉ ጣቢያዎች፦', 'Active Planting Stations:')}{' '}
              <span className="font-num font-semibold text-amber-700">{activeStationsOnly}</span>
            </div>
            <div>
              {t(lang, 'አጥቢያ የሆኑት፦', 'Matured Local Churches:')}{' '}
              <span className="font-num font-semibold text-emerald-700">{maturedChurches}</span>
            </div>
          </div>
        </div>
      </section>

      {/* All Fellowships Gospel Ministry Members Breakdown (Male / Female / Total) */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                'ከሁሉም ሕብረቶች የወንጌል አገልግሎት አባላት መረጃ (ወንድ / ሴት / ድምር)',
                'All Fellowships Gospel Ministry Members (Male / Female / Total)'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'በቀጠናው ውስጥ ያሉ የሁሉም ሕብረቶች አጠቃላይ አባላት፣ የወንጌል አገልግሎት አባላት እና እየከፈሉ ያሉ አባላት በወንድ፣ ሴት እና ድምር',
                'Total members, Gospel Ministry members, and active paying members across every fellowship by Male, Female, and Total'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gospel')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            <span>{t(lang, 'የወንጌል አገልግሎት ገጽ →', 'Gospel Ministry →')}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'ሕብረት', 'Fellowship')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ጠቅላላ አባል (ወ/ሴ/ድ)', 'Total Members (M/F/T)')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap bg-emerald-50/70 text-emerald-950">
                  {t(lang, 'ወንጌል አባል (ወንድ)', 'Gospel (Male)')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap bg-emerald-50/70 text-emerald-950">
                  {t(lang, 'ወንጌል አባል (ሴት)', 'Gospel (Female)')}
                </th>
                <th className="text-right font-bold px-3 py-3 whitespace-nowrap bg-emerald-50/70 text-emerald-950">
                  {t(lang, 'ወንጌል አባል (ድምር)', 'Gospel (Total)')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ተሳትፎ %', 'Participation %')}
                </th>
                <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">
                  {t(lang, 'እየከፈሉ ያሉ (ወ/ሴ/ድ)', 'Active Paying (M/F/T)')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.fellowships.map((f) => {
                const tot = sumGender(f.totalMembers);
                const gm = sumGender(f.gospelMinistryMembers);
                const pay = sumGender(f.activePayingMembers);
                return (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{txData(f.name, lang)}</div>
                      {f.zoneArea && (
                        <div className="text-[11px] text-slate-500">{txData(f.zoneArea, lang)}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700 whitespace-nowrap">
                      {formatNumber(f.totalMembers.male)} / {formatNumber(f.totalMembers.female)} /{' '}
                      <strong className="text-slate-900">{formatNumber(tot)}</strong>
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-800 bg-emerald-50/30">
                      {formatNumber(f.gospelMinistryMembers.male)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-800 bg-emerald-50/30">
                      {formatNumber(f.gospelMinistryMembers.female)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num font-bold text-emerald-900 bg-emerald-50/40">
                      {formatNumber(gm)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num font-semibold text-slate-700">
                      {pct(gm, tot)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-num text-slate-700 whitespace-nowrap">
                      {formatNumber(f.activePayingMembers.male)} /{' '}
                      {formatNumber(f.activePayingMembers.female)} /{' '}
                      <strong className="text-emerald-800">{formatNumber(pay)}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold">
                <td className="px-4 py-3">
                  {t(lang, 'የቀጠናው ጠቅላላ ድምር', 'Southwest Zone Total')} ({data.fellowships.length})
                </td>
                <td className="px-3 py-3 text-right font-num whitespace-nowrap">
                  {formatNumber(zoneTotals.totalMembers.male)} /{' '}
                  {formatNumber(zoneTotals.totalMembers.female)} /{' '}
                  <strong>{formatNumber(totalMembersCount)}</strong>
                </td>
                <td className="px-3 py-3 text-right font-num">
                  {formatNumber(zoneTotals.gospelMinistryMembers.male)}
                </td>
                <td className="px-3 py-3 text-right font-num">
                  {formatNumber(zoneTotals.gospelMinistryMembers.female)}
                </td>
                <td className="px-3 py-3 text-right font-num font-bold text-amber-300 bg-white/10">
                  {formatNumber(gmMembersCount)}
                </td>
                <td className="px-3 py-3 text-right font-num">
                  {pct(gmMembersCount, totalMembersCount)}
                </td>
                <td className="px-4 py-3 text-right font-num whitespace-nowrap">
                  {formatNumber(zoneTotals.activePayingMembers.male)} /{' '}
                  {formatNumber(zoneTotals.activePayingMembers.female)} /{' '}
                  <strong className="text-amber-300">{formatNumber(activePayingCount)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Plan & Execution Live Summary Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              {t(lang, `የ${txData(selectedYear, lang)} ዓ/ም ዕቅድ እና ክንውን ማጠቃለያ`, `${txData(selectedYear, lang)} Plan & Execution Summary`)}
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5 font-num">
              {t(lang, 'ዓመታዊ ዕቅድ፦', 'Annual Plan:')} {formatNumber(planTotals.annualP)} ·{' '}
              {t(lang, 'ክንውን፦', 'Executed:')} {formatNumber(planTotals.annualA)} ({planTotals.ratePct})
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-num">
              {t(
                lang,
                `ቀጠና: ${planTotals.zoneDocsCount} ሰነድ · ሕብረቶች: ${planTotals.felDocsCount} ሰነድ · 1ኛ ግማሽ (${formatNumber(planTotals.h1P)}/${formatNumber(planTotals.h1A)}) · 2ኛ ግማሽ (${formatNumber(planTotals.h2P)}/${formatNumber(planTotals.h2A)})`,
                `Zone docs: ${planTotals.zoneDocsCount} · Fellowship docs: ${planTotals.felDocsCount} · H1 (${formatNumber(planTotals.h1P)}/${formatNumber(planTotals.h1A)}) · H2 (${formatNumber(planTotals.h2P)}/${formatNumber(planTotals.h2A)})`
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('zone')}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap self-start md:self-auto"
        >
          <span>{t(lang, 'የዕቅድ እና ክንውን ቦታ ክፈት', 'Open Plan & Execution Hub')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Quarterly New Missionary Stations & Continuous Year-over-Year Growth Chart */}
      <StationGrowthChart
        stations={data.plantingStations}
        availableYears={data.availableYears}
        selectedYear={selectedYear}
        onOpenSpiritualSector={() => onNavigate('spiritual')}
      />

      {/* Main Analytics Split: Quarterly Progress + Missionary Categories */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Quarterly Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  `የ4ቱ ሩብ ዓመታት የወንጌል አገልግሎት ንጽጽር (${txData(selectedYear, lang)})`,
                  `Quarterly Evangelism Comparison (${txData(selectedYear, lang)})`
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  lang,
                  'ወንጌል የተመሰከረላቸው፣ የዳኑ፣ የተጠመቁ እና ደቀመዝሙርነት የተማሩ',
                  'Gospel Witnessed, Saved, Baptized, and Discipleship Completed'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gospel')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              <span>{t(lang, 'ዝርዝር እይ', 'View Details')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {quarterlyBreakdown.map((q) => {
              const witnessedW = Math.round((q.witnessed / maxQuarterWitnessed) * 100);
              const savedW = Math.round((q.saved / maxQuarterWitnessed) * 100);
              return (
                <div key={q.quarter} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-slate-800">{q.label}</span>
                    <div className="flex flex-wrap items-center gap-3 font-num text-slate-600">
                      <span>
                        {t(lang, 'የተመሰከረላቸው:', 'Witnessed:')}{' '}
                        <strong className="text-slate-900">{formatNumber(q.witnessed)}</strong>
                      </span>
                      <span>
                        {t(lang, 'የዳኑ:', 'Saved:')}{' '}
                        <strong className="text-emerald-700">{formatNumber(q.saved)}</strong>
                      </span>
                      <span>
                        {t(lang, 'የተጠመቁ:', 'Baptized:')}{' '}
                        <strong className="text-amber-700">{formatNumber(q.baptized)}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="h-full bg-[#0f2922] transition-all"
                      style={{ width: `${Math.max(2, witnessedW)}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all"
                      style={{ width: `${Math.max(1, savedW)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Effectiveness Table */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t(lang, 'በሚሽነሪ ምድብ ውጤታማነት', 'Effectiveness by Missionary Category')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    'ዓለም አቀፋዊ፣ አገር አቀፋዊ፣ ክልላዊ እና አከባቢያዊ',
                    'International, National, Regional & Local'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('gospel')}
                className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
              >
                {t(lang, 'ምድቦችን ክፈት', 'Open Categories')}
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {categorySummary.map((row) => (
                <div key={row.category} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{row.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5 font-num">
                      {row.missionaryCount.total} {t(lang, 'ሚሽነሪ', 'Missionaries')} ({maleShort}{' '}
                      {row.missionaryCount.male} · {femaleShort} {row.missionaryCount.female}) ·{' '}
                      {row.stationsStarted} {t(lang, 'ጣቢያዎች', 'Stations')}
                    </div>
                  </div>
                  <div className="text-right font-num">
                    <div className="text-sm font-bold text-emerald-800">
                      {formatNumber(row.saved)} {t(lang, 'የዳኑ', 'Saved')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatNumber(row.baptized)} {t(lang, 'የተጠመቁ', 'Baptized')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>{t(lang, 'የሁሉም ዘርፎች ቀጥታ መረጃ', 'Live Departmental Access')}</span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('zone')}
                className="font-semibold text-slate-700 hover:text-emerald-800 whitespace-nowrap"
              >
                {t(lang, 'ቀጠና →', 'Zone →')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fellowships')}
                className="font-semibold text-slate-700 hover:text-emerald-800 whitespace-nowrap"
              >
                {t(lang, 'ሕብረቶች →', 'Fellowships →')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('spiritual')}
                className="font-semibold text-slate-700 hover:text-emerald-800 whitespace-nowrap"
              >
                {t(lang, 'መንፈሳዊ ዘርፍ →', 'Spiritual Sector →')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="font-semibold text-slate-700 hover:text-emerald-800 whitespace-nowrap"
              >
                {t(lang, 'አስተዳደር →', 'Administration →')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Financial Adequacy Alerts & Departmental Quick Links */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'ከተፈለገው በታች ደመወዝ የሚከፍሉ አጥቢያዎች ማወቂያ',
                  'Underpaid Sending Churches Detector'
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              {t(lang, 'ሙሉ ክትትል እይ', 'Full Tracking')}
            </button>
          </div>

          {underpaidMissionaries.length === 0 ? (
            <p className="text-sm text-emerald-800 py-4">
              {t(
                lang,
                'ሁሉም ላኪ አጥቢያዎች እንደ አካባቢ ሁኔታ የሚያስፈልገውን ደመወዝ በበቂ ሁኔታ እየከፈሉ ነው።',
                'All sending churches are paying adequate salaries based on local living costs.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {underpaidMissionaries.map(({ missionary, salary }) => (
                <div
                  key={missionary.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {txData(missionary.sendingChurchName, lang)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t(lang, 'ሚሽነሪ፦', 'Missionary:')} {txData(missionary.fullName, lang)} ·{' '}
                      {t(lang, 'ቦታ፦', 'Location:')} {txData(missionary.fieldLocation, lang)}
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-num text-xs">
                    <div className="font-bold text-red-700">
                      {t(lang, 'ጉድለት፦', 'Shortfall:')} {formatBirr(salary.shortfall, lang)} /{' '}
                      {t(lang, 'ወር', 'mo')}
                    </div>
                    <div className="text-slate-500">
                      {t(lang, 'የሚከፈለው', 'Paid')}{' '}
                      {formatBirr(missionary.actualMonthlySalary, lang)}{' '}
                      {t(lang, 'ከ', 'of')}{' '}
                      {formatBirr(missionary.requiredMonthlySalary, lang)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                'የሕብረቶች የተላኩ ሚሽነሪዎች እና አጥቢያዎች ፈጣን እይታ',
                'Fellowships Quick Overview'
              )}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('fellowships')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              {t(lang, 'የሕብረቶች ገጽ →', 'Fellowships →')}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.fellowships.map((f) => {
              const sent = countMissionariesByGender(
                data.missionaries.filter((m) => m.sendingFellowshipId === f.id)
              );
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onNavigate('fellowships')}
                  className="w-full py-2.5 flex items-center justify-between text-xs text-left hover:bg-slate-50 rounded px-1 -mx-1 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-slate-800">{txData(f.name, lang)}</div>
                    <div className="text-slate-500">
                      {f.localChurches.length} {t(lang, 'አጥቢያዎች', 'Local Churches')}
                    </div>
                  </div>
                  <div className="text-right font-num">
                    <span className="font-bold text-slate-900">
                      {sent.total} {t(lang, 'ሚሽነሪዎች', 'Missionaries')}
                    </span>
                    <span className="text-slate-500 ml-2">
                      ({maleShort} {sent.male} · {femaleShort} {sent.female})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
