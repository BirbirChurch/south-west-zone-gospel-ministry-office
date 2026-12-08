import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Compass,
  Download,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  Fellowship,
  MissionPlanDocument,
  MissionStoreData,
  Missionary,
  MissionaryCategory,
  NavSection,
  QuarterKey,
} from '../types/mission';
import {
  aggregateFellowships,
  aggregateMetricsAcrossReports,
  countMissionariesByGender,
  evaluateSalaryStatus,
  formatNumber,
  getCategoryLabel,
  pct,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import {
  OFFICIAL_FELLOWSHIP_DEPLOYMENTS,
  OFFICIAL_FELLOWSHIP_ORDER,
  ZONE_DEPLOYMENT_TOTALS,
} from '../data/ministryCharterData';
import { PlanExecutionWorkspace } from './PlanExecutionWorkspace';

interface SouthwestZonePageProps {
  data: MissionStoreData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  onOpenFellowship: (fellowshipId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenCharter?: () => void;
  onExportExcel: () => void;
  onAddMissionary: (m: Omit<Missionary, 'id'>) => string;
  onUpdateMissionary: (id: string, patch: Partial<Missionary>) => void;
  onDeleteMissionary: (id: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onOpenMissionaryProfile: (missionaryId: string) => void;
  onUpsertPlan: (
    plan: Omit<MissionPlanDocument, 'id' | 'updatedAt'> & { id?: string }
  ) => string;
  onDeletePlan: (planId: string) => void;
  onDeleteFellowship?: (fellowshipId: string) => void;
  canManageZone?: boolean;
}

export const SouthwestZonePage: React.FC<SouthwestZonePageProps> = ({
  data,
  selectedYear,
  onYearChange,
  onOpenFellowship,
  onNavigate,
  onOpenCharter,
  onExportExcel,
  onAddMissionary,
  onUpdateMissionary,
  onDeleteMissionary,
  onOpenReportModal,
  onOpenMissionaryProfile,
  onUpsertPlan,
  onDeletePlan,
  onDeleteFellowship,
  canManageZone = true,
}) => {
  const { lang } = useLanguage();
  const zoneTotals = useMemo(() => aggregateFellowships(data.fellowships), [data.fellowships]);
  const allMissionaries = useMemo(
    () => countMissionariesByGender(data.missionaries),
    [data.missionaries]
  );

  // Roster filters for All Fellowships' Sent Evangelists / Missionaries
  const [misSearch, setMisSearch] = useState('');
  const [misFelFilter, setMisFelFilter] = useState<string>('all');
  const [misCatFilter, setMisCatFilter] = useState<'all' | MissionaryCategory>('all');

  // Add / Edit Missionary modal
  const [showMisModal, setShowMisModal] = useState(false);
  const [editingMis, setEditingMis] = useState<Missionary | null>(null);
  const [confirmDeleteMis, setConfirmDeleteMis] = useState<Missionary | null>(null);
  const [confirmDeleteFel, setConfirmDeleteFel] = useState<Fellowship | null>(null);
  const [misForm, setMisForm] = useState<Omit<Missionary, 'id'>>({
    fullName: '',
    gender: 'male',
    category: 'regional',
    sendingFellowshipId: data.fellowships[0]?.id || '',
    sendingChurchName: data.fellowships[0]?.localChurches[0] || '',
    fieldLocation: '',
    startYear: selectedYear,
    phone: '',
    educationLevel: '',
    serviceStatus: 'በአገልግሎት ላይ',
    requiredMonthlySalary: 0,
    actualMonthlySalary: 0,
    zoneMonthlySupplement: 0,
    notes: '',
  });

  const yearReports = useMemo(
    () => data.reports.filter((r) => r.year === selectedYear),
    [data.reports, selectedYear]
  );
  const annualZone = useMemo(
    () => aggregateMetricsAcrossReports(yearReports, 'ANNUAL'),
    [yearReports]
  );

  const totalLocalChurches = data.fellowships.reduce(
    (sum, f) => sum + f.localChurches.length,
    0
  );
  const totalMembers = sumGender(zoneTotals.totalMembers);
  const totalGmMembers = sumGender(zoneTotals.gospelMinistryMembers);
  const totalActivePayers = sumGender(zoneTotals.activePayingMembers);

  const zoneRows = useMemo(() => {
    return data.fellowships.map((f) => {
      const felMissionaries = data.missionaries.filter(
        (m) => m.sendingFellowshipId === f.id
      );
      const misIds = new Set(felMissionaries.map((m) => m.id));
      const felReports = yearReports.filter((r) => misIds.has(r.missionaryId));
      const felAnnual = aggregateMetricsAcrossReports(felReports, 'ANNUAL');
      const misCounts = countMissionariesByGender(felMissionaries);
      const stations = data.plantingStations.filter((s) => s.fellowshipId === f.id);
      const belowSalaryCount = felMissionaries.filter(
        (m) => m.requiredMonthlySalary > 0 && !evaluateSalaryStatus(m).isAdequate
      ).length;

      return {
        fellowship: f,
        membersTotal: sumGender(f.totalMembers),
        gmTotal: sumGender(f.gospelMinistryMembers),
        payersTotal: sumGender(f.activePayingMembers),
        misCounts,
        saved: sumGender(felAnnual.saved),
        baptized: sumGender(felAnnual.baptized),
        stationsTotal: stations.length,
        churchesTotal: stations.filter((s) => s.status === 'church').length,
        belowSalaryCount,
      };
    });
  }, [data.fellowships, data.missionaries, data.plantingStations, yearReports]);

  const filteredRoster = useMemo(() => {
    const q = misSearch.trim().toLowerCase();
    return data.missionaries.filter((m) => {
      if (misFelFilter !== 'all' && m.sendingFellowshipId !== misFelFilter) return false;
      if (misCatFilter !== 'all' && m.category !== misCatFilter) return false;
      if (!q) return true;
      const felName = data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name || '';
      return (
        m.fullName.toLowerCase().includes(q) ||
        txData(m.fullName, 'en').toLowerCase().includes(q) ||
        m.fieldLocation.toLowerCase().includes(q) ||
        txData(m.fieldLocation, 'en').toLowerCase().includes(q) ||
        m.sendingChurchName.toLowerCase().includes(q) ||
        txData(m.sendingChurchName, 'en').toLowerCase().includes(q) ||
        felName.toLowerCase().includes(q) ||
        txData(felName, 'en').toLowerCase().includes(q)
      );
    });
  }, [data.missionaries, data.fellowships, misSearch, misFelFilter, misCatFilter]);

  const openAddMisModal = () => {
    const firstFel = data.fellowships[0];
    setEditingMis(null);
    setMisForm({
      fullName: '',
      gender: 'male',
      category: 'regional',
      sendingFellowshipId: firstFel?.id || '',
      sendingChurchName: firstFel?.localChurches[0] || '',
      fieldLocation: '',
      startYear: selectedYear,
      phone: '',
      educationLevel: '',
      serviceStatus: 'በአገልግሎት ላይ',
      requiredMonthlySalary: 0,
      actualMonthlySalary: 0,
      zoneMonthlySupplement: 0,
      notes: '',
    });
    setShowMisModal(true);
  };

  const openEditMisModal = (m: Missionary) => {
    setEditingMis(m);
    setMisForm({
      fullName: m.fullName,
      gender: m.gender,
      category: m.category,
      sendingFellowshipId: m.sendingFellowshipId,
      sendingChurchName: m.sendingChurchName,
      fieldLocation: m.fieldLocation,
      startYear: m.startYear,
      phone: m.phone,
      educationLevel: m.educationLevel || '',
      serviceStatus: m.serviceStatus || 'በአገልግሎት ላይ',
      requiredMonthlySalary: m.requiredMonthlySalary,
      actualMonthlySalary: m.actualMonthlySalary,
      zoneMonthlySupplement: m.zoneMonthlySupplement,
      notes: m.notes,
    });
    setShowMisModal(true);
  };

  const handleSaveMis = (e: React.FormEvent) => {
    e.preventDefault();
    if (!misForm.fullName.trim()) return;
    if (editingMis) {
      onUpdateMissionary(editingMis.id, misForm);
    } else {
      onAddMissionary(misForm);
    }
    setShowMisModal(false);
  };

  const selectedFormFellowship = data.fellowships.find(
    (f) => f.id === misForm.sendingFellowshipId
  );

  return (
    <div className="space-y-6">
      {/* Zone Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0f2922] text-amber-300 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-800">
                {t(lang, 'የቀጠና ማዕከላዊ አመራር እና ሙሉ ቁጥጥር', 'Zone Central Leadership & Full Oversight')}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                {txData(data.departmentName, lang)}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {t(
                  lang,
                  `በአስተባባሪ ${txData(data.coordinatorName, lang)} ስር የሚገኙ ሁሉም ሕብረቶች፣ አጥቢያዎች፣ የተላኩ ወንጌላውያን/ሚሽነሪዎች እና የዕቅድ ክንውን ሪፖርቶች አንድ ላይ።`,
                  `All fellowships, local churches, sent evangelists/missionaries, and plans/execution reports coordinated under ${txData(data.coordinatorName, lang)}.`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => onYearChange(e.target.value)}
              aria-label={t(lang, 'የሪፖርት ዓመት', 'Reporting Year')}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
            >
              {data.availableYears.map((y) => (
                <option key={y} value={y}>
                  {t(lang, 'ዓመት:', 'Year:')} {txData(y, lang)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onExportExcel}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{t(lang, 'የቀጠና ሪፖርት Excel', 'Zone Report Excel')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Zone KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(lang, 'ሕብረቶች እና አጥቢያዎች', 'Fellowships & Local Churches')}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {data.fellowships.length} {t(lang, 'ሕብረቶች', 'Fellowships')}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-num">
            {t(
              lang,
              `በውስጣቸው ${totalLocalChurches} አጥቢያዎች`,
              `${totalLocalChurches} local churches`
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(lang, 'የወንጌል አገልግሎት አባላት (ሁሉም ሕብረቶች)', 'Gospel Ministry Members (All)')}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {formatNumber(totalGmMembers)}{' '}
            <span className="text-xs font-semibold text-emerald-800">
              ({pct(totalGmMembers, totalMembers)})
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-num">
            {t(lang, 'ወንድ', 'M')} {formatNumber(zoneTotals.gospelMinistryMembers.male)} ·{' '}
            {t(lang, 'ሴት', 'F')} {formatNumber(zoneTotals.gospelMinistryMembers.female)} ·{' '}
            {t(lang, 'እየከፈሉ', 'Paying')} {formatNumber(totalActivePayers)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(lang, 'ከሁሉም ሕብረቶች የተላኩ ወንጌላውያን/ሚሽነሪዎች', 'Sent Evangelists / Missionaries')}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-slate-900">
            {allMissionaries.total}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-num">
            {t(lang, 'ወንድ', 'Male')} {allMissionaries.male} · {t(lang, 'ሴት', 'Female')}{' '}
            {allMissionaries.female}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {t(
              lang,
              `የ${txData(selectedYear, lang)} የወንጌል ውጤትና ጣቢያዎች`,
              `${txData(selectedYear, lang)} Gospel Results & Stations`
            )}
          </div>
          <div className="mt-2 text-2xl font-bold font-num text-emerald-800">
            {formatNumber(sumGender(annualZone.saved))} {t(lang, 'የዳኑ', 'Saved')}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-num">
            {data.plantingStations.length} {t(lang, 'የተከላ ጣቢያ', 'Stations')} (
            {data.plantingStations.filter((s) => s.status === 'church').length}{' '}
            {t(lang, 'አጥቢያ', 'Churches')})
          </div>
        </div>
      </section>

      {/* ZONE COORDINATOR PLAN & EXECUTION WORKSPACE (Excel / Word / PDF + Auto Split + Live Fellowships Feed) */}
      <PlanExecutionWorkspace
        mode="zone"
        fellowships={data.fellowships}
        plans={data.plans || []}
        selectedYear={selectedYear}
        availableYears={data.availableYears}
        onYearChange={onYearChange}
        onUpsertPlan={onUpsertPlan}
        onDeletePlan={onDeletePlan}
        canEdit={canManageZone}
        canDelete={canManageZone}
        preparedByDefault={data.coordinatorName}
      />

      {/* ALL FELLOWSHIPS' SENT EVANGELISTS / MISSIONARIES ROSTER ON ZONE COORDINATOR PAGE */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              {t(
                lang,
                'ከሁሉም ሕብረቶች የተላኩ ወንጌላውያን / ሚሽነሪዎች መዝገብ',
                'All Fellowships Sent Evangelists & Missionaries Registry'
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                `በቀጠናው ውስጥ የተመዘገቡ ሁሉም ወንጌላውያን እና ሚሽነሪዎች (${filteredRoster.length})`,
                `All Sent Evangelists & Missionaries Across Fellowships (${filteredRoster.length})`
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'የቀጠናው አስተባባሪ የሁሉንም ሕብረቶች ወንጌላውያን መረጃ ማየት፣ አዲስ መጨመር፣ ማስተካከል እና መሰረዝ ይችላል።',
                'Zone Coordinator can view, register, edit, report, and delete evangelists/missionaries across all fellowships.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={misSearch}
                onChange={(e) => setMisSearch(e.target.value)}
                placeholder={t(lang, 'በስም፣ በአጥቢያ ወይም ቦታ ፈልግ...', 'Search name, church, field...')}
                className="w-full min-h-[38px] rounded-lg border border-slate-200 pl-9 pr-3 text-xs focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <select
              value={misFelFilter}
              onChange={(e) => setMisFelFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">{t(lang, 'ሁሉም ሕብረቶች', 'All Fellowships')}</option>
              {data.fellowships.map((f) => (
                <option key={f.id} value={f.id}>
                  {txData(f.name, lang)}
                </option>
              ))}
            </select>

            <select
              value={misCatFilter}
              onChange={(e) => setMisCatFilter(e.target.value as 'all' | MissionaryCategory)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">{t(lang, 'ሁሉም ምድቦች', 'All Categories')}</option>
              <option value="international">{getCategoryLabel('international', lang)}</option>
              <option value="national">{getCategoryLabel('national', lang)}</option>
              <option value="regional">{getCategoryLabel('regional', lang)}</option>
              <option value="local">{getCategoryLabel('local', lang)}</option>
            </select>

            {canManageZone && (
              <button
                type="button"
                onClick={openAddMisModal}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'አዲስ ሚሽነሪ ጨምር', 'Add Missionary')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ተ.ቁ', 'No.')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'የሚሽነሪ ምድብ', 'Category')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ሙሉ ስም', 'Full Name')}
                </th>
                <th className="text-center font-semibold px-2.5 py-3 whitespace-nowrap">
                  {t(lang, 'ጾታ', 'Sex')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ስልክ ቁጥር', 'Phone')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ያሉበት ክልል / የአገልግሎት ቦታ', 'Region / Field Location')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'የትምህርት ደረጃ', 'Education')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ላኪ ሕብረት / አጥቢያ', 'Sending Fellowship / Church')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ወርሃዊ ድጋፍ (ብር)', 'Support (ETB)')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'የተሰማሩበት ቀን', 'Deployed')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ሁኔታ', 'Status')}
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ማስታወሻ', 'Notes')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'እርምጃ', 'Actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-6 py-8 text-center text-xs text-slate-500">
                    {t(
                      lang,
                      'በተመረጠው ማጣሪያ የተገኘ ወንጌላዊ/ሚሽነሪ የለም።',
                      'No evangelists or missionaries match the selected filter.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredRoster.map((m, idx) => {
                  const felName =
                    data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name || '-';
                  const sal = evaluateSalaryStatus(m);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-num text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {getCategoryLabel(m.category, lang)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenMissionaryProfile(m.id)}
                          className="font-bold text-slate-900 hover:text-emerald-800 text-left"
                        >
                          {txData(m.fullName, lang)}
                        </button>
                      </td>
                      <td className="px-2.5 py-2.5 text-center font-semibold text-slate-700">
                        {m.gender === 'male' ? t(lang, 'ወ', 'M') : t(lang, 'ሴ', 'F')}
                      </td>
                      <td className="px-3 py-2.5 font-num text-slate-600 whitespace-nowrap">
                        {m.phone || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-700 shrink-0" />
                          <span>{txData(m.fieldLocation, lang)}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {txData(m.educationLevel, lang) || '-'}
                      </td>
                      <td className="px-3 py-2.5 min-w-[200px]">
                        <div className="font-semibold text-slate-900">{txData(felName, lang)}</div>
                        <div className="text-[11px] text-slate-500">
                          {txData(m.sendingChurchName, lang)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-num whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            m.requiredMonthlySalary > 0 && !sal.isAdequate
                              ? 'text-red-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {formatNumber(m.actualMonthlySalary)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-num text-slate-600 whitespace-nowrap">
                        {txData(m.startYear, lang) || '-'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="font-semibold text-emerald-800">
                          {txData(m.serviceStatus || 'በአገልግሎት ላይ', lang)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 min-w-[110px]">
                        {txData(m.notes, lang) || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenReportModal(m.id, 'Q1')}
                            className="min-h-[30px] px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {t(lang, 'ሪፖርት', 'Report')}
                          </button>
                          {canManageZone && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditMisModal(m)}
                                className="p-1.5 text-slate-500 hover:text-emerald-800 rounded"
                                title={t(lang, 'አርም', 'Edit')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMis(m)}
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                                title={t(lang, 'ሰርዝ', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Zone-by-Zone Comparison Table */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                'በደቡብ ምዕራብ ቀጠና ስር ያሉ ዞኖችና ሕብረቶች ንጽጽር',
                'Comparison of Fellowships Under Southwest Zone'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'የእያንዳንዱን ሕብረት ዝርዝር ለማየት እና አጥቢያዎችን ለማስተዳደር «ሕብረቱን ክፈት» የሚለውን ይጫኑ።',
                'Click "Open Fellowship" to view details and manage local churches.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fellowships')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
          >
            <span>{t(lang, 'ወደ ሕብረቶች ገጽ ሂድ', 'Go to Fellowships')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'ዞን / ሕብረት', 'Area / Fellowship')}
                </th>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'አስተባባሪ', 'Coordinator')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'አጥቢያዎች', 'Churches')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'ጠቅላላ አባላት', 'Total Members')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ወንጌል አባል (ወ/ሴ/ድ)', 'Gospel Members (M/F/T)')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'እየከፈሉ ያሉ (%)', 'Active Paying (%)')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'ሚሽነሪዎች (ወ/ሴ/ድ)', 'Missionaries (M/F/T)')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'የዳኑ', 'Saved')} ({txData(selectedYear, lang)})
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'ጣቢያ / አጥቢያ', 'Station / Church')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, 'ክፍያ ክትትል', 'Salary Status')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'እርምጃ', 'Action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {zoneRows.map((row) => (
                <tr key={row.fellowship.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {txData(row.fellowship.name, lang)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {txData(row.fellowship.zoneArea, lang) || '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {txData(row.fellowship.coordinatorName, lang) || '-'}
                  </td>
                  <td className="px-3 py-3 text-right font-num text-slate-700">
                    {row.fellowship.localChurches.length}
                  </td>
                  <td className="px-3 py-3 text-right font-num font-semibold text-slate-900">
                    {formatNumber(row.membersTotal)}
                  </td>
                  <td className="px-3 py-3 text-right font-num text-slate-800 whitespace-nowrap">
                    {formatNumber(row.fellowship.gospelMinistryMembers.male)} /{' '}
                    {formatNumber(row.fellowship.gospelMinistryMembers.female)} /{' '}
                    <strong className="text-emerald-900">{formatNumber(row.gmTotal)}</strong>
                  </td>
                  <td className="px-3 py-3 text-right font-num text-emerald-800 font-semibold">
                    {formatNumber(row.payersTotal)} ({pct(row.payersTotal, row.membersTotal)})
                  </td>
                  <td className="px-3 py-3 text-right font-num text-slate-800">
                    {row.misCounts.male}/{row.misCounts.female}/
                    <strong>{row.misCounts.total}</strong>
                  </td>
                  <td className="px-3 py-3 text-right font-num font-bold text-emerald-800">
                    {formatNumber(row.saved)}
                  </td>
                  <td className="px-3 py-3 text-right font-num text-slate-700">
                    {row.stationsTotal} / {row.churchesTotal}
                  </td>
                  <td className="px-3 py-3 text-right text-xs">
                    {row.belowSalaryCount > 0 ? (
                      <span className="font-semibold text-red-700">
                        {row.belowSalaryCount} {t(lang, 'ከተፈለገው በታች', 'Below Required')}
                      </span>
                    ) : (
                      <span className="font-semibold text-emerald-700">
                        {t(lang, 'በቂ ክፍያ', 'Adequate')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenFellowship(row.fellowship.id)}
                        className="min-h-[34px] px-3 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        {t(lang, 'ሕብረቱን ክፈት', 'Open Fellowship')}
                      </button>
                      {canManageZone && onDeleteFellowship && data.fellowships.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFel(row.fellowship)}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                          title={t(lang, 'ሕብረት ሰርዝ', 'Delete Fellowship')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Official Zone Gospel Ministry Deployment & 2016 E.C. Sent Evangelists Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              {t(
                lang,
                'ኦፊሴላዊ የቀጠና መዝገብ እና የ2016 ዓ/ም የተላኩ አገልጋዮች',
                'Official Zone Registry & 2016 E.C. Sent Evangelists'
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                'የ16ቱ ሕብረቶች ወቅታዊ አገልጋዮች ብዛት እና በ2016 ዓ/ም የተላኩ ሪፖርት',
                '16 Fellowships Official Worker Counts & 2016 E.C. Deployments'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'ጠቅላላ የቀጠና አገልጋዮች 175 (62 አከባቢያዊ፣ 70 ክልላዊ፣ 41 ብሔራዊ፣ 2 ሚስዮናዊ) እና የ5 ዓመት ዕቅድ 4,517።',
                'Zone official active total: 175 (62 Local, 70 Regional, 41 National, 2 Missionary) · Centennial 5-Year Goal: 4,517.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (onOpenCharter ? onOpenCharter() : onNavigate('gospel'))}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>{t(lang, 'ታሪክ እና 5 ዓመት ዕቅድ ክፈት', 'Open Charter & 5-Yr Plan')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'ሕብረት / ደረጃ', 'Fellowship / Status')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'አከባቢያዊ', 'Local')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ክልላዊ', 'Regional')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ብሔራዊ', 'National')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ሚስዮናዊ', 'Missionary')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, 'ጠቅላላ ድምር', 'Official Total')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap border-l border-slate-200">
                  {t(lang, '2016 ዓ/ም (ብ/ክ/አ)', '2016 E.C. (N/R/L)')}
                </th>
                <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                  {t(lang, '2016 ድምር', '2016 Total')}
                </th>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'ማስታወሻ', 'Official Note')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OFFICIAL_FELLOWSHIP_ORDER.map((id) => {
                const off = OFFICIAL_FELLOWSHIP_DEPLOYMENTS[id];
                if (!off) return null;
                return (
                  <tr key={id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenFellowship(id)}
                        className="font-semibold text-slate-900 hover:text-emerald-800 text-left"
                      >
                        {off.officialName[lang]}
                      </button>
                      {off.designation && (
                        <div className="text-[11px] font-medium text-amber-700">
                          {off.designation[lang]}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">{off.local}</td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">{off.regional}</td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">{off.national}</td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">
                      {off.international}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num font-bold text-slate-900">
                      {off.total}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-600 border-l border-slate-100 whitespace-nowrap">
                      {off.sent2016.national} / {off.sent2016.regional} / {off.sent2016.local}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num font-bold text-emerald-800">
                      {off.sent2016.total}
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-500 max-w-xs">
                      {off.note ? off.note[lang] : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold">
                <td className="px-4 py-3">
                  {t(lang, 'የደቡብ ምዕራብ ቀጠና አጠቃላይ ድምር', 'Southwest Zone Active Total')}
                </td>
                <td className="px-3 py-3 text-right font-num">62</td>
                <td className="px-3 py-3 text-right font-num">70</td>
                <td className="px-3 py-3 text-right font-num">41</td>
                <td className="px-3 py-3 text-right font-num">2</td>
                <td className="px-3 py-3 text-right font-num text-amber-300">
                  {ZONE_DEPLOYMENT_TOTALS.currentActive}
                </td>
                <td className="px-3 py-3 text-right font-num border-l border-white/15">
                  {t(lang, 'የ5 ዓመት ዕቅድ', '5-Yr Target')}
                </td>
                <td className="px-3 py-3 text-right font-num text-amber-300" colSpan={2}>
                  {formatNumber(ZONE_DEPLOYMENT_TOTALS.fiveYearTarget)}{' '}
                  {t(lang, '(17 ሚስዮን · 1,000 ብሔራዊ · 2,000 ክልላዊ · 1,500 አከባቢያዊ)', '(17 Int · 1,000 Nat · 2,000 Reg · 1,500 Loc)')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Quick Departmental Access Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('gospel')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              {t(lang, 'የወንጌል አገልግሎት ገጽ', 'Gospel Ministry Page')}
            </span>
            <Users className="w-4 h-4 text-emerald-800" />
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {t(
              lang,
              'የ4ቱ የሚሽነሪ ምድቦች ውጤታማነት፣ የአባላት ተሳትፎ መቶኛ እና ሩብ ዓመት ሪፖርት',
              'Effectiveness of 4 missionary categories, member participation %, and quarterly reports'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('spiritual')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              {t(lang, 'የመንፈሳዊ ዘርፍ ገጽ', 'Spiritual Sector Page')}
            </span>
            <Building2 className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {t(
              lang,
              'መንፈሳዊ ተግባራት ቀጥታ ሪፖርት እና የተጀመሩ የተከላ ጣቢያዎችና አጥቢያዎች',
              'Live spiritual activity reports and church planting stations & matured churches'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              {t(lang, 'የአስተዳደር ገጽ', 'Administration Page')}
            </span>
            <Compass className="w-4 h-4 text-slate-700" />
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {t(
              lang,
              'የገንዘብ ድጋፍ ክትትል፣ የአጥቢያ ደመወዝ ማወቂያ እና የሕብረቶች ድምር',
              'Financial support tracking, church salary adequacy detector, and fellowship totals'
            )}
          </p>
        </button>
      </section>

      {/* Add / Edit Missionary Modal */}
      {showMisModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMis
                  ? t(lang, 'የሚሽነሪ / ወንጌላዊ መረጃ አርም', 'Edit Evangelist / Missionary')
                  : t(lang, 'አዲስ ሚሽነሪ / ወንጌላዊ መዝግብ', 'Register New Evangelist / Missionary')}
              </h3>
              <button
                type="button"
                onClick={() => setShowMisModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMis} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ሙሉ ስም', 'Full Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={misForm.fullName}
                    onChange={(e) => setMisForm({ ...misForm, fullName: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ጾታ', 'Sex')}
                  </label>
                  <select
                    value={misForm.gender}
                    onChange={(e) =>
                      setMisForm({ ...misForm, gender: e.target.value as 'male' | 'female' })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    <option value="male">{t(lang, 'ወንድ', 'Male')}</option>
                    <option value="female">{t(lang, 'ሴት', 'Female')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሚሽነሪ ምድብ', 'Category')}
                  </label>
                  <select
                    value={misForm.category}
                    onChange={(e) =>
                      setMisForm({ ...misForm, category: e.target.value as MissionaryCategory })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    <option value="international">{getCategoryLabel('international', lang)}</option>
                    <option value="national">{getCategoryLabel('national', lang)}</option>
                    <option value="regional">{getCategoryLabel('regional', lang)}</option>
                    <option value="local">{getCategoryLabel('local', lang)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ያሉበት ክልል / የአገልግሎት ቦታ', 'Region / Field Location')}
                  </label>
                  <input
                    type="text"
                    required
                    value={misForm.fieldLocation}
                    onChange={(e) => setMisForm({ ...misForm, fieldLocation: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ላኪ ሕብረት', 'Sending Fellowship')}
                  </label>
                  <select
                    value={misForm.sendingFellowshipId}
                    onChange={(e) => {
                      const felId = e.target.value;
                      const fel = data.fellowships.find((f) => f.id === felId);
                      setMisForm({
                        ...misForm,
                        sendingFellowshipId: felId,
                        sendingChurchName: fel?.localChurches[0] || '',
                      });
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    {data.fellowships.map((f) => (
                      <option key={f.id} value={f.id}>
                        {txData(f.name, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ላኪ አካል / አጥቢያ', 'Sending Body / Church')}
                  </label>
                  <input
                    type="text"
                    required
                    list="zone-fellowship-churches-list"
                    value={misForm.sendingChurchName}
                    onChange={(e) => setMisForm({ ...misForm, sendingChurchName: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <datalist id="zone-fellowship-churches-list">
                    {selectedFormFellowship?.localChurches.map((ch) => (
                      <option key={ch} value={ch} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ስልክ ቁጥር', 'Phone')}
                  </label>
                  <input
                    type="text"
                    value={misForm.phone}
                    onChange={(e) => setMisForm({ ...misForm, phone: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የትምህርት ደረጃ', 'Education Level')}
                  </label>
                  <input
                    type="text"
                    value={misForm.educationLevel || ''}
                    onChange={(e) => setMisForm({ ...misForm, educationLevel: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተሰማሩበት ቀን', 'Deployed Date / Year')}
                  </label>
                  <input
                    type="text"
                    value={misForm.startYear}
                    onChange={(e) => setMisForm({ ...misForm, startYear: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ወርሃዊ ድጋፍ (ብር)', 'Monthly Support (ETB)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={misForm.actualMonthlySalary}
                    onChange={(e) =>
                      setMisForm({
                        ...misForm,
                        actualMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሚያስፈልግ ደመወዝ (ብር)', 'Required Salary (ETB)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={misForm.requiredMonthlySalary}
                    onChange={(e) =>
                      setMisForm({
                        ...misForm,
                        requiredMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ሁኔታ', 'Status')}
                  </label>
                  <input
                    type="text"
                    value={misForm.serviceStatus || 'በአገልግሎት ላይ'}
                    onChange={(e) => setMisForm({ ...misForm, serviceStatus: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'ማስታወሻ', 'Notes')}
                </label>
                <input
                  type="text"
                  value={misForm.notes}
                  onChange={(e) => setMisForm({ ...misForm, notes: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMisModal(false)}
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

      {/* Delete Missionary Confirmation */}
      {confirmDeleteMis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'ሚሽነሪውን ለመሰረዝ እርግጠኛ ነዎት?', 'Delete this missionary?')}
            </h3>
            <p className="text-xs text-slate-600">
              {txData(confirmDeleteMis.fullName, lang)} · {txData(confirmDeleteMis.sendingChurchName, lang)}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMis(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMissionary(confirmDeleteMis.id);
                  setConfirmDeleteMis(null);
                }}
                className="min-h-[38px] px-4 rounded-lg bg-red-700 text-xs font-semibold text-white"
              >
                {t(lang, 'አዎ፣ ሰርዝ', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Fellowship Confirmation */}
      {confirmDeleteFel && onDeleteFellowship && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'ሕብረቱን ለመሰረዝ እርግጠኛ ነዎት?', 'Delete this fellowship?')}
            </h3>
            <p className="text-xs text-slate-600">{txData(confirmDeleteFel.name, lang)}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteFel(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteFellowship(confirmDeleteFel.id);
                  setConfirmDeleteFel(null);
                }}
                className="min-h-[38px] px-4 rounded-lg bg-red-700 text-xs font-semibold text-white"
              >
                {t(lang, 'አዎ፣ ሰርዝ', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
