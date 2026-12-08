import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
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
  QuarterKey,
} from '../types/mission';
import {
  aggregateFellowships,
  countMissionariesByGender,
  evaluateSalaryStatus,
  formatNumber,
  getCategoryLabel,
  pct,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import { OFFICIAL_FELLOWSHIP_DEPLOYMENTS } from '../data/ministryCharterData';
import { PlanExecutionWorkspace } from './PlanExecutionWorkspace';

interface FellowshipsPageProps {
  data: MissionStoreData;
  selectedYear: string;
  availableYears: string[];
  onYearChange: (year: string) => void;
  scopedFellowshipId?: string;
  focusedFellowshipId: string | null;
  onSelectFellowship: (id: string) => void;
  onAddFellowship: (fellowship: Omit<Fellowship, 'id'>) => string;
  onUpdateFellowship: (id: string, patch: Partial<Fellowship>) => void;
  onDeleteFellowship: (id: string) => void;
  onAddMissionary: (m: Omit<Missionary, 'id'>) => string;
  onUpdateMissionary: (id: string, patch: Partial<Missionary>) => void;
  onDeleteMissionary: (id: string) => void;
  onUpsertPlan: (
    plan: Omit<MissionPlanDocument, 'id' | 'updatedAt'> & { id?: string }
  ) => string;
  onDeletePlan: (planId: string) => void;
  onOpenMissionaryProfile: (missionaryId: string) => void;
  onOpenReportModal?: (missionaryId?: string, quarter?: QuarterKey) => void;
}

export const FellowshipsPage: React.FC<FellowshipsPageProps> = ({
  data,
  selectedYear,
  availableYears,
  onYearChange,
  scopedFellowshipId,
  focusedFellowshipId,
  onSelectFellowship,
  onAddFellowship,
  onUpdateFellowship,
  onDeleteFellowship,
  onAddMissionary,
  onUpdateMissionary,
  onDeleteMissionary,
  onUpsertPlan,
  onDeletePlan,
  onOpenMissionaryProfile,
  onOpenReportModal,
}) => {
  const { lang } = useLanguage();
  const isScoped = Boolean(scopedFellowshipId);
  const [viewMode, setViewMode] = useState<'detail' | 'table'>('detail');
  const [search, setSearch] = useState('');
  const [newChurchName, setNewChurchName] = useState('');
  const [bulkChurchesOpen, setBulkChurchesOpen] = useState(false);
  const [bulkChurchesText, setBulkChurchesText] = useState('');
  const [editingChurchIdx, setEditingChurchIdx] = useState<number | null>(null);
  const [editingChurchValue, setEditingChurchValue] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingFel, setEditingFel] = useState<Fellowship | null>(null);
  const [churchesTextarea, setChurchesTextarea] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Missionary Add/Edit/Delete inside active fellowship
  const [showMisModal, setShowMisModal] = useState(false);
  const [editingMis, setEditingMis] = useState<Missionary | null>(null);
  const [confirmDeleteMis, setConfirmDeleteMis] = useState<Missionary | null>(null);
  const [misForm, setMisForm] = useState<Omit<Missionary, 'id'>>({
    fullName: '',
    gender: 'male',
    category: 'regional',
    sendingFellowshipId: '',
    sendingChurchName: '',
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

  const [form, setForm] = useState<Omit<Fellowship, 'id'>>({
    name: '',
    zoneArea: '',
    coordinatorName: '',
    localChurches: [],
    totalMembers: { male: 0, female: 0 },
    gospelMinistryMembers: { male: 0, female: 0 },
    activePayingMembers: { male: 0, female: 0 },
    discontinuedMembers: { male: 0, female: 0 },
    nonParticipatingMembers: { male: 0, female: 0 },
  });

  const visibleFellowships = useMemo(() => {
    if (scopedFellowshipId) {
      return data.fellowships.filter((f) => f.id === scopedFellowshipId);
    }
    return data.fellowships;
  }, [data.fellowships, scopedFellowshipId]);

  const zoneTotals = useMemo(
    () => aggregateFellowships(visibleFellowships),
    [visibleFellowships]
  );
  const allSentCounts = useMemo(() => {
    const ids = new Set(visibleFellowships.map((f) => f.id));
    return countMissionariesByGender(
      data.missionaries.filter((m) => ids.has(m.sendingFellowshipId))
    );
  }, [data.missionaries, visibleFellowships]);

  const totalChurchesCount = visibleFellowships.reduce(
    (sum, f) => sum + f.localChurches.length,
    0
  );
  const zoneTotalMembers = sumGender(zoneTotals.totalMembers);
  const zoneTotalPayers = sumGender(zoneTotals.activePayingMembers);

  const filteredFellowships = useMemo(() => {
    if (!search.trim()) return visibleFellowships;
    const q = search.trim().toLowerCase();
    return visibleFellowships.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        txData(f.name, 'en').toLowerCase().includes(q) ||
        f.zoneArea.toLowerCase().includes(q) ||
        txData(f.zoneArea, 'en').toLowerCase().includes(q) ||
        f.coordinatorName.toLowerCase().includes(q) ||
        txData(f.coordinatorName, 'en').toLowerCase().includes(q) ||
        f.localChurches.some(
          (c) =>
            c.toLowerCase().includes(q) ||
            txData(c, 'en').toLowerCase().includes(q)
        )
    );
  }, [visibleFellowships, search]);

  const activeFellowship = scopedFellowshipId
    ? visibleFellowships[0] || null
    : data.fellowships.find((f) => f.id === focusedFellowshipId) ||
      filteredFellowships[0] ||
      null;

  const sentMissionaries = useMemo(() => {
    if (!activeFellowship) return [];
    return data.missionaries.filter((m) => m.sendingFellowshipId === activeFellowship.id);
  }, [data.missionaries, activeFellowship]);

  const felStations = useMemo(() => {
    if (!activeFellowship) return [];
    return data.plantingStations.filter((s) => s.fellowshipId === activeFellowship.id);
  }, [data.plantingStations, activeFellowship]);

  const handleAddChurch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFellowship || !newChurchName.trim()) return;
    const trimmed = newChurchName.trim();
    if (!activeFellowship.localChurches.includes(trimmed)) {
      onUpdateFellowship(activeFellowship.id, {
        localChurches: [...activeFellowship.localChurches, trimmed],
      });
    }
    setNewChurchName('');
  };

  const handleBulkAddChurches = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFellowship || !bulkChurchesText.trim()) return;
    const entries = bulkChurchesText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...activeFellowship.localChurches, ...entries]));
    onUpdateFellowship(activeFellowship.id, { localChurches: merged });
    setBulkChurchesText('');
    setBulkChurchesOpen(false);
  };

  const handleStartEditChurch = (idx: number, currentName: string) => {
    setEditingChurchIdx(idx);
    setEditingChurchValue(currentName);
  };

  const handleSaveEditChurch = (idx: number) => {
    if (!activeFellowship) return;
    const trimmed = editingChurchValue.trim();
    if (!trimmed) {
      setEditingChurchIdx(null);
      return;
    }
    const nextList = activeFellowship.localChurches.map((ch, i) =>
      i === idx ? trimmed : ch
    );
    onUpdateFellowship(activeFellowship.id, { localChurches: nextList });
    setEditingChurchIdx(null);
  };

  const handleRemoveChurch = (churchName: string) => {
    if (!activeFellowship) return;
    onUpdateFellowship(activeFellowship.id, {
      localChurches: activeFellowship.localChurches.filter((c) => c !== churchName),
    });
  };

  const openAddModal = () => {
    setEditingFel(null);
    setForm({
      name: '',
      zoneArea: '',
      coordinatorName: '',
      localChurches: [],
      totalMembers: { male: 0, female: 0 },
      gospelMinistryMembers: { male: 0, female: 0 },
      activePayingMembers: { male: 0, female: 0 },
      discontinuedMembers: { male: 0, female: 0 },
      nonParticipatingMembers: { male: 0, female: 0 },
    });
    setChurchesTextarea('');
    setShowModal(true);
  };

  const openEditModal = (fel: Fellowship) => {
    setEditingFel(fel);
    setForm({
      name: fel.name,
      zoneArea: fel.zoneArea,
      coordinatorName: fel.coordinatorName,
      localChurches: [...fel.localChurches],
      totalMembers: { ...fel.totalMembers },
      gospelMinistryMembers: { ...fel.gospelMinistryMembers },
      activePayingMembers: { ...fel.activePayingMembers },
      discontinuedMembers: { ...fel.discontinuedMembers },
      nonParticipatingMembers: { ...fel.nonParticipatingMembers },
    });
    setChurchesTextarea(fel.localChurches.join('\n'));
    setShowModal(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const parsedChurches = churchesTextarea
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const payload: Omit<Fellowship, 'id'> = {
      ...form,
      localChurches: parsedChurches,
    };
    if (editingFel) {
      onUpdateFellowship(editingFel.id, payload);
      onSelectFellowship(editingFel.id);
    } else {
      const id = onAddFellowship(payload);
      onSelectFellowship(id);
    }
    setShowModal(false);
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
    setForm((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [gender]: num,
      },
    }));
  };

  const handleConfirmDelete = (id: string) => {
    onDeleteFellowship(id);
    setConfirmDeleteId(null);
    const remaining = data.fellowships.filter((f) => f.id !== id);
    if (remaining[0]) {
      onSelectFellowship(remaining[0].id);
    }
  };

  const openAddMisModal = () => {
    if (!activeFellowship) return;
    setEditingMis(null);
    setMisForm({
      fullName: '',
      gender: 'male',
      category: 'regional',
      sendingFellowshipId: activeFellowship.id,
      sendingChurchName: activeFellowship.localChurches[0] || '',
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
    if (!misForm.fullName.trim() || !activeFellowship) return;
    const payload: Omit<Missionary, 'id'> = {
      ...misForm,
      sendingFellowshipId: isScoped ? activeFellowship.id : misForm.sendingFellowshipId || activeFellowship.id,
    };
    if (editingMis) {
      onUpdateMissionary(editingMis.id, payload);
    } else {
      onAddMissionary(payload);
    }
    setShowMisModal(false);
  };

  const maleLabel = t(lang, 'ወንድ', 'Male');
  const femaleLabel = t(lang, 'ሴት', 'Female');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            {isScoped
              ? t(
                  lang,
                  'በሕብረት መግቢያ ሚስጢር ቁጥር የተከፈተ የራሱ ሕብረት ገጽ',
                  'Dedicated Fellowship Portal (PIN Protected)'
                )
              : t(
                  lang,
                  'በመጋቢ ደስታ ደኤ ስር ያሉ ሕብረቶች እና አጥቢያዎች',
                  "Fellowships & Local Churches Under Pastor Desta De'e"
                )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {isScoped && activeFellowship
              ? txData(activeFellowship.name, lang)
              : t(lang, 'የሕብረቶች ገጽ', 'Fellowships')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isScoped
              ? t(
                  lang,
                  'የሕብረትዎን የአጥቢያዎች ስም ዝርዝር፣ የአባላት ተሳትፎ እና የተላኩ ሚሽነሪዎችን መረጃ ያስተዳድሩ።',
                  'Manage your fellowship local church directory, member participation, and sent missionaries.'
                )
              : t(
                  lang,
                  'ሁሉንም ሕብረቶች፣ በስራቸው ያሉ አጥቢያዎች ስም ዝርዝር፣ የአባላት ተሳትፎ መቶኛ እና የተላኩ ሚሽነሪዎችን ያስተዳድሩ።',
                  'Manage all fellowships, local church directories, member participation %, and sent missionaries.'
                )}
          </p>
        </div>

        {!isScoped && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('detail')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  viewMode === 'detail' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t(lang, 'ዝርዝር እና አጥቢያዎች', 'Details & Churches')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t(lang, 'የሁሉም ሕብረቶች ሰንጠረዥ', 'All Fellowships Table')}
              </button>
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'አዲስ ሕብረት ጨምር', 'Add Fellowship')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Combined Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500 font-medium">
            {isScoped
              ? t(lang, 'የሕብረቱ አጥቢያዎች', 'Fellowship Churches')
              : t(lang, 'ጠቅላላ ሕብረቶች', 'Total Fellowships')}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-num text-slate-900">
            {isScoped ? totalChurchesCount : visibleFellowships.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-num">
            {totalChurchesCount} {t(lang, 'አጥቢያ ቤተክርስቲያናት', 'Local Churches')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500 font-medium">
            {t(lang, 'ጠቅላላ አባላት', 'Total Members')}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-num text-slate-900">
            {formatNumber(zoneTotalMembers)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-num">
            {maleLabel} {formatNumber(zoneTotals.totalMembers.male)} · {femaleLabel}{' '}
            {formatNumber(zoneTotals.totalMembers.female)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500 font-medium">
            {t(lang, 'አሁን እየከፈሉ ያሉ', 'Active Paying Members')}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-num text-emerald-800">
            {formatNumber(zoneTotalPayers)}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5 font-num">
            {pct(zoneTotalPayers, zoneTotalMembers)}{' '}
            {t(lang, 'ከጠቅላላው አባል', 'of total members')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500 font-medium">
            {t(lang, 'የተላኩ ሚሽነሪዎች (ድምር)', 'Sent Missionaries (Total)')}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-num text-slate-900">
            {allSentCounts.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-num">
            {maleLabel} {allSentCounts.male} · {femaleLabel} {allSentCounts.female}
          </div>
        </div>
      </div>

      {!isScoped && viewMode === 'table' ? (
        /* All Fellowships Full Comparison Table */
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'የሁሉም ሕብረቶች አባላት፣ ተሳትፎ እና የተላኩ ሚሽነሪዎች ንጽጽር ሰንጠረዥ',
                  'All Fellowships Members, Participation & Sent Missionaries Table'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  lang,
                  'በማንኛውም ሕብረት ላይ ጠቅ በማድረግ ወደ ዝርዝር አጥቢያዎቹ መግባት ይችላሉ።',
                  'Click any fellowship name to open its local churches directory.'
                )}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'ሕብረት ወይም አጥቢያ ፈልግ...', 'Search fellowship or church...')}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 pl-9 pr-3 text-xs focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ሕብረት / ዞን', 'Fellowship / Area')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'አስተባባሪ', 'Coordinator')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'አጥቢያዎች', 'Churches')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ጠቅላላ አባላት', 'Total Members')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ወንጌል አባል (%)', 'Gospel Member (%)')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'እየከፈሉ ያሉ (%)', 'Active Paying (%)')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ያቋረጡ (%)', 'Discontinued (%)')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ያልተሳተፉ (%)', 'Non-Participating (%)')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ሚሽነሪዎች (ወ/ሴ/ድ)', 'Missionaries (M/F/T)')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFellowships.map((f) => {
                  const tot = sumGender(f.totalMembers);
                  const gm = sumGender(f.gospelMinistryMembers);
                  const pay = sumGender(f.activePayingMembers);
                  const disc = sumGender(f.discontinuedMembers);
                  const non = sumGender(f.nonParticipatingMembers);
                  const sent = countMissionariesByGender(
                    data.missionaries.filter((m) => m.sendingFellowshipId === f.id)
                  );
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectFellowship(f.id);
                            setViewMode('detail');
                          }}
                          className="font-bold text-slate-900 hover:text-emerald-800 text-left"
                        >
                          {txData(f.name, lang)}
                        </button>
                        <div className="text-[11px] text-slate-500">
                          {txData(f.zoneArea, lang) || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {txData(f.coordinatorName, lang) || '-'}
                      </td>
                      <td className="px-3 py-3 text-right font-num text-slate-700">
                        {f.localChurches.length}
                      </td>
                      <td className="px-3 py-3 text-right font-num font-bold text-slate-900">
                        {formatNumber(tot)}
                      </td>
                      <td className="px-3 py-3 text-right font-num text-slate-700">
                        {formatNumber(gm)} ({pct(gm, tot)})
                      </td>
                      <td className="px-3 py-3 text-right font-num font-semibold text-emerald-800">
                        {formatNumber(pay)} ({pct(pay, tot)})
                      </td>
                      <td className="px-3 py-3 text-right font-num text-amber-700">
                        {formatNumber(disc)} ({pct(disc, tot)})
                      </td>
                      <td className="px-3 py-3 text-right font-num text-slate-600">
                        {formatNumber(non)} ({pct(non, tot)})
                      </td>
                      <td className="px-3 py-3 text-right font-num text-slate-800">
                        {sent.male}/{sent.female}/<strong>{sent.total}</strong>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(f)}
                          className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {t(lang, 'አርም', 'Edit')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#0f2922] text-white font-semibold">
                  <td className="px-4 py-3" colSpan={2}>
                    {t(lang, 'የሁሉም ሕብረቶች ጠቅላላ ድምር', 'Combined Total (All Fellowships)')}
                  </td>
                  <td className="px-3 py-3 text-right font-num">{totalChurchesCount}</td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(zoneTotalMembers)}
                  </td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(sumGender(zoneTotals.gospelMinistryMembers))} (
                    {pct(sumGender(zoneTotals.gospelMinistryMembers), zoneTotalMembers)})
                  </td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(zoneTotalPayers)} ({pct(zoneTotalPayers, zoneTotalMembers)})
                  </td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(sumGender(zoneTotals.discontinuedMembers))} (
                    {pct(sumGender(zoneTotals.discontinuedMembers), zoneTotalMembers)})
                  </td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(sumGender(zoneTotals.nonParticipatingMembers))} (
                    {pct(sumGender(zoneTotals.nonParticipatingMembers), zoneTotalMembers)})
                  </td>
                  <td className="px-3 py-3 text-right font-num">
                    {allSentCounts.male}/{allSentCounts.female}/
                    <strong>{allSentCounts.total}</strong>
                  </td>
                  <td className="px-4 py-3"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* Master-Detail Grid (Full-width when scoped to a single fellowship) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {!isScoped && (
            <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t(lang, 'ሕብረት ወይም አጥቢያ ፈልግ...', 'Search fellowship or church...')}
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 pl-9 pr-3 text-xs focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {filteredFellowships.map((fel) => {
                  const total = sumGender(fel.totalMembers);
                  const sent = countMissionariesByGender(
                    data.missionaries.filter((m) => m.sendingFellowshipId === fel.id)
                  );
                  const isSelected = activeFellowship?.id === fel.id;
                  return (
                    <button
                      key={fel.id}
                      type="button"
                      onClick={() => onSelectFellowship(fel.id)}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {txData(fel.name, lang)}
                          </div>
                          {(fel.zoneArea || fel.coordinatorName) && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {[txData(fel.zoneArea, lang), txData(fel.coordinatorName, lang)]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>
                        <span className="text-xs font-num font-bold text-emerald-800 whitespace-nowrap">
                          {sent.total} {t(lang, 'ሚሽነሪ', 'Missionaries')}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-600 font-num">
                        <span>
                          {fel.localChurches.length} {t(lang, 'አጥቢያዎች', 'Churches')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatNumber(total)} {t(lang, 'አባላት', 'Members')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Right Detail Panel */}
          <div className={`${isScoped ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-5`}>
            {!activeFellowship ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                {t(
                  lang,
                  'ዝርዝር መረጃ ለማየት ከግራ በኩል ሕብረት ይምረጡ።',
                  'Select a fellowship from the left list to view details.'
                )}
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      {activeFellowship.zoneArea && (
                        <div className="text-xs font-semibold text-emerald-800">
                          {txData(activeFellowship.zoneArea, lang)}
                        </div>
                      )}
                      <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                        {txData(activeFellowship.name, lang)}
                      </h2>
                      <div className="mt-1 text-xs text-slate-500">
                        {t(lang, 'የሕብረቱ አስተባባሪ፦', 'Fellowship Coordinator:')}{' '}
                        <strong className="text-slate-700">
                          {txData(activeFellowship.coordinatorName, lang) || '-'}
                        </strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start">
                      <button
                        type="button"
                        onClick={() => openEditModal(activeFellowship)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t(lang, 'የሕብረቱን መረጃ አርም', 'Edit Fellowship Info')}</span>
                      </button>
                      {!isScoped && data.fellowships.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(activeFellowship.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t(lang, 'ሰርዝ', 'Delete')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Official Gospel Ministry Registry Counts & 2016 E.C. Deployment */}
                  {(() => {
                    const official = OFFICIAL_FELLOWSHIP_DEPLOYMENTS[activeFellowship.id];
                    if (!official) return null;
                    return (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-bold text-emerald-800">
                              {t(
                                lang,
                                'የቀጠና ኦፊሴላዊ መዝገብ እና የ2016 ዓ/ም የተላኩ ሪፖርት',
                                'Zone Official Registry & 2016 E.C. Deployment'
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-0.5">
                              {official.officialName[lang]}
                              {official.designation && (
                                <span className="ml-2 text-[11px] font-semibold text-amber-700">
                                  · {official.designation[lang]}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-xs font-num font-bold text-slate-900">
                            {t(lang, 'ኦፊሴላዊ ጠቅላላ፦', 'Official Total:')}{' '}
                            <span className="text-emerald-800">{official.total}</span>
                            <span className="text-slate-400 mx-1.5">·</span>
                            {t(lang, '2016 ዓ/ም የተላኩ፦', '2016 E.C. Sent:')}{' '}
                            <span className="text-amber-700">{official.sent2016.total}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-num">
                          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
                            <div className="text-[11px] text-slate-500">
                              {t(lang, 'አከባቢያዊ', 'Local')}
                            </div>
                            <div className="font-bold text-slate-900 mt-0.5">
                              {official.local}
                              {official.genderBreakdown && (
                                <span className="text-[11px] font-normal text-slate-500 ml-1">
                                  ({maleLabel[0]} {official.genderBreakdown.local.male} ·{' '}
                                  {femaleLabel[0]} {official.genderBreakdown.local.female})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
                            <div className="text-[11px] text-slate-500">
                              {t(lang, 'ክልላዊ', 'Regional')}
                            </div>
                            <div className="font-bold text-slate-900 mt-0.5">
                              {official.regional}
                              {official.genderBreakdown && (
                                <span className="text-[11px] font-normal text-slate-500 ml-1">
                                  ({maleLabel[0]} {official.genderBreakdown.regional.male} ·{' '}
                                  {femaleLabel[0]} {official.genderBreakdown.regional.female})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
                            <div className="text-[11px] text-slate-500">
                              {t(lang, 'ብሔራዊ', 'National')}
                            </div>
                            <div className="font-bold text-slate-900 mt-0.5">
                              {official.national}
                              {official.genderBreakdown && (
                                <span className="text-[11px] font-normal text-slate-500 ml-1">
                                  ({maleLabel[0]} {official.genderBreakdown.national.male} ·{' '}
                                  {femaleLabel[0]} {official.genderBreakdown.national.female})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
                            <div className="text-[11px] text-slate-500">
                              {t(lang, 'ሚስዮናዊ', 'Missionary')}
                            </div>
                            <div className="font-bold text-slate-900 mt-0.5">
                              {official.international}
                              {official.genderBreakdown && (
                                <span className="text-[11px] font-normal text-slate-500 ml-1">
                                  ({maleLabel[0]} {official.genderBreakdown.international.male} ·{' '}
                                  {femaleLabel[0]} {official.genderBreakdown.international.female})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2">
                            <div className="text-[11px] text-slate-500">
                              {t(lang, '2016 ዓ/ም (ብ/ክ/አ)', '2016 E.C. (N/R/L)')}
                            </div>
                            <div className="font-bold text-amber-800 mt-0.5">
                              {official.sent2016.national} / {official.sent2016.regional} /{' '}
                              {official.sent2016.local}
                            </div>
                          </div>
                        </div>

                        {official.note && (
                          <div className="text-[11px] text-slate-600">{official.note[lang]}</div>
                        )}
                      </div>
                    );
                  })()}

                  {/* 5 Membership Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(
                      [
                        [
                          t(lang, 'ከሕብረቱ አጠቃላይ አባላት', 'Total Fellowship Members'),
                          activeFellowship.totalMembers,
                        ],
                        [
                          t(lang, 'የወንጌል አገልግሎት አባል የሆኑ', 'Gospel Ministry Members'),
                          activeFellowship.gospelMinistryMembers,
                        ],
                        [
                          t(lang, 'አሁን በአገልግሎቱ እየከፈሉ ያሉ', 'Active Paying Members'),
                          activeFellowship.activePayingMembers,
                        ],
                        [
                          t(lang, 'አገልግሎቱን ሙሉ በሙሉ ያቋረጡ', 'Completely Discontinued'),
                          activeFellowship.discontinuedMembers,
                        ],
                        [
                          t(lang, 'በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ', 'Never Participated'),
                          activeFellowship.nonParticipatingMembers,
                        ],
                      ] as const
                    ).map(([label, g]) => {
                      const tot = sumGender(activeFellowship.totalMembers);
                      const val = sumGender(g);
                      return (
                        <div
                          key={label}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                        >
                          <div className="text-xs font-medium text-slate-600">{label}</div>
                          <div className="mt-1.5 flex items-baseline justify-between font-num">
                            <span className="text-lg font-bold text-slate-900">
                              {formatNumber(val)}
                            </span>
                            <span className="text-xs font-bold text-emerald-800">
                              {pct(val, tot)}
                            </span>
                          </div>
                          <div className="text-[11px] font-num text-slate-500 mt-0.5">
                            {maleLabel} {formatNumber(g.male)} · {femaleLabel}{' '}
                            {formatNumber(g.female)}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Dedicated Local Churches Name Directory (የአጥቢያዎች ስም ዝርዝር) */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {t(lang, 'የአጥቢያዎች ስም ዝርዝር', 'Local Churches Name Directory')} —{' '}
                          {txData(activeFellowship.name, lang)} (
                          {activeFellowship.localChurches.length})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {t(
                            lang,
                            'በሕብረቱ ውስጥ ያሉትን አጥቢያ ቤተክርስቲያናት ስም ዝርዝር እዚህ ማካተት፣ ማረም እና ማደራጀት ይችላሉ።',
                            'Add, edit, and organize the directory of local churches inside this fellowship.'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBulkChurchesOpen((v) => !v)}
                        className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap self-start sm:self-auto"
                      >
                        {bulkChurchesOpen
                          ? t(lang, 'ዝጋ', 'Close')
                          : t(lang, '+ ብዙ አጥቢያዎችን በአንድ ጊዜ አስገባ', '+ Bulk Add Local Churches')}
                      </button>
                    </div>

                    {bulkChurchesOpen && (
                      <form
                        onSubmit={handleBulkAddChurches}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
                      >
                        <label className="block text-xs font-semibold text-slate-700">
                          {t(
                            lang,
                            'የአጥቢያዎችን ስም ዝርዝር በአዲስ መስመር ወይም በኮማ (,) በመለየት ያስገቡ',
                            'Enter local church names separated by new lines or commas (,)'
                          )}
                        </label>
                        <textarea
                          rows={3}
                          value={bulkChurchesText}
                          onChange={(e) => setBulkChurchesText(e.target.value)}
                          placeholder={t(
                            lang,
                            'ምሳሌ፡\nመካነ ኢየሱስ አጥቢያ\nብርሃን ቃለ ሕይወት አጥቢያ',
                            'Example:\nMekane Eyesus Local Church\nBirhan Kale Heywet Local Church'
                          )}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs focus:border-emerald-700 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setBulkChurchesOpen(false)}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                          >
                            {t(lang, 'ሰርዝ', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            className="min-h-[36px] px-4 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                          >
                            {t(lang, 'ዝርዝሩን ጨምር', 'Add List')}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {activeFellowship.localChurches.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500 bg-white">
                          {t(
                            lang,
                            'እስካሁን የተመዘገበ አጥቢያ የለም። ከታች አዲስ አጥቢያ ማከል ይችላሉ።',
                            'No local churches recorded yet. You can add a local church below.'
                          )}
                        </div>
                      ) : (
                        activeFellowship.localChurches.map((ch, idx) => {
                          const churchMissionaries = sentMissionaries.filter(
                            (m) =>
                              m.sendingChurchName === ch ||
                              (ch === 'ብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን አጥቢያ' &&
                                m.sendingChurchName.startsWith('ብርብር ቃለ ሕይወት ቤተ ክርስቲያን'))
                          );
                          const isEditingRow = editingChurchIdx === idx;
                          return (
                            <div
                              key={`${ch}-${idx}`}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white text-xs"
                            >
                              {isEditingRow ? (
                                <div className="flex-1 flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={editingChurchValue}
                                    onChange={(e) => setEditingChurchValue(e.target.value)}
                                    className="flex-1 min-h-[36px] rounded border border-emerald-600 px-2.5 text-xs"
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditChurch(idx)}
                                    className="min-h-[34px] px-3 rounded bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{t(lang, 'አስቀምጥ', 'Save')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingChurchIdx(null)}
                                    className="min-h-[34px] px-2.5 rounded border border-slate-200 text-xs text-slate-600"
                                  >
                                    {t(lang, 'ተው', 'Cancel')}
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="font-num text-[11px] font-semibold text-slate-400 w-5">
                                      {idx + 1}.
                                    </span>
                                    <Building2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                                    <span className="font-semibold text-slate-800 truncate">
                                      {txData(ch, lang)}
                                    </span>
                                    <span className="text-slate-400">·</span>
                                    <span className="text-slate-500 font-num whitespace-nowrap">
                                      {churchMissionaries.length}{' '}
                                      {t(lang, 'ሚሽነሪዎች', 'Missionaries')}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditChurch(idx, ch)}
                                      className="p-1.5 text-slate-500 hover:text-emerald-800 rounded"
                                      title={t(lang, 'የአጥቢያ ስም አርም', 'Edit local church name')}
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveChurch(ch)}
                                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                                      title={t(lang, 'አጥቢያ አስወግድ', 'Remove local church')}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form onSubmit={handleAddChurch} className="flex gap-2">
                      <input
                        type="text"
                        value={newChurchName}
                        onChange={(e) => setNewChurchName(e.target.value)}
                        placeholder={t(
                          lang,
                          'አዲስ አጥቢያ ስም ጻፍና ጨምር...',
                          'Enter new local church name...'
                        )}
                        className="flex-1 min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs focus:border-emerald-700 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
                      >
                        {t(lang, '+ አጥቢያ ጨምር', '+ Add Church')}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Sent Missionaries from this Fellowship */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-800" />
                      <span>
                        {t(
                          lang,
                          `ከ${txData(activeFellowship.name, lang)} የተላኩ ሚሽነሪዎች (${sentMissionaries.length})`,
                          `Missionaries Sent from ${txData(activeFellowship.name, lang)} (${sentMissionaries.length})`
                        )}
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={openAddMisModal}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t(lang, 'አዲስ ሚሽነሪ ጨምር', 'Add Missionary')}</span>
                    </button>
                  </div>

                  {sentMissionaries.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      {t(
                        lang,
                        'እስካሁን ከዚህ ሕብረት የተመዘገበ ሚሽነሪ የለም።',
                        'No missionaries registered from this fellowship yet.'
                      )}
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ተ.ቁ', 'No.')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'የሚሽነሪ ምድብ', 'Category')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ሙሉ ስም', 'Full Name')}
                            </th>
                            <th className="text-center font-semibold px-2.5 py-2.5 whitespace-nowrap">
                              {t(lang, 'ጾታ', 'Sex')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ስልክ ቁጥር', 'Phone')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ያሉበት ክልል / የአገልግሎት ቦታ', 'Region / Field Location')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'የትምህርት ደረጃ', 'Education')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ላኪ አካል / ድርጅት', 'Sending Body / Church')}
                            </th>
                            <th className="text-right font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ወርሃዊ ድጋፍ (ብር)', 'Monthly Support (ETB)')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'የተሰማሩበት ቀን', 'Deployed Date')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ሁኔታ', 'Status')}
                            </th>
                            <th className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'ማስታወሻ', 'Notes')}
                            </th>
                            <th className="text-right font-semibold px-3 py-2.5 whitespace-nowrap">
                              {t(lang, 'እርምጃ', 'Actions')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sentMissionaries.map((m, idx) => {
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
                                <td className="px-3 py-2.5 text-slate-800 min-w-[200px]">
                                  {txData(m.sendingChurchName, lang)}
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
                                <td className="px-3 py-2.5 text-slate-600 min-w-[120px]">
                                  {txData(m.notes, lang) || '-'}
                                </td>
                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    {onOpenReportModal && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenReportModal(m.id, 'Q1')}
                                        className="min-h-[30px] px-2 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                                      >
                                        {t(lang, 'ሪፖርት', 'Report')}
                                      </button>
                                    )}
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
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {felStations.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <h4 className="text-xs font-bold text-slate-800 mb-2">
                        {t(
                          lang,
                          `በሕብረቱ የተጀመሩ የተከላ ጣቢያዎችና አጥቢያዎች (${felStations.length})`,
                          `Planting Stations & Matured Churches Started in This Fellowship (${felStations.length})`
                        )}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {felStations.map((st) => (
                          <div
                            key={st.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-slate-800">
                              {txData(st.name, lang)}
                            </span>
                            <span className="text-slate-500 ml-1.5">
                              (
                              {st.status === 'church'
                                ? t(lang, 'አጥቢያ ሆኗል', 'Matured Church')
                                : t(lang, 'የተከላ ጣቢያ', 'Planting Station')}
                              )
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Fellowship Plan & Execution Workspace (Syncs Directly to Zone Coordinator) */}
                <PlanExecutionWorkspace
                  mode="fellowship"
                  fellowships={data.fellowships}
                  activeFellowshipId={activeFellowship.id}
                  plans={data.plans || []}
                  selectedYear={selectedYear}
                  availableYears={availableYears}
                  onYearChange={onYearChange}
                  onUpsertPlan={onUpsertPlan}
                  onDeletePlan={onDeletePlan}
                  canEdit={true}
                  canDelete={true}
                  preparedByDefault={activeFellowship.coordinatorName}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'ሕብረቱን ለመሰረዝ እርግጠኛ ነዎት?', 'Are you sure you want to delete this fellowship?')}
            </h3>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                'ይህን ሕብረት ከዝርዝሩ ያስወግደዋል።',
                'This will permanently remove the fellowship from the list.'
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Go Back')}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(confirmDeleteId)}
                className="min-h-[38px] px-4 rounded-lg bg-red-700 text-xs font-semibold text-white"
              >
                {t(lang, 'አዎ፣ ሰርዝ', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Fellowship Modal (including Local Churches Name List!) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingFel
                  ? `${txData(editingFel.name, lang)} — ${t(lang, 'አርም', 'Edit')}`
                  : t(lang, 'አዲስ ሕብረት መዝግብ', 'Register New Fellowship')}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሕብረቱ ስም', 'Fellowship Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ዞን / አካባቢ', 'Zone / Area')}
                  </label>
                  <input
                    type="text"
                    value={form.zoneArea}
                    onChange={(e) => setForm({ ...form, zoneArea: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'የሕብረቱ አስተባባሪ', 'Fellowship Coordinator')}
                </label>
                <input
                  type="text"
                  value={form.coordinatorName}
                  onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'በሕብረቱ ውስጥ ያሉ አጥቢያዎች ስም ዝርዝር (በአዲስ መስመር ወይም በኮማ , ይለዩ)',
                    'Local Churches Name List (separate by new line or comma)'
                  )}
                </label>
                <textarea
                  rows={3}
                  value={churchesTextarea}
                  onChange={(e) => setChurchesTextarea(e.target.value)}
                  placeholder={t(
                    lang,
                    'የአጥቢያ ስሞችን ያስገቡ',
                    'Enter local church names'
                  )}
                  className="w-full rounded-lg border border-slate-300 p-3 text-xs focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold text-slate-700">
                        {t(lang, 'የአባላት መለኪያ', 'Membership Metric')}
                      </th>
                      <th className="text-right px-3 py-2 font-semibold text-slate-700 w-24">
                        {maleLabel}
                      </th>
                      <th className="text-right px-3 py-2 font-semibold text-slate-700 w-24">
                        {femaleLabel}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(
                      [
                        ['totalMembers', t(lang, 'ከሕብረቱ አጠቃላይ አባላት', 'Total Fellowship Members')],
                        ['gospelMinistryMembers', t(lang, 'የወንጌል አገልግሎት አባል የሆኑ', 'Gospel Ministry Members')],
                        ['activePayingMembers', t(lang, 'አሁን እየከፈሉ ያሉ', 'Active Paying Members')],
                        ['discontinuedMembers', t(lang, 'ሙሉ በሙሉ ያቋረጡ', 'Discontinued Members')],
                        ['nonParticipatingMembers', t(lang, 'ሙሉ በሙሉ ያልተሳተፉ', 'Non-Participating Members')],
                      ] as const
                    ).map(([field, label]) => (
                      <tr key={field}>
                        <td className="px-3 py-2 font-medium text-slate-800">{label}</td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={form[field].male}
                            onChange={(e) => handleGenderChange(field, 'male', e.target.value)}
                            className="w-full min-h-[36px] rounded border border-slate-300 px-2 text-right font-num"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={form[field].female}
                            onChange={(e) => handleGenderChange(field, 'female', e.target.value)}
                            className="w-full min-h-[36px] rounded border border-slate-300 px-2 text-right font-num"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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

      {/* Add / Edit Missionary Modal inside Fellowship */}
      {showMisModal && activeFellowship && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMis
                  ? t(lang, 'የሚሽነሪ መረጃ አርም', 'Edit Missionary')
                  : t(lang, 'አዲስ ሚሽነሪ መዝግብ', 'Register New Missionary')}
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
                    {t(lang, 'ላኪ አካል / አጥቢያ', 'Sending Body / Church')}
                  </label>
                  <input
                    type="text"
                    required
                    list="fel-local-churches-list"
                    value={misForm.sendingChurchName}
                    onChange={(e) => setMisForm({ ...misForm, sendingChurchName: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <datalist id="fel-local-churches-list">
                    {activeFellowship.localChurches.map((ch) => (
                      <option key={ch} value={ch} />
                    ))}
                  </datalist>
                </div>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የትምህርት ደረጃ', 'Education')}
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
                    {t(lang, 'የተሰማሩበት ቀን', 'Deployed Date')}
                  </label>
                  <input
                    type="text"
                    value={misForm.startYear}
                    onChange={(e) => setMisForm({ ...misForm, startYear: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <p className="text-xs text-slate-600">{txData(confirmDeleteMis.fullName, lang)}</p>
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
    </div>
  );
};
