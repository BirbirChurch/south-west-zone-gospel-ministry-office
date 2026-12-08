import React, { useMemo, useState } from 'react';
import { Edit3, Globe, MapPin, Navigation, Plus, Trash2, Users, X } from 'lucide-react';
import type {
  Fellowship,
  GenderCount,
  MissionStoreData,
  MissionaryCategory,
  QuarterKey,
} from '../types/mission';
import {
  aggregateFellowships,
  aggregateMetricsAcrossReports,
  countMissionariesByGender,
  formatNumber,
  getCategoryLabel,
  pct,
  sumGender,
} from '../utils/calculations';
import { LiveMissionaryReportBoard } from './LiveMissionaryReportBoard';
import { MinistryCharterSection } from './MinistryCharterSection';
import { useLanguage } from '../i18n/LanguageContext';
import { CATEGORY_DESCRIPTIONS_BY_LANG, t, txData } from '../i18n/translations';

export type GospelTab = 'fellowships' | 'categories' | 'reports' | 'charter';

interface GospelMinistryPageProps {
  data: MissionStoreData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  onAddYear: (yearLabel: string) => void;
  onAddFellowship: (fellowship: Omit<Fellowship, 'id'>) => void;
  onUpdateFellowship: (id: string, patch: Partial<Fellowship>) => void;
  onDeleteFellowship?: (id: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport?: (reportId: string) => void;
  onSelectMissionaryProfile: (missionaryId: string) => void;
  activeTab?: GospelTab;
  onTabChange?: (tab: GospelTab) => void;
}

const CATEGORIES: MissionaryCategory[] = ['international', 'national', 'regional', 'local'];

function blankFellowshipForm(): Omit<Fellowship, 'id'> {
  return {
    name: '',
    zoneArea: '',
    coordinatorName: '',
    localChurches: [],
    totalMembers: { male: 0, female: 0 },
    gospelMinistryMembers: { male: 0, female: 0 },
    activePayingMembers: { male: 0, female: 0 },
    discontinuedMembers: { male: 0, female: 0 },
    nonParticipatingMembers: { male: 0, female: 0 },
  };
}

export const GospelMinistryPage: React.FC<GospelMinistryPageProps> = ({
  data,
  selectedYear,
  onYearChange,
  onAddYear,
  onAddFellowship,
  onUpdateFellowship,
  onDeleteFellowship,
  onOpenReportModal,
  onDeleteReport,
  onSelectMissionaryProfile,
  activeTab: controlledTab,
  onTabChange,
}) => {
  const { lang } = useLanguage();
  const [internalTab, setInternalTab] = useState<GospelTab>('fellowships');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: GospelTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [selectedCategory, setSelectedCategory] = useState<'all' | MissionaryCategory>('all');
  const [editingFellowship, setEditingFellowship] = useState<Fellowship | null>(null);
  const [isAddingFellowship, setIsAddingFellowship] = useState(false);
  const [confirmDeleteFel, setConfirmDeleteFel] = useState<Fellowship | null>(null);
  const [formState, setFormState] = useState<Omit<Fellowship, 'id'>>(blankFellowshipForm());
  const [churchesInput, setChurchesInput] = useState('');

  const zoneTotals = useMemo(() => aggregateFellowships(data.fellowships), [data.fellowships]);
  const allSentCounts = useMemo(
    () => countMissionariesByGender(data.missionaries),
    [data.missionaries]
  );

  const yearReports = useMemo(
    () => data.reports.filter((r) => r.year === selectedYear),
    [data.reports, selectedYear]
  );

  const openEditModal = (fel: Fellowship) => {
    setEditingFellowship(fel);
    setIsAddingFellowship(false);
    setFormState({
      name: fel.name,
      zoneArea: fel.zoneArea,
      coordinatorName: fel.coordinatorName,
      localChurches: fel.localChurches,
      totalMembers: { ...fel.totalMembers },
      gospelMinistryMembers: { ...fel.gospelMinistryMembers },
      activePayingMembers: { ...fel.activePayingMembers },
      discontinuedMembers: { ...fel.discontinuedMembers },
      nonParticipatingMembers: { ...fel.nonParticipatingMembers },
    });
    setChurchesInput(fel.localChurches.join(', '));
  };

  const openAddModal = () => {
    setEditingFellowship(null);
    setIsAddingFellowship(true);
    setFormState(blankFellowshipForm());
    setChurchesInput('');
  };

  const closeModal = () => {
    setEditingFellowship(null);
    setIsAddingFellowship(false);
  };

  const handleGenderChange = (
    field:
      | 'totalMembers'
      | 'gospelMinistryMembers'
      | 'activePayingMembers'
      | 'discontinuedMembers'
      | 'nonParticipatingMembers',
    gender: 'male' | 'female',
    value: string
  ) => {
    const num = Math.max(0, parseInt(value || '0', 10) || 0);
    setFormState((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [gender]: num,
      },
    }));
  };

  const handleSaveFellowship = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) return;
    const localChurches = churchesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      ...formState,
      localChurches,
    };
    if (editingFellowship) {
      onUpdateFellowship(editingFellowship.id, payload);
    } else {
      onAddFellowship(payload);
    }
    closeModal();
  };

  const totalMembersZone = sumGender(zoneTotals.totalMembers);

  const participationRows: Array<{
    key:
      | 'totalMembers'
      | 'gospelMinistryMembers'
      | 'activePayingMembers'
      | 'discontinuedMembers'
      | 'nonParticipatingMembers';
    label: string;
    data: GenderCount;
    tone: string;
  }> = [
    {
      key: 'totalMembers',
      label: t(lang, 'ከሕብረቶች አጠቃላይ አባላት', 'Total Fellowship Members'),
      data: zoneTotals.totalMembers,
      tone: 'text-slate-900',
    },
    {
      key: 'gospelMinistryMembers',
      label: t(lang, 'የወንጌል አገልግሎት አባል የሆኑ', 'Gospel Ministry Members'),
      data: zoneTotals.gospelMinistryMembers,
      tone: 'text-emerald-800',
    },
    {
      key: 'activePayingMembers',
      label: t(lang, 'አሁን በአገልግሎቱ አባል ሆኖ እየከፈሉ ያሉ', 'Active Paying Members'),
      data: zoneTotals.activePayingMembers,
      tone: 'text-emerald-700',
    },
    {
      key: 'discontinuedMembers',
      label: t(lang, 'አገልግሎቱን ሙሉ በሙሉ ያቋረጡ', 'Completely Discontinued'),
      data: zoneTotals.discontinuedMembers,
      tone: 'text-amber-700',
    },
    {
      key: 'nonParticipatingMembers',
      label: t(lang, 'በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ', 'Never Participated'),
      data: zoneTotals.nonParticipatingMembers,
      tone: 'text-slate-600',
    },
  ];

  const categoryIcon = (cat: MissionaryCategory) => {
    if (cat === 'international') return <Globe className="w-4 h-4 text-emerald-800" />;
    if (cat === 'national') return <Navigation className="w-4 h-4 text-amber-700" />;
    if (cat === 'regional') return <MapPin className="w-4 h-4 text-slate-700" />;
    return <Users className="w-4 h-4 text-emerald-700" />;
  };

  const maleShort = t(lang, 'ወ', 'M');
  const femaleShort = t(lang, 'ሴ', 'F');
  const totalShort = t(lang, 'ድምር', 'Total');
  const maleLabel = t(lang, 'ወንድ', 'Male');
  const femaleLabel = t(lang, 'ሴት', 'Female');

  return (
    <div className="space-y-5">
      {/* Page Header & Sub-Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            {t(
              lang,
              'በመጋቢ ደስታ ደኤ የሚመራ የወንጌል አገልግሎት',
              "Gospel Ministry Coordinated by Pastor Desta De'e"
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {t(lang, 'የወንጌል አገልግሎት ማስተባበሪያ ገጽ', 'Gospel Ministry Coordination')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              lang,
              'የሕብረቶች አባላት ተሳትፎ መቶኛ፣ የሚሽነሪዎች ምድብ እና የሚሽነሪዎች ሩብ ዓመት ሪፖርት',
              'Fellowship participation percentages, 4 missionary categories, and quarterly missionary reports'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('fellowships')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'fellowships'
                ? 'bg-[#0f2922] text-white'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {t(lang, 'የሕብረቶች አባላትና መቶኛ', 'Fellowship Members & %')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'categories'
                ? 'bg-[#0f2922] text-white'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {t(lang, 'የሚሽነሪዎች 4 ምድቦች', '4 Missionary Categories')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-[#0f2922] text-white'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {t(lang, 'የሚሽነሪዎች ሪፖርት ገጽ', 'Missionary Reports')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('charter')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'charter'
                ? 'bg-[#0f2922] text-white'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {t(lang, 'ታሪክ፣ መመሪያ እና 5 ዓመት ዕቅድ', 'Charter, Policy & 5-Yr Plan')}
          </button>
        </div>
      </div>

      {/* TAB 1: Fellowship Membership & Ministry Participation % + Sent Missionaries */}
      {activeTab === 'fellowships' && (
        <div className="space-y-5">
          {/* 5 Required Aggregate KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {participationRows.map((item) => {
              const total = sumGender(item.data);
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between"
                >
                  <div className="text-xs font-semibold text-slate-700 leading-snug">
                    {item.label}
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-2xl font-bold font-num ${item.tone}`}>
                        {formatNumber(total)}
                      </span>
                      <span className="text-sm font-bold font-num text-slate-900">
                        {pct(total, totalMembersZone)}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] font-num text-slate-500">
                      {maleLabel} {formatNumber(item.data.male)} · {femaleLabel}{' '}
                      {formatNumber(item.data.female)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Per-Fellowship Full Breakdown Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t(
                    lang,
                    'የእያንዳንዱ ሕብረት የአባላት ተሳትፎ እና የተላኩ ሚሽነሪዎች ዝርዝር',
                    'Per-Fellowship Member Participation & Sent Missionaries'
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    lang,
                    'ሁሉም ሕብረቶች በወንድ፣ ሴት፣ ድምር እና መቶኛ (%) ተሰልተው የሁሉም ሕብረቶች ጠቅላላ ድምር ከታች ቀርቧል።',
                    'Calculated by Male, Female, Total, and Percentage (%) with the combined total below.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={openAddModal}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'አዲስ ሕብረት ጨምር', 'Add Fellowship')}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th className="text-left font-semibold px-4 py-3 sticky left-0 bg-slate-50 z-10 min-w-[180px]">
                      {t(lang, 'ሕብረት / አጥቢያዎች', 'Fellowship / Churches')}
                    </th>
                    <th colSpan={4} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'ከሕብረቱ አጠቃላይ አባላት', 'Total Members')}
                    </th>
                    <th colSpan={4} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'የወንጌል አገልግሎት አባል የሆኑ', 'Gospel Ministry')}
                    </th>
                    <th colSpan={4} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'አሁን እየከፈሉ ያሉ', 'Active Paying')}
                    </th>
                    <th colSpan={4} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'ሙሉ በሙሉ ያቋረጡ', 'Discontinued')}
                    </th>
                    <th colSpan={4} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'ሙሉ በሙሉ ያልተሳተፉ', 'Non-Participating')}
                    </th>
                    <th colSpan={3} className="text-center font-semibold px-2 py-2 border-l border-slate-200">
                      {t(lang, 'የተላኩ ሚሽነሪዎች', 'Sent Missionaries')}
                    </th>
                    <th className="text-center font-semibold px-3 py-2 border-l border-slate-200">
                      {t(lang, 'አርም', 'Edit')}
                    </th>
                  </tr>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="px-4 py-1.5 text-left sticky left-0 bg-slate-50/90 z-10">
                      {t(lang, 'ስም', 'Name')}
                    </th>
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <React.Fragment key={idx}>
                        <th className="text-right px-2 py-1.5 border-l border-slate-200">
                          {maleShort}
                        </th>
                        <th className="text-right px-2 py-1.5">{femaleShort}</th>
                        <th className="text-right px-2 py-1.5 font-semibold text-slate-700">
                          {totalShort}
                        </th>
                        <th className="text-right px-2 py-1.5 font-semibold text-emerald-800">%</th>
                      </React.Fragment>
                    ))}
                    <th className="text-right px-2 py-1.5 border-l border-slate-200">
                      {maleShort}
                    </th>
                    <th className="text-right px-2 py-1.5">{femaleShort}</th>
                    <th className="text-right px-2 py-1.5 font-semibold text-slate-800">
                      {totalShort}
                    </th>
                    <th className="border-l border-slate-200"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.fellowships.map((f) => {
                    const tot = sumGender(f.totalMembers);
                    const gm = sumGender(f.gospelMinistryMembers);
                    const pay = sumGender(f.activePayingMembers);
                    const disc = sumGender(f.discontinuedMembers);
                    const non = sumGender(f.nonParticipatingMembers);
                    const sent = countMissionariesByGender(
                      data.missionaries.filter((m) => m.sendingFellowshipId === f.id)
                    );
                    const cols = [
                      { g: f.totalMembers, s: tot, p: '100.0%' },
                      { g: f.gospelMinistryMembers, s: gm, p: pct(gm, tot) },
                      { g: f.activePayingMembers, s: pay, p: pct(pay, tot) },
                      { g: f.discontinuedMembers, s: disc, p: pct(disc, tot) },
                      { g: f.nonParticipatingMembers, s: non, p: pct(non, tot) },
                    ];
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                          <div className="font-semibold text-slate-900">
                            {txData(f.name, lang)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {f.zoneArea ? `${txData(f.zoneArea, lang)} · ` : ''}
                            {f.localChurches.length} {t(lang, 'አጥቢያዎች', 'Churches')}
                          </div>
                        </td>
                        {cols.map((c, idx) => (
                          <React.Fragment key={idx}>
                            <td className="text-right font-num px-2 py-3 text-slate-600 border-l border-slate-100">
                              {formatNumber(c.g.male)}
                            </td>
                            <td className="text-right font-num px-2 py-3 text-slate-600">
                              {formatNumber(c.g.female)}
                            </td>
                            <td className="text-right font-num font-bold px-2 py-3 text-slate-900">
                              {formatNumber(c.s)}
                            </td>
                            <td className="text-right font-num font-semibold px-2 py-3 text-emerald-800 bg-slate-50/40">
                              {c.p}
                            </td>
                          </React.Fragment>
                        ))}
                        <td className="text-right font-num px-2 py-3 text-slate-700 border-l border-slate-100">
                          {sent.male}
                        </td>
                        <td className="text-right font-num px-2 py-3 text-slate-700">
                          {sent.female}
                        </td>
                        <td className="text-right font-num font-bold px-2 py-3 text-slate-900 bg-emerald-50/40">
                          {sent.total}
                        </td>
                        <td className="px-3 py-2 text-center border-l border-slate-100">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(f)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{t(lang, 'አርም', 'Edit')}</span>
                            </button>
                            {onDeleteFellowship && data.fellowships.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFel(f)}
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                                title={t(lang, 'ሰርዝ', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0f2922] text-white font-semibold">
                    <td className="px-4 py-3 sticky left-0 bg-[#0f2922] z-10">
                      {t(lang, 'የሁሉም ሕብረቶች ጠቅላላ ድምር', 'Combined Total (All Fellowships)')}
                    </td>
                    {participationRows.map((row) => {
                      const s = sumGender(row.data);
                      return (
                        <React.Fragment key={row.key}>
                          <td className="text-right font-num px-2 py-3 border-l border-white/15">
                            {formatNumber(row.data.male)}
                          </td>
                          <td className="text-right font-num px-2 py-3">
                            {formatNumber(row.data.female)}
                          </td>
                          <td className="text-right font-num font-bold px-2 py-3">
                            {formatNumber(s)}
                          </td>
                          <td className="text-right font-num px-2 py-3 bg-white/10">
                            {pct(s, totalMembersZone)}
                          </td>
                        </React.Fragment>
                      );
                    })}
                    <td className="text-right font-num px-2 py-3 border-l border-white/15">
                      {allSentCounts.male}
                    </td>
                    <td className="text-right font-num px-2 py-3">
                      {allSentCounts.female}
                    </td>
                    <td className="text-right font-num font-bold px-2 py-3 bg-white/15">
                      {allSentCounts.total}
                    </td>
                    <td className="border-l border-white/15"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 4 Missionary Categories Organized for Effectiveness */}
      {activeTab === 'categories' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {CATEGORIES.map((cat) => {
              const catMissionaries = data.missionaries.filter((m) => m.category === cat);
              const ids = new Set(catMissionaries.map((m) => m.id));
              const catReports = yearReports.filter((r) => ids.has(r.missionaryId));
              const annual = aggregateMetricsAcrossReports(catReports, 'ANNUAL');
              const counts = countMissionariesByGender(catMissionaries);
              const stations = data.plantingStations.filter((s) => ids.has(s.missionaryId));
              const isSelected = selectedCategory === cat;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(isSelected ? 'all' : cat)}
                  className={`text-left rounded-2xl border p-5 transition-colors ${
                    isSelected
                      ? 'border-emerald-800 bg-emerald-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {getCategoryLabel(cat, lang)}
                    </span>
                    {categoryIcon(cat)}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                    {CATEGORY_DESCRIPTIONS_BY_LANG[lang][cat]}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-slate-500">{t(lang, 'ሚሽነሪዎች', 'Missionaries')}</div>
                      <div className="font-num font-bold text-slate-900 mt-0.5">
                        {counts.total} ({maleShort} {counts.male} · {femaleShort} {counts.female})
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">
                        {t(lang, 'የዳኑ / የተጠመቁ', 'Saved / Baptized')}
                      </div>
                      <div className="font-num font-bold text-emerald-800 mt-0.5">
                        {formatNumber(sumGender(annual.saved))} /{' '}
                        {formatNumber(sumGender(annual.baptized))}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">
                        {t(lang, 'ደቀመዝሙርነት', 'Discipleship')}
                      </div>
                      <div className="font-num font-semibold text-slate-800 mt-0.5">
                        {formatNumber(sumGender(annual.discipleship))}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">
                        {t(lang, 'ጣቢያ / አጥቢያ', 'Station / Church')}
                      </div>
                      <div className="font-num font-semibold text-slate-800 mt-0.5">
                        {stations.length} / {stations.filter((s) => s.status === 'church').length}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Filtered Category Missionaries Roster */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {selectedCategory === 'all'
                    ? t(lang, 'በሁሉም ምድቦች የተደራጁ ሚሽነሪዎች', 'Missionaries Across All Categories')
                    : `${getCategoryLabel(selectedCategory, lang)} ${t(lang, 'ዝርዝር', 'List')}`}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    'ምድብን ጠቅ በማድረግ ማጣራትና የእያንዳንዱን ሚሽነሪ ውጤት መገምገም ይቻላል።',
                    'Click a category card above to filter and review individual missionary outcomes.'
                  )}
                </p>
              </div>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  {t(lang, 'ሁሉንም ምድቦች አሳይ', 'Show All Categories')}
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {data.missionaries
                .filter((m) => selectedCategory === 'all' || m.category === selectedCategory)
                .map((m) => {
                  const fel =
                    data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
                  const rep = yearReports.find((r) => r.missionaryId === m.id);
                  const annual = rep ? aggregateMetricsAcrossReports([rep], 'ANNUAL') : null;
                  return (
                    <div
                      key={m.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectMissionaryProfile(m.id)}
                            className="text-sm font-bold text-slate-900 hover:text-emerald-800 text-left"
                          >
                            {txData(m.fullName, lang)}
                          </button>
                          <span className="text-xs text-slate-500">
                            · {getCategoryLabel(m.category, lang)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {t(lang, 'ላኪ ሕብረት:', 'Fellowship:')} {txData(fel, lang)} ·{' '}
                          {t(lang, 'ላኪ አጥቢያ:', 'Church:')} {txData(m.sendingChurchName, lang)} ·{' '}
                          {t(lang, 'ቦታ:', 'Field:')} {txData(m.fieldLocation, lang)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="text-xs font-num text-slate-700">
                          {t(lang, 'የዳኑ:', 'Saved:')}{' '}
                          <strong className="text-emerald-800">
                            {annual ? formatNumber(sumGender(annual.saved)) : 0}
                          </strong>
                          <span className="mx-2 text-slate-300">|</span>
                          {t(lang, 'የተጠመቁ:', 'Baptized:')}{' '}
                          <strong>{annual ? formatNumber(sumGender(annual.baptized)) : 0}</strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenReportModal(m.id, 'Q1')}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          {t(lang, 'ሪፖርት አስገባ', 'Add Report')}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Live Missionary Reports inside Gospel Ministry Page */}
      {activeTab === 'reports' && (
        <LiveMissionaryReportBoard
          contextLabel={t(
            lang,
            'የወንጌል አገልግሎት ገጽ — ቀጥታ የሪፖርት መረጃ',
            'Gospel Ministry — Live Report Board'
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
      )}

      {/* TAB 4: Historical Charter, Financial Guidelines & Centennial 5-Year Plan */}
      {activeTab === 'charter' && <MinistryCharterSection />}

      {/* Add / Edit Fellowship Modal */}
      {(editingFellowship || isAddingFellowship) && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingFellowship
                  ? `${txData(editingFellowship.name, lang)} — ${t(lang, 'መረጃ አርም', 'Edit Details')}`
                  : t(lang, 'አዲስ ሕብረት መዝግብ', 'Register New Fellowship')}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFellowship} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሕብረቱ ስም', 'Fellowship Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder={t(lang, 'ለምሳሌ፡ ጂማ ሕብረት', 'e.g. Jimma Fellowship')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ዞን / አካባቢ', 'Zone / Area')}
                  </label>
                  <input
                    type="text"
                    value={formState.zoneArea}
                    onChange={(e) => setFormState({ ...formState, zoneArea: e.target.value })}
                    placeholder={t(lang, 'ለምሳሌ፡ ጂማ ዞን', 'e.g. Jimma Zone')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሕብረቱ አስተባባሪ', 'Fellowship Coordinator')}
                  </label>
                  <input
                    type="text"
                    value={formState.coordinatorName}
                    onChange={(e) =>
                      setFormState({ ...formState, coordinatorName: e.target.value })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(
                      lang,
                      'በሕብረቱ ውስጥ ያሉ አጥቢያዎች (በኮማ , ይለዩ)',
                      'Local Churches (comma separated)'
                    )}
                  </label>
                  <input
                    type="text"
                    value={churchesInput}
                    onChange={(e) => setChurchesInput(e.target.value)}
                    placeholder={t(lang, 'አጥቢያ 1, አጥቢያ 2', 'Church 1, Church 2')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-3 py-2.5 font-semibold text-slate-700">
                        {t(lang, 'የአባላት መለኪያ', 'Membership Metric')}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-slate-700 w-24">
                        {maleLabel}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-slate-700 w-24">
                        {femaleLabel}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-slate-700 w-20">
                        {totalShort}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(
                      [
                        ['totalMembers', t(lang, 'ከሕብረቱ አጠቃላይ አባላት', 'Total Fellowship Members')],
                        ['gospelMinistryMembers', t(lang, 'የወንጌል አገልግሎት አባል የሆኑ', 'Gospel Ministry Members')],
                        ['activePayingMembers', t(lang, 'አሁን በአገልግሎቱ አባል ሆኖ እየከፈሉ ያሉ', 'Active Paying Members')],
                        ['discontinuedMembers', t(lang, 'አገልግሎቱን ሙሉ በሙሉ ያቋረጡ', 'Completely Discontinued')],
                        ['nonParticipatingMembers', t(lang, 'በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ', 'Never Participated')],
                      ] as const
                    ).map(([field, label]) => (
                      <tr key={field}>
                        <td className="px-3 py-2 font-medium text-slate-800">{label}</td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={formState[field].male}
                            onChange={(e) => handleGenderChange(field, 'male', e.target.value)}
                            className="w-full min-h-[38px] rounded border border-slate-300 px-2 text-right font-num"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={formState[field].female}
                            onChange={(e) => handleGenderChange(field, 'female', e.target.value)}
                            className="w-full min-h-[38px] rounded border border-slate-300 px-2 text-right font-num"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-num font-bold text-slate-900">
                          {sumGender(formState[field])}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31]"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
