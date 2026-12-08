import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Building2, CheckCircle2, Edit3, MapPin, Plus, Trash2, X } from 'lucide-react';
import type { MissionStoreData, PlantingStation, QuarterKey } from '../types/mission';
import { formatNumber, getQuarterLabel } from '../utils/calculations';
import { resolveStationQuarter } from '../utils/stationGrowth';
import { LiveMissionaryReportBoard } from './LiveMissionaryReportBoard';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface SpiritualSectorPageProps {
  data: MissionStoreData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  onAddYear: (yearLabel: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport?: (reportId: string) => void;
  onAddPlantingStation: (station: Omit<PlantingStation, 'id'>) => void;
  onPromoteStationToChurch: (stationId: string, year: string) => void;
  onUpdatePlantingStation?: (stationId: string, patch: Partial<PlantingStation>) => void;
  onDeletePlantingStation?: (stationId: string) => void;
}

export const SpiritualSectorPage: React.FC<SpiritualSectorPageProps> = ({
  data,
  selectedYear,
  onYearChange,
  onAddYear,
  onOpenReportModal,
  onDeleteReport,
  onAddPlantingStation,
  onPromoteStationToChurch,
  onUpdatePlantingStation,
  onDeletePlantingStation,
}) => {
  const { lang } = useLanguage();
  const [stationFilter, setStationFilter] = useState<'all' | 'station' | 'church'>('all');
  const [showAddStation, setShowAddStation] = useState(false);
  const [editingStation, setEditingStation] = useState<PlantingStation | null>(null);
  const [confirmDeleteStation, setConfirmDeleteStation] = useState<PlantingStation | null>(null);
  const [form, setForm] = useState<Omit<PlantingStation, 'id'>>({
    name: '',
    location: '',
    fellowshipId: data.fellowships[0]?.id || '',
    missionaryId: data.missionaries[0]?.id || '',
    startedYear: selectedYear,
    startedQuarter: 'Q1',
    status: 'station',
    becameChurchYear: '',
    believersCount: 0,
    notes: '',
  });

  const filteredStations = useMemo(() => {
    return data.plantingStations.filter((s) =>
      stationFilter === 'all' ? true : s.status === stationFilter
    );
  }, [data.plantingStations, stationFilter]);

  const totalStarted = data.plantingStations.length;
  const churchesCount = data.plantingStations.filter((s) => s.status === 'church').length;
  const activeStationsCount = totalStarted - churchesCount;
  const totalBelievers = data.plantingStations.reduce(
    (sum, s) => sum + (s.believersCount || 0),
    0
  );

  const openCreateStationModal = () => {
    setEditingStation(null);
    setForm({
      name: '',
      location: '',
      fellowshipId: data.fellowships[0]?.id || '',
      missionaryId: data.missionaries[0]?.id || '',
      startedYear: selectedYear,
      startedQuarter: 'Q1',
      status: 'station',
      becameChurchYear: '',
      believersCount: 0,
      notes: '',
    });
    setShowAddStation(true);
  };

  const openEditStationModal = (s: PlantingStation) => {
    setEditingStation(s);
    setForm({
      name: s.name,
      location: s.location,
      fellowshipId: s.fellowshipId,
      missionaryId: s.missionaryId,
      startedYear: s.startedYear,
      startedQuarter: s.startedQuarter || 'Q1',
      status: s.status,
      becameChurchYear: s.becameChurchYear || '',
      believersCount: s.believersCount,
      notes: s.notes || '',
    });
    setShowAddStation(true);
  };

  const handleSaveStation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload: Omit<PlantingStation, 'id'> = {
      ...form,
      becameChurchYear:
        form.status === 'church' ? form.becameChurchYear || selectedYear : undefined,
    };
    if (editingStation && onUpdatePlantingStation) {
      onUpdatePlantingStation(editingStation.id, payload);
    } else {
      onAddPlantingStation(payload);
    }
    setEditingStation(null);
    setShowAddStation(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="text-xs font-semibold text-emerald-800">
          {t(
            lang,
            'የመንፈሳዊ ዘርፍ ክትትል (ከወንጌል አገልግሎት ጋር ቀጥታ የተገናኘ)',
            'Spiritual Sector Tracking (Live-Synced with Gospel Ministry)'
          )}
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-0.5">
          {t(
            lang,
            'የመንፈሳዊ ዘርፍ ሪፖርት እና የተከላ ጣቢያዎች',
            'Spiritual Sector Reports & Church Planting Stations'
          )}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {t(
            lang,
            'የሚሽነሪዎች መንፈሳዊ ተግባራት ሪፖርት (የተመሰከረላቸው፣ የዳኑ፣ በንስሐ የተመለሱ፣ የተጠመቁ፣ ደቀመዝሙርነት) እና የተከላ ጣቢያዎች ወደ አጥቢያነት እድገት ቀጥታ ይታያል።',
            'Displays live missionary spiritual activity metrics (Witnessed, Saved, Restored, Baptized, Discipleship) and station-to-church growth.'
          )}
        </p>
      </div>

      {/* Live Synced Missionary Report Board */}
      <LiveMissionaryReportBoard
        contextLabel={t(
          lang,
          'የመንፈሳዊ ዘርፍ ገጽ — ቀጥታ የሚታይ የሚሽነሪዎች መንፈሳዊ ሪፖርት',
          'Spiritual Sector — Live Synced Missionary Report Board'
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

      {/* Planting Stations & Matured Local Churches Section */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500 font-medium">
              {t(lang, 'በሚሽነሪዎች የተጀመሩ ጠቅላላ', 'Total Started by Missionaries')}
            </div>
            <div className="mt-1.5 text-2xl font-bold font-num text-slate-900">
              {totalStarted}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'የተከላ ጣቢያ + አጥቢያ የሆኑ', 'Planting Stations + Matured Churches')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500 font-medium">
              {t(lang, 'አሁንም የተከላ ጣቢያ የሆኑ', 'Active Planting Stations')}
            </div>
            <div className="mt-1.5 text-2xl font-bold font-num text-amber-700">
              {activeStationsCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'በማደግ ላይ ያሉ ጣቢያዎች', 'Growing outreach stations')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500 font-medium">
              {t(lang, 'አጥቢያ የሆኑት (ሙሉ ቤተክርስቲያን)', 'Matured Local Churches')}
            </div>
            <div className="mt-1.5 text-2xl font-bold font-num text-emerald-800">
              {churchesCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'ራሳቸውን የቻሉ አጥቢያዎች', 'Established independent churches')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500 font-medium">
              {t(lang, 'በጣቢያዎች ያሉ አማኞች', 'Believers at Stations')}
            </div>
            <div className="mt-1.5 text-2xl font-bold font-num text-slate-900">
              {formatNumber(totalBelievers)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'በሁሉም የተከላ ጣቢያዎች', 'Across all planting stations')}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'በሚሽነሪዎች የተጀመሩ የተከላ ጣቢያዎችና አጥቢያ የሆኑት ዝርዝር',
                  'Planting Stations & Matured Churches List'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  lang,
                  'አዲስ የተከላ ጣቢያ መጨመር ወይም ያደገውን ጣቢያ ወደ አጥቢያነት ማሳደግ ይቻላል።',
                  'Add new planting stations or promote matured stations into local churches.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStationFilter('all')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    stationFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t(lang, 'ሁሉም', 'All')} ({totalStarted})
                </button>
                <button
                  type="button"
                  onClick={() => setStationFilter('station')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    stationFilter === 'station'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t(lang, 'የተከላ ጣቢያ', 'Stations')} ({activeStationsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStationFilter('church')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    stationFilter === 'church'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t(lang, 'አጥቢያ የሆኑ', 'Churches')} ({churchesCount})
                </button>
              </div>

              <button
                type="button"
                onClick={openCreateStationModal}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'አዲስ ጣቢያ ጨምር', 'Add Station')}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'የተከላ ጣቢያ / አጥቢያ ስም', 'Station / Church Name')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ቦታ / አድራሻ', 'Location')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ተጠሪ ሕብረት', 'Fellowship')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'የጀመረው ሚሽነሪ', 'Lead Missionary')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'የተጀመረበት', 'Started')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'አማኞች', 'Believers')}
                  </th>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ደረጃ', 'Stage')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-sm text-slate-500">
                      {t(
                        lang,
                        'እስካሁን የተመዘገበ የተከላ ጣቢያ የለም። አዲስ ጣቢያ ለመጨመር «አዲስ ጣቢያ ጨምር» የሚለውን ይጫኑ።',
                        'No planting stations recorded yet. Click "Add Station" to register one.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStations.map((s) => {
                  const fel = data.fellowships.find((f) => f.id === s.fellowshipId)?.name ?? '-';
                  const mis = data.missionaries.find((m) => m.id === s.missionaryId)?.fullName ?? '-';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{txData(s.name, lang)}</div>
                        {s.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {txData(s.notes, lang)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {txData(s.location, lang)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{txData(fel, lang)}</td>
                      <td className="px-4 py-3 text-slate-700">{txData(mis, lang)}</td>
                      <td className="px-4 py-3 text-right font-num text-slate-700 whitespace-nowrap">
                        {txData(s.startedYear, lang)} · {resolveStationQuarter(s)}
                      </td>
                      <td className="px-4 py-3 text-right font-num font-bold text-slate-900">
                        {formatNumber(s.believersCount)}
                      </td>
                      <td className="px-4 py-3">
                        {s.status === 'church' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t(lang, 'አጥቢያ ሆኗል', 'Matured Church')} (
                            {txData(s.becameChurchYear, lang)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Building2 className="w-3.5 h-3.5" />
                            {t(lang, 'የተከላ ጣቢያ', 'Planting Station')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {s.status === 'station' && (
                            <button
                              type="button"
                              onClick={() => onPromoteStationToChurch(s.id, selectedYear)}
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-md border border-emerald-700/30 bg-emerald-50 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>{t(lang, 'አጥቢያ አድርግ', 'Promote')}</span>
                            </button>
                          )}
                          {onUpdatePlantingStation && (
                            <button
                              type="button"
                              onClick={() => openEditStationModal(s)}
                              className="p-1.5 text-slate-500 hover:text-emerald-800 rounded"
                              title={t(lang, 'አርም', 'Edit')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeletePlantingStation && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStation(s)}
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
                })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Add / Edit Planting Station Modal */}
      {showAddStation && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingStation
                  ? t(lang, 'የተከላ ጣቢያ / አጥቢያ መረጃ አርም', 'Edit Station / Church')
                  : t(lang, 'አዲስ የተከላ ጣቢያ / አጥቢያ መዝግብ', 'Register New Station / Church')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStation(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStation} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'የጣቢያው / አጥቢያው ስም', 'Station / Church Name')}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t(
                    lang,
                    'ለምሳሌ፡ ቱም ማዕከል የተከላ ጣቢያ',
                    'e.g. Tum Center Planting Station'
                  )}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አድራሻ / ቦታ', 'Location / Address')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የአማኞች ብዛት', 'Believers Count')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.believersCount}
                    onChange={(e) =>
                      setForm({ ...form, believersCount: parseInt(e.target.value || '0', 10) || 0 })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ተጠሪ ሕብረት', 'Responsible Fellowship')}
                  </label>
                  <select
                    value={form.fellowshipId}
                    onChange={(e) => setForm({ ...form, fellowshipId: e.target.value })}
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
                    {t(lang, 'የጀመረው ሚሽነሪ', 'Lead Missionary')}
                  </label>
                  <select
                    value={form.missionaryId}
                    onChange={(e) => setForm({ ...form, missionaryId: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    {data.missionaries.map((m) => (
                      <option key={m.id} value={m.id}>
                        {txData(m.fullName, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተጀመረበት ዓመት', 'Year Started')}
                  </label>
                  <select
                    value={form.startedYear}
                    onChange={(e) => setForm({ ...form, startedYear: e.target.value })}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    {data.availableYears.map((y) => (
                      <option key={y} value={y}>
                        {txData(y, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተጀመረበት ሩብ ዓመት', 'Quarter Started')}
                  </label>
                  <select
                    value={form.startedQuarter || 'Q1'}
                    onChange={(e) =>
                      setForm({ ...form, startedQuarter: e.target.value as QuarterKey })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    {(['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).map((q) => (
                      <option key={q} value={q}>
                        {getQuarterLabel(q, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አሁን ያለበት ደረጃ', 'Current Status')}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'station' | 'church' })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm bg-white"
                  >
                    <option value="station">{t(lang, 'የተከላ ጣቢያ', 'Planting Station')}</option>
                    <option value="church">{t(lang, 'አጥቢያ ሆኗል', 'Matured Church')}</option>
                  </select>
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
                  onClick={() => setShowAddStation(false)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'መዝግብ', 'Register')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteStation && onDeletePlantingStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'ጣቢያውን ለመሰረዝ እርግጠኛ ነዎት?', 'Delete this planting station?')}
            </h3>
            <p className="text-xs text-slate-600">{txData(confirmDeleteStation.name, lang)}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteStation(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePlantingStation(confirmDeleteStation.id);
                  setConfirmDeleteStation(null);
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
