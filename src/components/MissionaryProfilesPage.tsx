import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  EvangelismMetrics,
  MissionStoreData,
  Missionary,
  MissionaryCategory,
  QuarterKey,
} from '../types/mission';
import {
  evaluateSalaryStatus,
  formatBirr,
  formatNumber,
  getActivityLabel,
  getAnnualMetrics,
  getCategoryLabel,
  getHalfYearMetrics,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface MissionaryProfilesPageProps {
  data: MissionStoreData;
  selectedYear: string;
  focusedMissionaryId: string | null;
  onSelectMissionary: (id: string | null) => void;
  onAddMissionary: (m: Omit<Missionary, 'id'>) => string;
  onUpdateMissionary: (id: string, patch: Partial<Missionary>) => void;
  onDeleteMissionary?: (id: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport?: (reportId: string) => void;
}

const ACTIVITY_KEYS: Array<keyof EvangelismMetrics> = [
  'witnessed',
  'saved',
  'restored',
  'baptized',
  'discipleship',
];

export const MissionaryProfilesPage: React.FC<MissionaryProfilesPageProps> = ({
  data,
  selectedYear,
  focusedMissionaryId,
  onSelectMissionary,
  onAddMissionary,
  onUpdateMissionary,
  onDeleteMissionary,
  onOpenReportModal,
  onDeleteReport,
}) => {
  const { lang } = useLanguage();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MissionaryCategory>('all');
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingMissionary, setEditingMissionary] = useState<Missionary | null>(null);
  const [confirmDeleteMis, setConfirmDeleteMis] = useState<Missionary | null>(null);

  const [form, setForm] = useState<Omit<Missionary, 'id'>>({
    fullName: '',
    gender: 'male',
    category: 'local',
    sendingFellowshipId: data.fellowships[0]?.id || '',
    sendingChurchName: data.fellowships[0]?.localChurches[0] || '',
    fieldLocation: '',
    startYear: selectedYear,
    phone: '',
    requiredMonthlySalary: 7500,
    actualMonthlySalary: 7500,
    zoneMonthlySupplement: 0,
    notes: '',
  });

  const filteredMissionaries = useMemo(() => {
    return data.missionaries.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const fel = data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
        return (
          m.fullName.toLowerCase().includes(q) ||
          txData(m.fullName, 'en').toLowerCase().includes(q) ||
          m.sendingChurchName.toLowerCase().includes(q) ||
          txData(m.sendingChurchName, 'en').toLowerCase().includes(q) ||
          m.fieldLocation.toLowerCase().includes(q) ||
          txData(m.fieldLocation, 'en').toLowerCase().includes(q) ||
          fel.toLowerCase().includes(q) ||
          txData(fel, 'en').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.missionaries, data.fellowships, categoryFilter, search]);

  const activeMissionary =
    data.missionaries.find((m) => m.id === focusedMissionaryId) ||
    filteredMissionaries[0] ||
    null;

  const activeFellowship = activeMissionary
    ? data.fellowships.find((f) => f.id === activeMissionary.sendingFellowshipId)
    : null;

  const activeSalary = activeMissionary ? evaluateSalaryStatus(activeMissionary) : null;
  const activeReport = activeMissionary
    ? data.reports.find((r) => r.missionaryId === activeMissionary.id && r.year === selectedYear)
    : undefined;
  const activeStations = activeMissionary
    ? data.plantingStations.filter((s) => s.missionaryId === activeMissionary.id)
    : [];

  const openAddModal = () => {
    const firstFel = data.fellowships[0];
    setEditingMissionary(null);
    setForm({
      fullName: '',
      gender: 'male',
      category: 'local',
      sendingFellowshipId: firstFel?.id || '',
      sendingChurchName: firstFel?.localChurches[0] || '',
      fieldLocation: '',
      startYear: selectedYear,
      phone: '',
      requiredMonthlySalary: 7500,
      actualMonthlySalary: 7500,
      zoneMonthlySupplement: 0,
      notes: '',
    });
    setShowFormModal(true);
  };

  const openEditModal = (m: Missionary) => {
    setEditingMissionary(m);
    setForm({
      fullName: m.fullName,
      gender: m.gender,
      category: m.category,
      sendingFellowshipId: m.sendingFellowshipId,
      sendingChurchName: m.sendingChurchName,
      fieldLocation: m.fieldLocation,
      startYear: m.startYear,
      phone: m.phone,
      requiredMonthlySalary: m.requiredMonthlySalary,
      actualMonthlySalary: m.actualMonthlySalary,
      zoneMonthlySupplement: m.zoneMonthlySupplement,
      notes: m.notes,
    });
    setShowFormModal(true);
  };

  const handleFellowshipSelectInForm = (felId: string) => {
    const fel = data.fellowships.find((f) => f.id === felId);
    setForm((prev) => ({
      ...prev,
      sendingFellowshipId: felId,
      sendingChurchName: fel?.localChurches[0] || '',
    }));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    if (editingMissionary) {
      onUpdateMissionary(editingMissionary.id, form);
      onSelectMissionary(editingMissionary.id);
    } else {
      const newId = onAddMissionary(form);
      onSelectMissionary(newId);
    }
    setShowFormModal(false);
  };

  const selectedFormFellowship = data.fellowships.find(
    (f) => f.id === form.sendingFellowshipId
  );

  const genderLabel = (g: 'male' | 'female') =>
    g === 'male' ? t(lang, 'ወንድ', 'Male') : t(lang, 'ሴት', 'Female');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            {t(lang, 'የሚሽነሪዎች ሙሉ መገለጫ እና ላኪ አጥቢያ መዝገብ', 'Missionary Roster & Sending Church Registry')}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {t(lang, 'የሚሽነሪዎች ፕሮፋይል እና ላኪ አጥቢያ ክትትል', 'Missionary Profiles & Sending Churches')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              lang,
              'እያንዳንዱ ሚሽነሪ ከየትኛው ሕብረት እና ከሕብረቱ ውስጥ ከየትኛው አጥቢያ እንደተላከ፣ የአገልግሎት ቦታውንና የደመወዝ ሁኔታውን ያሳያል።',
              'Shows each missionary sending fellowship, sending local church, field location, and monthly support adequacy.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'አዲስ ሚሽነሪ መዝግብ', 'Register Missionary')}</span>
        </button>
      </div>

      {/* Master-Detail Profile Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  lang,
                  'በስም፣ በሕብረት ወይም በላኪ አጥቢያ ፈልግ...',
                  'Search by name, fellowship, or church...'
                )}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 pl-9 pr-3 text-xs focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | MissionaryCategory)
              }
              className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="all">
                {t(lang, 'ሁሉም ምድቦች', 'All Categories')} ({data.missionaries.length})
              </option>
              <option value="international">{getCategoryLabel('international', lang)}</option>
              <option value="national">{getCategoryLabel('national', lang)}</option>
              <option value="regional">{getCategoryLabel('regional', lang)}</option>
              <option value="local">{getCategoryLabel('local', lang)}</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {filteredMissionaries.map((m) => {
              const fel =
                data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
              const sal = evaluateSalaryStatus(m);
              const isActive = activeMissionary?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMissionary(m.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    isActive ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {txData(m.fullName, lang)}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {getCategoryLabel(m.category, lang)} · {genderLabel(m.gender)}
                      </div>
                    </div>
                    {!sal.isAdequate && (
                      <span className="text-[11px] font-semibold text-red-700 whitespace-nowrap">
                        {t(lang, 'ክፍያ ጉድለት', 'Underpaid')}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    {t(lang, 'ላኪ ሕብረት:', 'Fellowship:')}{' '}
                    <strong className="text-slate-800">{txData(fel, lang)}</strong>
                    <br />
                    {t(lang, 'ላኪ አጥቢያ:', 'Sending Church:')}{' '}
                    <strong className="text-emerald-900">
                      {txData(m.sendingChurchName, lang)}
                    </strong>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Detail Profile Card */}
        <div className="lg:col-span-7 space-y-4">
          {!activeMissionary ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {t(
                lang,
                'የሚሽነሪ ፕሮፋይል ለማየት ከግራ በኩል ይምረጡ።',
                'Select a missionary from the list to view their profile.'
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
              {/* Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-semibold text-emerald-800">
                    {getCategoryLabel(activeMissionary.category, lang)}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {txData(activeMissionary.fullName, lang)}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{genderLabel(activeMissionary.gender)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {txData(activeMissionary.fieldLocation, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-num">
                      <Phone className="w-3.5 h-3.5" />
                      {activeMissionary.phone || '-'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeMissionary)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'ፕሮፋይል አርም', 'Edit Profile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReportModal(activeMissionary.id, 'Q1')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
                  >
                    <span>{t(lang, 'ሩብ ዓመት ሪፖርት አስገባ', 'Add Quarterly Report')}</span>
                  </button>
                  {onDeleteMissionary && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMis(activeMissionary)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'ሰርዝ', 'Delete')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Sending Fellowship & Church Traceability */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <UserCheck className="w-4 h-4 text-emerald-800" />
                    <span>{t(lang, 'የላከው ሕብረት እና አጥቢያ', 'Sending Fellowship & Church')}</span>
                  </div>
                  <div className="mt-2 space-y-1 text-sm">
                    <div>
                      <span className="text-slate-500 text-xs">
                        {t(lang, 'ሕብረት፦', 'Fellowship:')}{' '}
                      </span>
                      <strong className="text-slate-900">
                        {txData(activeFellowship?.name, lang) || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 text-xs">
                        {t(lang, 'ከሕብረቱ ውስጥ ላኪ አጥቢያ፦', 'Sending Local Church:')}{' '}
                      </span>
                      <strong className="text-emerald-900">
                        {txData(activeMissionary.sendingChurchName, lang)}
                      </strong>
                    </div>
                    <div className="text-xs text-slate-500 pt-1">
                      {t(lang, 'የተላከበት ዓመት፦', 'Start Year:')}{' '}
                      {txData(activeMissionary.startYear, lang)}
                    </div>
                  </div>
                </div>

                {/* Salary Adequacy Box */}
                {activeSalary && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                      <span>{t(lang, 'ወርሃዊ የደመወዝ ድጋፍ ሁኔታ', 'Monthly Salary Status')}</span>
                      {activeSalary.isAdequate ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t(lang, 'በቂ ክፍያ', 'Adequate')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {t(lang, 'ከተፈለገው በታች', 'Below Required')}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 space-y-1 text-xs font-num">
                      <div className="flex justify-between">
                        <span className="text-slate-600">
                          {t(lang, 'እንደ አካባቢ ሁኔታ የሚያስፈልግ:', 'Required Salary:')}
                        </span>
                        <strong className="text-slate-900">
                          {formatBirr(activeMissionary.requiredMonthlySalary, lang)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">
                          {t(lang, 'ላኪ አጥቢያ የሚከፍለው:', 'Church Pays:')}
                        </span>
                        <strong className="text-emerald-900">
                          {formatBirr(activeMissionary.actualMonthlySalary, lang)}
                        </strong>
                      </div>
                      {activeSalary.shortfall > 0 && (
                        <div className="flex justify-between text-red-700">
                          <span>{t(lang, 'ጉድለት / የቀጠና ድጋፍ:', 'Shortfall / Zone Supp.:')}</span>
                          <strong>
                            -{formatBirr(activeSalary.shortfall, lang)} (+
                            {formatBirr(activeMissionary.zoneMonthlySupplement, lang)})
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Individual Report Breakdown for Selected Year */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {t(
                      lang,
                      `የ${txData(selectedYear, lang)} ዓመት ዝርዝር ሪፖርት (ሩብ ዓመት፣ ግማሽ ዓመት እና ዓመታዊ)`,
                      `${txData(selectedYear, lang)} Detailed Report (Quarterly, Half-Year & Annual)`
                    )}
                  </h3>
                  {onDeleteReport && activeReport && (
                    <button
                      type="button"
                      onClick={() => onDeleteReport(activeReport.id)}
                      className="text-xs font-semibold text-red-700 hover:underline whitespace-nowrap"
                    >
                      {t(lang, 'የዚህን ዓመት ሪፖርት ሰርዝ', 'Delete Year Report')}
                    </button>
                  )}
                </div>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="text-left font-semibold px-3 py-2.5">
                          {t(lang, 'ተግባር', 'Activity')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5">
                          {t(lang, '1ኛ ሩብ', 'Q1')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5">
                          {t(lang, '2ኛ ሩብ', 'Q2')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5 bg-slate-100/80">
                          {t(lang, '1ኛ ግማሽ', '1st Half')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5">
                          {t(lang, '3ኛ ሩብ', 'Q3')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5">
                          {t(lang, '4ኛ ሩብ', 'Q4')}
                        </th>
                        <th className="text-right font-semibold px-2.5 py-2.5 bg-slate-100/80">
                          {t(lang, '2ኛ ግማሽ', '2nd Half')}
                        </th>
                        <th className="text-right font-bold px-3 py-2.5 bg-emerald-50 text-emerald-950">
                          {t(lang, 'ዓመታዊ ድምር', 'Annual Total')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-num">
                      {ACTIVITY_KEYS.map((key) => {
                        const h1 = getHalfYearMetrics(activeReport, 1);
                        const h2 = getHalfYearMetrics(activeReport, 2);
                        const ann = getAnnualMetrics(activeReport);
                        return (
                          <tr key={key}>
                            <td className="px-3 py-2.5 font-sans font-medium text-slate-800">
                              {getActivityLabel(key, lang)}
                            </td>
                            <td className="px-2.5 py-2.5 text-right text-slate-600">
                              {activeReport ? formatNumber(sumGender(activeReport.quarters.Q1[key])) : 0}
                            </td>
                            <td className="px-2.5 py-2.5 text-right text-slate-600">
                              {activeReport ? formatNumber(sumGender(activeReport.quarters.Q2[key])) : 0}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-semibold bg-slate-50 text-slate-900">
                              {formatNumber(sumGender(h1[key]))}
                            </td>
                            <td className="px-2.5 py-2.5 text-right text-slate-600">
                              {activeReport ? formatNumber(sumGender(activeReport.quarters.Q3[key])) : 0}
                            </td>
                            <td className="px-2.5 py-2.5 text-right text-slate-600">
                              {activeReport ? formatNumber(sumGender(activeReport.quarters.Q4[key])) : 0}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-semibold bg-slate-50 text-slate-900">
                              {formatNumber(sumGender(h2[key]))}
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold bg-emerald-50/70 text-emerald-950">
                              {formatNumber(sumGender(ann[key]))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Stations started by this missionary */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  {t(
                    lang,
                    `በዚህ ሚሽነሪ የተጀመሩ የተከላ ጣቢያዎችና አጥቢያ የሆኑት (${activeStations.length})`,
                    `Planting Stations & Churches Started (${activeStations.length})`
                  )}
                </h3>
                {activeStations.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {t(lang, 'እስካሁን የተመዘገበ የተከላ ጣቢያ የለም።', 'No planting stations recorded yet.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeStations.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {txData(st.name, lang)}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {txData(st.location, lang)} · {formatNumber(st.believersCount)}{' '}
                            {t(lang, 'አማኞች', 'believers')}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                            st.status === 'church' ? 'text-emerald-800' : 'text-amber-700'
                          }`}
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          {st.status === 'church'
                            ? t(lang, 'አጥቢያ ሆኗል', 'Matured Church')
                            : t(lang, 'የተከላ ጣቢያ', 'Planting Station')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeMissionary.notes && (
                <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <strong>{t(lang, 'ማስታወሻ፦', 'Notes:')}</strong>{' '}
                  {txData(activeMissionary.notes, lang)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Missionary Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMissionary
                  ? t(lang, 'የሚሽነሪ ፕሮፋይል አርም', 'Edit Missionary Profile')
                  : t(lang, 'አዲስ ሚሽነሪ መዝግብ', 'Register New Missionary')}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveForm} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሚሽነሪ ሙሉ ስም', 'Missionary Full Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder={t(lang, 'ለምሳሌ፡ ወንድም ሳሙኤል ገዛኸኝ', 'e.g. Bro. Samuel Gezahegn')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ጾታ', 'Gender')}
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) =>
                      setForm({ ...form, gender: e.target.value as 'male' | 'female' })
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
                    {t(lang, 'የሚሽነሪ ምድብ', 'Missionary Category')}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as MissionaryCategory })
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
                    {t(lang, 'የአገልግሎት ቦታ', 'Field Location')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fieldLocation}
                    onChange={(e) => setForm({ ...form, fieldLocation: e.target.value })}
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
                    value={form.sendingFellowshipId}
                    onChange={(e) => handleFellowshipSelectInForm(e.target.value)}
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
                    {t(lang, 'ከሕብረቱ ውስጥ ላኪ አጥቢያ', 'Sending Local Church')}
                  </label>
                  <input
                    type="text"
                    required
                    list="fellowship-churches-list"
                    value={form.sendingChurchName}
                    onChange={(e) => setForm({ ...form, sendingChurchName: e.target.value })}
                    placeholder={t(
                      lang,
                      'ከሕብረቱ ውስጥ ላኪ አጥቢያ ይምረጡ ወይም ይጻፉ',
                      'Select or enter sending local church'
                    )}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <datalist id="fellowship-churches-list">
                    {selectedFormFellowship?.localChurches.map((ch) => (
                      <option key={ch} value={ch} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሚያስፈልግ ደመወዝ (ብር)', 'Required Salary (ETB)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.requiredMonthlySalary}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        requiredMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አጥቢያው የሚከፍለው (ብር)', 'Church Paid (ETB)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.actualMonthlySalary}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        actualMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የቀጠና ድጋፍ (ብር)', 'Zone Supplement (ETB)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.zoneMonthlySupplement}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        zoneMonthlySupplement: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ስልክ ቁጥር', 'Phone Number')}
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተመደበበት ዓመት', 'Start Year')}
                  </label>
                  <input
                    type="text"
                    value={form.startYear}
                    onChange={(e) => setForm({ ...form, startYear: e.target.value })}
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
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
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

      {confirmDeleteMis && onDeleteMissionary && (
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
                  onSelectMissionary(null);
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
