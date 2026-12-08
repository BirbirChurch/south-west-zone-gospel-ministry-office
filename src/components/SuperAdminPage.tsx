import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type {
  AccessCodeSummary,
  AuditLogEntry,
  Fellowship,
  MissionStoreData,
  Missionary,
  MissionaryCategory,
  NavSection,
  PlantingStation,
  QuarterKey,
  UserRole,
} from '../types/mission';
import {
  evaluateSalaryStatus,
  formatBirr,
  formatNumber,
  getAnnualMetrics,
  getCategoryLabel,
  sumGender,
} from '../utils/calculations';
import { useLanguage } from '../i18n/LanguageContext';
import {
  ROLE_LABELS_BY_LANG,
  SECTION_LABELS_BY_LANG,
  t,
  txData,
} from '../i18n/translations';

interface SuperAdminPageProps {
  authToken: string;
  data: MissionStoreData;
  selectedYear: string;
  onExportExcel: () => void;
  onResetDefaults: () => Promise<boolean>;
  onLockApp: () => void;
  onNavigate: (section: NavSection) => void;
  onUpdateFellowship: (id: string, patch: Partial<Fellowship>) => void;
  onDeleteFellowship: (id: string) => void;
  onUpdateMissionary: (id: string, patch: Partial<Missionary>) => void;
  onDeleteMissionary: (id: string) => void;
  onOpenReportModal: (missionaryId?: string, quarter?: QuarterKey) => void;
  onDeleteReport: (reportId: string) => void;
  onUpdatePlantingStation: (id: string, patch: Partial<PlantingStation>) => void;
  onDeletePlantingStation: (id: string) => void;
}

type AdminTab = 'passcodes' | 'fellowships' | 'missionaries' | 'reports' | 'stations';

const SELECTABLE_SECTIONS: NavSection[] = [
  'overview',
  'zone',
  'fellowships',
  'gospel',
  'spiritual',
  'admin',
  'missionaries',
];

export const SuperAdminPage: React.FC<SuperAdminPageProps> = ({
  authToken,
  data,
  selectedYear,
  onExportExcel,
  onResetDefaults,
  onLockApp,
  onNavigate,
  onUpdateFellowship,
  onDeleteFellowship,
  onUpdateMissionary,
  onDeleteMissionary,
  onOpenReportModal,
  onDeleteReport,
  onUpdatePlantingStation,
  onDeletePlantingStation,
}) => {
  const { lang } = useLanguage();
  const SECTION_LABELS = SECTION_LABELS_BY_LANG[lang];
  const ROLE_LABELS = ROLE_LABELS_BY_LANG[lang];

  const [activeTab, setActiveTab] = useState<AdminTab>('passcodes');
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [accessCodes, setAccessCodes] = useState<AccessCodeSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Change Master PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newMasterPin, setNewMasterPin] = useState('');
  const [confirmMasterPin, setConfirmMasterPin] = useState('');

  // Create Fellowship / Zone / Admin PIN state
  const [codeMode, setCodeMode] = useState<'zone' | 'fellowship' | 'super_admin'>('zone');
  const [selectedFellowshipForPin, setSelectedFellowshipForPin] = useState(
    data.fellowships[0]?.id || ''
  );
  const [codeLabel, setCodeLabel] = useState('');
  const [codeRole, setCodeRole] = useState<UserRole>('coordinator');
  const [codePin, setCodePin] = useState('');
  const [codeSections, setCodeSections] = useState<NavSection[]>([
    'zone',
    'overview',
    'fellowships',
    'gospel',
    'spiritual',
    'admin',
    'missionaries',
  ]);

  // Edit Access Code / Change PIN Modal
  const [editingCode, setEditingCode] = useState<AccessCodeSummary | null>(null);
  const [editCodeLabel, setEditCodeLabel] = useState('');
  const [editCodeNewPin, setEditCodeNewPin] = useState('');
  const [editCodeSections, setEditCodeSections] = useState<NavSection[]>([]);

  // Edit Fellowship Modal inside Admin
  const [editingFellowship, setEditingFellowship] = useState<Fellowship | null>(null);
  const [editFelName, setEditFelName] = useState('');
  const [editFelZone, setEditFelZone] = useState('');
  const [editFelCoord, setEditFelCoord] = useState('');
  const [editFelChurches, setEditFelChurches] = useState('');

  // Edit Missionary Modal inside Admin
  const [editingMissionary, setEditingMissionary] = useState<Missionary | null>(null);
  const [editMisForm, setEditMisForm] = useState<Partial<Missionary>>({});

  // Edit Station Modal inside Admin
  const [editingStation, setEditingStation] = useState<PlantingStation | null>(null);
  const [editStForm, setEditStForm] = useState<Partial<PlantingStation>>({});

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'fellowship' | 'missionary' | 'report' | 'station' | 'reset';
    id: string;
    label: string;
  } | null>(null);

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Lang': lang,
        },
      });
      if (res.ok) {
        const body = await res.json();
        setUsingEnvPasscode(Boolean(body.usingEnvPasscode));
        setAccessCodes(body.accessCodes || []);
        setAuditLogs(body.auditLogs || []);
      }
    } catch {
      setErrorMessage(
        t(lang, 'የአድሚን መረጃ መጫን አልተቻለም።', 'Unable to load admin overview.')
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, lang]);

  useEffect(() => {
    loadAdminOverview();
  }, [loadAdminOverview]);

  const showNotice = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3400);
  };

  const handleChangeMasterPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (newMasterPin.trim().length < 4) {
      setErrorMessage(
        t(
          lang,
          'አዲሱ ሚስጢር ቁጥር ቢያንስ 4 ቁምፊ መሆን አለበት።',
          'New PIN must be at least 4 characters.'
        )
      );
      return;
    }
    if (newMasterPin.trim() !== confirmMasterPin.trim()) {
      setErrorMessage(
        t(
          lang,
          'አዲሱ ሚስጢር ቁጥር እና ማረጋገጫው አልተመሳሰሉም።',
          'New PIN and confirmation do not match.'
        )
      );
      return;
    }
    const res = await fetch('/api/admin/change-master-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'X-Lang': lang,
      },
      body: JSON.stringify({
        currentPin: currentPin.trim(),
        newPin: newMasterPin.trim(),
        lang,
      }),
    });
    const body = await res.json();
    if (!res.ok) {
      setErrorMessage(
        body.error || t(lang, 'ሚስጢር ቁጥር መቀየር አልተቻለም።', 'Failed to change master PIN.')
      );
      return;
    }
    setCurrentPin('');
    setNewMasterPin('');
    setConfirmMasterPin('');
    showNotice(
      t(
        lang,
        'ዋናው የሁሉ ተቆጣጣሪ አድሚን ሚስጢር ቁጥር ተቀይሯል።',
        'Master Super Admin PIN has been updated.'
      )
    );
    loadAdminOverview();
  };

  const handleCreateAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const targetFel = data.fellowships.find((f) => f.id === selectedFellowshipForPin);
    const finalLabel =
      codeMode === 'fellowship'
        ? codeLabel.trim() ||
          t(
            lang,
            `${targetFel?.name || 'ሕብረት'} መግቢያ`,
            `${txData(targetFel?.name, 'en') || 'Fellowship'} Login`
          )
        : codeMode === 'zone'
          ? codeLabel.trim() || t(lang, 'ደቡብ ምዕራብ ቀጠና አስተባባሪ', 'Southwest Zone Coordinator')
          : codeLabel.trim();

    if (!finalLabel || codePin.trim().length < 4) {
      setErrorMessage(
        t(
          lang,
          'እባክዎ ስም እና ቢያንስ 4 ቁምፊ ያለው ሚስጢር ቁጥር ያስገቡ።',
          'Please enter a label and a PIN of at least 4 characters.'
        )
      );
      return;
    }

    const res = await fetch('/api/admin/access-codes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'X-Lang': lang,
      },
      body: JSON.stringify({
        label: finalLabel,
        portalType: codeMode,
        role: codeMode === 'super_admin' ? 'super_admin' : codeRole,
        fellowshipId: codeMode === 'fellowship' ? selectedFellowshipForPin : undefined,
        pin: codePin.trim(),
        lang,
        allowedSections:
          codeMode === 'fellowship'
            ? ['fellowships']
            : codeMode === 'super_admin'
              ? [...SELECTABLE_SECTIONS, 'superadmin']
              : codeSections,
      }),
    });
    const body = await res.json();
    if (!res.ok) {
      setErrorMessage(body.error || t(lang, 'መፍጠር አልተቻለም።', 'Failed to create access code.'));
      return;
    }
    setAccessCodes(body.accessCodes || []);
    setAuditLogs(body.auditLogs || []);
    setCodeLabel('');
    setCodePin('');
    showNotice(
      t(
        lang,
        `«${finalLabel}» የመግቢያ ሚስጢር ቁጥር ተፈጥሯል።`,
        `Access PIN created for "${finalLabel}".`
      )
    );
  };

  const handleOpenEditCode = (code: AccessCodeSummary) => {
    setEditingCode(code);
    setEditCodeLabel(code.label);
    setEditCodeNewPin('');
    setEditCodeSections(code.allowedSections);
  };

  const handleSaveEditCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCode) return;
    if (editCodeNewPin.trim() && editCodeNewPin.trim().length < 4) {
      setErrorMessage(
        t(
          lang,
          'አዲሱ ሚስጢር ቁጥር ቢያንስ 4 ቁምፊ መሆን አለበት።',
          'New PIN must be at least 4 characters.'
        )
      );
      return;
    }
    const res = await fetch(`/api/admin/access-codes/${editingCode.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'X-Lang': lang,
      },
      body: JSON.stringify({
        label: editCodeLabel.trim() || editingCode.label,
        allowedSections: editingCode.fellowshipId ? ['fellowships'] : editCodeSections,
        newPin: editCodeNewPin.trim() || undefined,
        lang,
      }),
    });
    const body = await res.json();
    if (!res.ok) {
      setErrorMessage(body.error || t(lang, 'ማስተካከል አልተቻለም።', 'Failed to update access code.'));
      return;
    }
    setAccessCodes(body.accessCodes || []);
    setAuditLogs(body.auditLogs || []);
    setEditingCode(null);
    showNotice(
      t(lang, 'የመግቢያ ሚስጢር ቁጥር መረጃው ተሻሽሏል።', 'Access code details updated.')
    );
  };

  const handleToggleCodeActive = async (code: AccessCodeSummary) => {
    const res = await fetch(`/api/admin/access-codes/${code.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'X-Lang': lang,
      },
      body: JSON.stringify({ active: !code.active, lang }),
    });
    if (res.ok) {
      const body = await res.json();
      setAccessCodes(body.accessCodes || []);
      setAuditLogs(body.auditLogs || []);
      showNotice(
        t(
          lang,
          `${code.label} — ሁኔታው ተቀይሯል።`,
          `${code.label} — status updated.`
        )
      );
    }
  };

  const handleDeleteCode = async (code: AccessCodeSummary) => {
    const res = await fetch(`/api/admin/access-codes/${code.id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'X-Lang': lang,
      },
    });
    if (res.ok) {
      const body = await res.json();
      setAccessCodes(body.accessCodes || []);
      setAuditLogs(body.auditLogs || []);
      showNotice(t(lang, `${code.label} ተሰርዟል።`, `${code.label} deleted.`));
    }
  };

  const handleSaveFellowshipEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFellowship) return;
    const churches = editFelChurches
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateFellowship(editingFellowship.id, {
      name: editFelName.trim() || editingFellowship.name,
      zoneArea: editFelZone.trim(),
      coordinatorName: editFelCoord.trim(),
      localChurches: churches,
    });
    setEditingFellowship(null);
    showNotice(
      t(
        lang,
        'የሕብረቱ መረጃ እና የአጥቢያዎች ስም ዝርዝር ተዘምኗል።',
        'Fellowship details and local church directory updated.'
      )
    );
  };

  const handleSaveMissionaryEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMissionary) return;
    onUpdateMissionary(editingMissionary.id, editMisForm);
    setEditingMissionary(null);
    showNotice(t(lang, 'የሚሽነሪው መረጃ ተሻሽሏል።', 'Missionary details updated.'));
  };

  const handleSaveStationEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStation) return;
    onUpdatePlantingStation(editingStation.id, editStForm);
    setEditingStation(null);
    showNotice(t(lang, 'የተከላ ጣቢያው መረጃ ተሻሽሏል።', 'Planting station updated.'));
  };

  const handleConfirmDeleteAction = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'fellowship') {
      onDeleteFellowship(deleteTarget.id);
      showNotice(t(lang, `${deleteTarget.label} ተሰርዟል።`, `${deleteTarget.label} deleted.`));
    } else if (deleteTarget.type === 'missionary') {
      onDeleteMissionary(deleteTarget.id);
      showNotice(t(lang, `${deleteTarget.label} ተሰርዟል።`, `${deleteTarget.label} deleted.`));
    } else if (deleteTarget.type === 'report') {
      onDeleteReport(deleteTarget.id);
      showNotice(t(lang, 'የሪፖርት መዝገቡ ተሰርዟል።', 'Report entry deleted.'));
    } else if (deleteTarget.type === 'station') {
      onDeletePlantingStation(deleteTarget.id);
      showNotice(t(lang, `${deleteTarget.label} ተሰርዟል።`, `${deleteTarget.label} deleted.`));
    } else if (deleteTarget.type === 'reset') {
      const ok = await onResetDefaults();
      if (ok) {
        showNotice(
          t(
            lang,
            'መረጃው ወደ መጀመሪያው መነሻ ሁኔታ ተመልሷል።',
            'Database has been restored to initial defaults.'
          )
        );
        loadAdminOverview();
      }
    }
    setDeleteTarget(null);
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sw_khc_mission_backup_${selectedYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0f2922] text-amber-300 flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              {t(
                lang,
                'የከፍተኛ አመራር የቁጥጥር፣ የማረም፣ የማጥፋት እና የሚስጢር ቁጥር መቀየሪያ ማዕከል',
                'Executive Control, Editing, Deletion & PIN Management Center'
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                'የሚስጢር ቁጥር እና የሁሉ ተቆጣጣሪ አድሚን ገጽ',
                'PIN Security & Super Admin Control'
              )}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {t(
                lang,
                'እያንዳንዱን ሕብረት፣ አጥቢያ፣ ሚሽነሪ፣ ሪፖርት፣ የተከላ ጣቢያ እና የመግቢያ ሚስጢር ቁጥር መቆጣጠር፣ ማረም እና መሰረዝ ይችላሉ።',
                'Manage, edit, or delete any fellowship, church, missionary, report, planting station, and portal access PIN.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLockApp}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap"
          >
            <Lock className="w-4 h-4" />
            <span>{t(lang, 'ስርዓቱን ቆልፍ', 'Lock System')}</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t(lang, 'ሙሉ Excel', 'Full Excel')}</span>
          </button>
        </div>
      </section>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {errorMessage}
        </div>
      )}

      {/* Super Admin Control Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl">
        {(
          [
            ['passcodes', t(lang, 'ሚስጢር ቁጥሮች እና ኦዲት', 'PINs & Audit Log'), KeyRound],
            [
              'fellowships',
              `${t(lang, 'ሕብረቶች እና አጥቢያዎች', 'Fellowships & Churches')} (${data.fellowships.length})`,
              Building2,
            ],
            [
              'missionaries',
              `${t(lang, 'ሚሽነሪዎች', 'Missionaries')} (${data.missionaries.length})`,
              Users,
            ],
            ['reports', `${t(lang, 'ሪፖርቶች', 'Reports')} (${data.reports.length})`, FileSpreadsheet],
            [
              'stations',
              `${t(lang, 'የተከላ ጣቢያዎች', 'Planting Stations')} (${data.plantingStations.length})`,
              Shield,
            ],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === id
                ? 'bg-[#0f2922] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PASSCODES, FELLOWSHIP LOGINS & AUDIT LOG */}
      {activeTab === 'passcodes' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Change Master PIN */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">
                  {t(lang, 'ዋና የአድሚን ሚስጢር ቁጥር መቀየሪያ', 'Change Master Admin PIN')}
                </h2>
              </div>

              {usingEnvPasscode ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
                  {t(
                    lang,
                    'ዋናው የአድሚን ሚስጢር ቁጥር በ ADMIN_PASSCODE Settings → Secrets ላይ ተቀምጧል።',
                    'Master Admin PIN is locked via ADMIN_PASSCODE in Settings → Secrets.'
                  )}
                </div>
              ) : (
                <form onSubmit={handleChangeMasterPin} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'የአሁኑ ሚስጢር ቁጥር', 'Current PIN')}
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'አዲስ ሚስጢር ቁጥር (ቢያንስ 4 ቁምፊ)', 'New PIN (min 4 characters)')}
                    </label>
                    <input
                      type="password"
                      required
                      value={newMasterPin}
                      onChange={(e) => setNewMasterPin(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'አዲሱን ሚስጢር ቁጥር ያረጋግጡ', 'Confirm New PIN')}
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmMasterPin}
                      onChange={(e) => setConfirmMasterPin(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31]"
                  >
                    {t(lang, 'ዋና ሚስጢር ቁጥር ቀይር', 'Update Master PIN')}
                  </button>
                </form>
              )}
            </div>

            {/* Create Portal PINs */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-emerald-800" />
                  <h2 className="text-base font-bold text-slate-900">
                    {t(lang, 'የ3ቱ መግቢያዎች ሚስጢር ቁጥር ፍጠር', 'Create Portal Access PINs')}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCodeMode('zone')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                      codeMode === 'zone'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {t(lang, 'ደቡብ ምዕራብ ቀጠና', 'Southwest Zone')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeMode('fellowship')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                      codeMode === 'fellowship'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {t(lang, 'ሕብረቶች', 'Fellowships')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeMode('super_admin')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                      codeMode === 'super_admin'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {t(lang, 'የዋና አድሚን', 'Super Admin')}
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreateAccessCode} className="space-y-3">
                {codeMode === 'fellowship' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'ሕብረት ይምረጡ', 'Select Fellowship')}
                      </label>
                      <select
                        value={selectedFellowshipForPin}
                        onChange={(e) => setSelectedFellowshipForPin(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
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
                        {t(lang, 'የተጠቃሚ መለያ ስም (አማራጭ)', 'User Label (Optional)')}
                      </label>
                      <input
                        type="text"
                        value={codeLabel}
                        onChange={(e) => setCodeLabel(e.target.value)}
                        placeholder={t(lang, 'ለምሳሌ፡ የጂማ ሕብረት መሪ', 'e.g. Jimma Fellowship Leader')}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'የሕብረቱ መግቢያ ሚስጢር ቁጥር', 'Fellowship Access PIN')}
                      </label>
                      <input
                        type="password"
                        required
                        value={codePin}
                        onChange={(e) => setCodePin(e.target.value)}
                        placeholder={t(lang, 'ቢያንስ 4 ቁምፊ', 'Min 4 characters')}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs font-num"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {codeMode === 'zone'
                            ? t(lang, 'የቀጠና ተጠቃሚ ስም', 'Zone User Name')
                            : t(lang, 'የዋና አድሚን ስም', 'Super Admin Name')}
                        </label>
                        <input
                          type="text"
                          required
                          value={codeLabel}
                          onChange={(e) => setCodeLabel(e.target.value)}
                          placeholder={
                            codeMode === 'zone'
                              ? t(lang, 'ለምሳሌ፡ የቀጠና ጸሐፊ', 'e.g. Zone Secretary')
                              : t(lang, 'ለምሳሌ፡ ምክትል አድሚን', 'e.g. Deputy Admin')
                          }
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs"
                        />
                      </div>
                      {codeMode === 'zone' ? (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {t(lang, 'ሚና (ደቡብ ምዕራብ ቀጠና)', 'Role (Southwest Zone)')}
                          </label>
                          <select
                            value={codeRole === 'super_admin' ? 'coordinator' : codeRole}
                            onChange={(e) => setCodeRole(e.target.value as UserRole)}
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
                          >
                            <option value="coordinator">
                              {t(lang, 'የቀጠና አስተባባሪ', 'Zone Coordinator')}
                            </option>
                            <option value="reporter">
                              {t(lang, 'የቀጠና ሪፖርት አስገቢ', 'Zone Report Entry')}
                            </option>
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {t(lang, 'የመግቢያ ደረጃ', 'Access Level')}
                          </label>
                          <div className="min-h-[42px] rounded-lg border border-slate-200 bg-slate-50 px-3 flex items-center text-xs font-semibold text-slate-800">
                            {ROLE_LABELS.super_admin}
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {t(lang, 'ሚስጢር ቁጥር', 'Secret PIN')}
                        </label>
                        <input
                          type="password"
                          required
                          value={codePin}
                          onChange={(e) => setCodePin(e.target.value)}
                          placeholder={t(lang, 'ቢያንስ 4 ቁምፊ', 'Min 4 characters')}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-xs font-num"
                        />
                      </div>
                    </div>
                    {codeMode === 'zone' && (
                      <div className="flex flex-wrap gap-2">
                        {SELECTABLE_SECTIONS.map((sec) => {
                          const checked = codeSections.includes(sec);
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() =>
                                setCodeSections((prev) =>
                                  prev.includes(sec)
                                    ? prev.filter((s) => s !== sec)
                                    : [...prev, sec]
                                )
                              }
                              className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${
                                checked
                                  ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-semibold'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {SECTION_LABELS[sec]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                <button
                  type="submit"
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-5 py-2 text-xs font-semibold text-white hover:bg-[#163b31]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'ሚስጢር ቁጥር ፍጠር', 'Create PIN')}</span>
                </button>
              </form>

              {/* Access Codes List */}
              <div className="pt-3 border-t border-slate-200">
                <h3 className="text-xs font-bold text-slate-700 mb-2">
                  {t(
                    lang,
                    `የተፈጠሩ የ3ቱ መግቢያዎች ሚስጢር ቁጥሮች (${accessCodes.length})`,
                    `Configured Portal Access PINs (${accessCodes.length})`
                  )}
                </h3>
                {loading ? (
                  <p className="text-xs text-slate-500">{t(lang, 'በመጫን ላይ...', 'Loading...')}</p>
                ) : accessCodes.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {t(
                      lang,
                      'እስካሁን ለደቡብ ምዕራብ ቀጠና ወይም ለሕብረቶች ተጨማሪ ሚስጢር ቁጥር አልተፈጠረም።',
                      'No additional portal access PINs configured yet.'
                    )}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {accessCodes.map((c) => {
                      const felName = c.fellowshipId
                        ? data.fellowships.find((f) => f.id === c.fellowshipId)?.name
                        : undefined;
                      const portalLabel =
                        c.portalType === 'fellowship' || c.fellowshipId
                          ? `${t(lang, 'ሕብረቶች', 'Fellowships')} (${txData(felName, lang) || c.fellowshipId})`
                          : c.portalType === 'super_admin' || c.role === 'super_admin'
                            ? t(lang, 'የዋና አድሚን', 'Super Admin')
                            : t(lang, 'ደቡብ ምዕራብ ቀጠና', 'Southwest Zone');
                      return (
                        <div
                          key={c.id}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {txData(c.label, lang)}{' '}
                              <span className="text-emerald-800 font-medium">
                                · {portalLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {t(lang, 'የተፈቀዱ ገጾች:', 'Allowed pages:')}{' '}
                              {c.allowedSections.map((s) => SECTION_LABELS[s]).join(', ')}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCode(c)}
                              className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                            >
                              {t(lang, 'ሚስጢር ቁጥር ቀይር', 'Change PIN')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleCodeActive(c)}
                              className={`min-h-[32px] px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${
                                c.active
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {c.active
                                ? t(lang, 'ንቁ (አግድ)', 'Active (Disable)')
                                : t(lang, 'ታግዷል (አንቃ)', 'Disabled (Enable)')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCode(c)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                              aria-label={t(lang, 'ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* All Fellowships Dedicated PIN Coverage Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t(
                    lang,
                    `የሕብረቶች የየራሳቸው መግቢያ ሚስጢር ቁጥር ሁኔታ (${data.fellowships.length} ሕብረቶች)`,
                    `Fellowship Dedicated PIN Status (${data.fellowships.length} Fellowships)`
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    lang,
                    'ሁሉም ሕብረቶች በራሳቸው የሚስጢር ቁጥር ብቻ እንዲገቡ ለእያንዳንዱ ሕብረት የተለየ ሚስጢር ቁጥር ይስጡ ወይም ይቀይሩ።',
                    'Assign or update each fellowship dedicated login PIN so each fellowship logs in with its own code.'
                  )}
                </p>
              </div>
              <div className="text-xs font-semibold text-emerald-800 font-num">
                {
                  data.fellowships.filter((f) =>
                    accessCodes.some((c) => c.active && c.fellowshipId === f.id)
                  ).length
                }{' '}
                / {data.fellowships.length}{' '}
                {t(lang, 'ንቁ ሚስጢር ቁጥር አላቸው', 'have active PINs')}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {data.fellowships.map((f, idx) => {
                const existingCode = accessCodes.find((c) => c.fellowshipId === f.id);
                const hasActive = Boolean(existingCode?.active);
                return (
                  <div
                    key={f.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                      hasActive
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {idx + 1}. {txData(f.name, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {existingCode
                          ? existingCode.active
                            ? t(lang, 'ሚስጢር ቁጥር ተዘጋጅቷል', 'PIN Configured')
                            : t(lang, 'ሚስጢር ቁጥሩ ታግዷል', 'PIN Disabled')
                          : t(lang, 'ሚስጢር ቁጥር ገና አልተሰጠም', 'PIN Not Set Yet')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (existingCode) {
                          handleOpenEditCode(existingCode);
                        } else {
                          setCodeMode('fellowship');
                          setSelectedFellowshipForPin(f.id);
                          setCodeLabel(
                            t(lang, `${f.name} መግቢያ`, `${txData(f.name, 'en')} Login`)
                          );
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className={`w-full min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        existingCode
                          ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                          : 'border-emerald-700 bg-[#0f2922] text-white hover:bg-[#163b31]'
                      }`}
                    >
                      {existingCode
                        ? t(lang, 'ሚስጢር ቁጥር ቀይር', 'Change PIN')
                        : t(lang, 'ሚስጢር ቁጥር ስጥ', 'Assign PIN')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Audit Log + Backup/Reset */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">
                {t(lang, 'የስርዓት እንቅስቃሴ መዝገብ (Audit Log)', 'System Activity Audit Log')}
              </h2>
              <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
                {auditLogs.slice(0, 25).map((log) => (
                  <div key={log.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          log.status === 'warning'
                            ? 'text-amber-800'
                            : log.status === 'success'
                              ? 'text-emerald-800'
                              : 'text-slate-900'
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="text-[11px] font-num text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {txData(log.actor, lang)} · {log.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                {t(lang, 'የዳታቤዝ መጠባበቂያ እና የስርዓት ቁጥጥር', 'Database Backup & System Control')}
              </h2>
              <p className="text-xs text-slate-500">
                {formatNumber(data.fellowships.length)} {t(lang, 'ሕብረቶች', 'Fellowships')} ·{' '}
                {formatNumber(data.missionaries.length)} {t(lang, 'ሚሽነሪዎች', 'Missionaries')} ·{' '}
                {formatNumber(data.reports.length)} {t(lang, 'ሪፖርቶች', 'Reports')}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadJsonBackup}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="w-4 h-4 text-emerald-800" />
                  <span>{t(lang, 'JSON መጠባበቂያ', 'JSON Backup')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      type: 'reset',
                      id: 'reset',
                      label: t(lang, 'ሙሉ ዳታቤዝ ወደ መነሻ መልስ', 'Restore Full Database to Defaults'),
                    })
                  }
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t(lang, 'ወደ መነሻ መልስ', 'Reset Defaults')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FULL CONTROL OVER FELLOWSHIPS & LOCAL CHURCHES */}
      {activeTab === 'fellowships' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'የሁሉም ሕብረቶች እና አጥቢያዎች ስም ዝርዝር ቁጥጥር (አርም / አጥፋ)',
                  'Full Control of Fellowships & Local Churches (Edit / Delete)'
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  lang,
                  'ማንኛውንም ሕብረት እና በውስጡ ያሉትን አጥቢያዎች ስም ዝርዝር ማረም ወይም መሰረዝ ይችላሉ።',
                  'Edit or delete any fellowship and its local churches directory.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fellowships')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              {t(lang, 'ወደ ሕብረቶች ገጽ →', 'Go to Fellowships →')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ሕብረት', 'Fellowship')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ዞን / አስተባባሪ', 'Area / Coordinator')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'የአጥቢያዎች ስም ዝርዝር', 'Local Churches')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'አባላት', 'Members')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ (አርም / አጥፋ)', 'Action (Edit / Delete)')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.fellowships.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {txData(f.name, lang)}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {txData(f.zoneArea, lang)} · {txData(f.coordinatorName, lang)}
                    </td>
                    <td className="px-3 py-3 text-slate-700 max-w-md">
                      {f.localChurches.map((ch) => txData(ch, lang)).join(' · ')}
                    </td>
                    <td className="px-3 py-3 text-right font-num font-semibold text-slate-900">
                      {formatNumber(sumGender(f.totalMembers))}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFellowship(f);
                          setEditFelName(f.name);
                          setEditFelZone(f.zoneArea);
                          setEditFelCoord(f.coordinatorName);
                          setEditFelChurches(f.localChurches.join('\n'));
                        }}
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> {t(lang, 'አርም', 'Edit')}
                      </button>
                      {data.fellowships.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'fellowship',
                              id: f.id,
                              label: txData(f.name, lang),
                            })
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t(lang, 'አጥፋ', 'Delete')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FULL CONTROL OVER MISSIONARIES */}
      {activeTab === 'missionaries' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(lang, 'የሁሉም ሚሽነሪዎች ቁጥጥር (አርም / አጥፋ)', 'Full Control of Missionaries (Edit / Delete)')}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  lang,
                  'ማንኛውንም ሚሽነሪ፣ ላኪ ሕብረቱን፣ ላኪ አጥቢያውን እና ደመወዙን ማረም ወይም መሰረዝ ይችላሉ።',
                  'Edit or delete any missionary, sending fellowship, sending church, and salary details.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('missionaries')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              {t(lang, 'ወደ ፕሮፋይል ገጽ →', 'Go to Profiles →')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ሚሽነሪ', 'Missionary')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ምድብ', 'Category')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ላኪ ሕብረት / አጥቢያ', 'Sending Fellowship / Church')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ደመወዝ / የሚያስፈልግ', 'Paid / Required')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.missionaries.map((m) => {
                  const fel =
                    data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
                  const sal = evaluateSalaryStatus(m);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{txData(m.fullName, lang)}</div>
                        <div className="text-[11px] text-slate-500">
                          {txData(m.fieldLocation, lang)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {getCategoryLabel(m.category, lang)}
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        <div>{txData(fel, lang)}</div>
                        <div className="text-[11px] text-emerald-800">
                          {txData(m.sendingChurchName, lang)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-num">
                        <div className={sal.isAdequate ? 'text-emerald-800' : 'text-red-700 font-bold'}>
                          {formatBirr(m.actualMonthlySalary, lang)} /{' '}
                          {formatBirr(m.requiredMonthlySalary, lang)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMissionary(m);
                            setEditMisForm({ ...m });
                          }}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t(lang, 'አርም', 'Edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'missionary',
                              id: m.id,
                              label: txData(m.fullName, lang),
                            })
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t(lang, 'አጥፋ', 'Delete')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: FULL CONTROL OVER REPORTS */}
      {activeTab === 'reports' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t(lang, 'የሁሉም ዓመታት ሪፖርቶች ቁጥጥር (አርም / አጥፋ)', 'Full Control of All Reports (Edit / Delete)')}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  lang,
                  'የተመዘገቡትን የሚሽነሪ ሪፖርቶች በቀጥታ ማረም ወይም መሰረዝ ይችላሉ።',
                  'Directly edit or delete recorded missionary quarterly reports.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenReportModal()}
              className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#0f2922] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" /> {t(lang, 'አዲስ ሪፖርት', 'New Report')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">{t(lang, 'ዓመት', 'Year')}</th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ሚሽነሪ', 'Missionary')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'የተመሰከረላቸው', 'Witnessed')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'የዳኑ', 'Saved')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'የተጠመቁ', 'Baptized')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'ደቀመዝሙርነት', 'Discipleship')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.reports.map((rep) => {
                  const mis = data.missionaries.find((m) => m.id === rep.missionaryId);
                  const annual = getAnnualMetrics(rep);
                  return (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {txData(rep.year, lang)}
                      </td>
                      <td className="px-3 py-3 text-slate-800">
                        {txData(mis?.fullName, lang) || rep.missionaryId}
                      </td>
                      <td className="px-3 py-3 text-right font-num">
                        {formatNumber(sumGender(annual.witnessed))}
                      </td>
                      <td className="px-3 py-3 text-right font-num font-bold text-emerald-800">
                        {formatNumber(sumGender(annual.saved))}
                      </td>
                      <td className="px-3 py-3 text-right font-num">
                        {formatNumber(sumGender(annual.baptized))}
                      </td>
                      <td className="px-3 py-3 text-right font-num">
                        {formatNumber(sumGender(annual.discipleship))}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReportModal(rep.missionaryId, 'Q1')}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t(lang, 'አርም', 'Edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'report',
                              id: rep.id,
                              label: `${txData(mis?.fullName, lang) || ''} (${txData(rep.year, lang)})`,
                            })
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t(lang, 'አጥፋ', 'Delete')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: FULL CONTROL OVER PLANTING STATIONS */}
      {activeTab === 'stations' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                'የተከላ ጣቢያዎችና አጥቢያዎች ቁጥጥር (አርም / አጥፋ)',
                'Full Control of Planting Stations (Edit / Delete)'
              )}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'ጣቢያ / አጥቢያ', 'Station / Church')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ቦታ', 'Location')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ሕብረት', 'Fellowship')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3">
                    {t(lang, 'አማኞች', 'Believers')}
                  </th>
                  <th className="text-left font-semibold px-3 py-3">
                    {t(lang, 'ደረጃ', 'Stage')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Action')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.plantingStations.map((st) => {
                  const fel =
                    data.fellowships.find((f) => f.id === st.fellowshipId)?.name ?? '';
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {txData(st.name, lang)}
                      </td>
                      <td className="px-3 py-3 text-slate-600">{txData(st.location, lang)}</td>
                      <td className="px-3 py-3 text-slate-600">{txData(fel, lang)}</td>
                      <td className="px-3 py-3 text-right font-num font-bold">
                        {formatNumber(st.believersCount)}
                      </td>
                      <td className="px-3 py-3">
                        {st.status === 'church' ? (
                          <span className="text-emerald-800 font-semibold">
                            {t(lang, 'አጥቢያ ሆኗል', 'Matured Church')} (
                            {txData(st.becameChurchYear, lang)})
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            {t(lang, 'የተከላ ጣቢያ', 'Planting Station')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStation(st);
                            setEditStForm({ ...st });
                          }}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t(lang, 'አርም', 'Edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'station',
                              id: st.id,
                              label: txData(st.name, lang),
                            })
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t(lang, 'አጥፋ', 'Delete')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Edit Access Code / Change PIN */}
      {editingCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {t(lang, 'የመግቢያ ሚስጢር ቁጥር አርም / ቀይር', 'Edit / Change Access PIN')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCode(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditCode} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'የተጠቃሚ / ሕብረት ስም', 'User / Fellowship Label')}
                </label>
                <input
                  type="text"
                  required
                  value={editCodeLabel}
                  onChange={(e) => setEditCodeLabel(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'አዲስ ሚስጢር ቁጥር (ለመቀየር ብቻ ይሙሉ፣ ካልሆነ ባዶ ይተዉ)',
                    'New PIN (leave blank to keep existing PIN)'
                  )}
                </label>
                <input
                  type="password"
                  value={editCodeNewPin}
                  onChange={(e) => setEditCodeNewPin(e.target.value)}
                  placeholder={t(lang, 'ቢያንስ 4 ቁምፊ...', 'Min 4 characters...')}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                />
              </div>
              {!editingCode.fellowshipId && editingCode.role !== 'super_admin' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'የተፈቀዱ ገጾች', 'Allowed Pages')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SELECTABLE_SECTIONS.map((sec) => {
                      const active = editCodeSections.includes(sec);
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            setEditCodeSections((prev) =>
                              prev.includes(sec)
                                ? prev.filter((s) => s !== sec)
                                : [...prev, sec]
                            )
                          }
                          className={`px-2.5 py-1 rounded border text-xs ${
                            active
                              ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-semibold'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {SECTION_LABELS[sec]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCode(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Fellowship & Local Churches */}
      {editingFellowship && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {txData(editingFellowship.name, lang)} — {t(lang, 'አርም', 'Edit')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFellowship(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveFellowshipEdit} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'የሕብረት ስም', 'Fellowship Name')}
                </label>
                <input
                  type="text"
                  required
                  value={editFelName}
                  onChange={(e) => setEditFelName(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ዞን', 'Zone / Area')}
                  </label>
                  <input
                    type="text"
                    value={editFelZone}
                    onChange={(e) => setEditFelZone(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አስተባባሪ', 'Coordinator')}
                  </label>
                  <input
                    type="text"
                    value={editFelCoord}
                    onChange={(e) => setEditFelCoord(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(
                    lang,
                    'የአጥቢያዎች ስም ዝርዝር (በአዲስ መስመር ወይም በኮማ ,)',
                    'Local Churches List (new line or comma separated)'
                  )}
                </label>
                <textarea
                  rows={4}
                  value={editFelChurches}
                  onChange={(e) => setEditFelChurches(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-3 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFellowship(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Missionary */}
      {editingMissionary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {txData(editingMissionary.fullName, lang)} — {t(lang, 'አርም', 'Edit')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMissionary(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMissionaryEdit} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'ሙሉ ስም', 'Full Name')}
                </label>
                <input
                  type="text"
                  required
                  value={editMisForm.fullName || ''}
                  onChange={(e) => setEditMisForm({ ...editMisForm, fullName: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ምድብ', 'Category')}
                  </label>
                  <select
                    value={editMisForm.category || 'local'}
                    onChange={(e) =>
                      setEditMisForm({
                        ...editMisForm,
                        category: e.target.value as MissionaryCategory,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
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
                    value={editMisForm.fieldLocation || ''}
                    onChange={(e) =>
                      setEditMisForm({ ...editMisForm, fieldLocation: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ላኪ ሕብረት', 'Sending Fellowship')}
                  </label>
                  <select
                    value={editMisForm.sendingFellowshipId || ''}
                    onChange={(e) =>
                      setEditMisForm({ ...editMisForm, sendingFellowshipId: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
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
                    {t(lang, 'ላኪ አጥቢያ', 'Sending Church')}
                  </label>
                  <input
                    type="text"
                    value={editMisForm.sendingChurchName || ''}
                    onChange={(e) =>
                      setEditMisForm({ ...editMisForm, sendingChurchName: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የሚያስፈልግ ደመወዝ', 'Required Salary')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editMisForm.requiredMonthlySalary ?? 0}
                    onChange={(e) =>
                      setEditMisForm({
                        ...editMisForm,
                        requiredMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አጥቢያው የሚከፍለው', 'Church Paid')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editMisForm.actualMonthlySalary ?? 0}
                    onChange={(e) =>
                      setEditMisForm({
                        ...editMisForm,
                        actualMonthlySalary: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs font-num"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMissionary(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Planting Station */}
      {editingStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {txData(editingStation.name, lang)} — {t(lang, 'አርም', 'Edit')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStation(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStationEdit} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'ስም', 'Name')}
                </label>
                <input
                  type="text"
                  required
                  value={editStForm.name || ''}
                  onChange={(e) => setEditStForm({ ...editStForm, name: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'ቦታ', 'Location')}
                </label>
                <input
                  type="text"
                  value={editStForm.location || ''}
                  onChange={(e) => setEditStForm({ ...editStForm, location: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተጀመረበት ዓመት', 'Started Year')}
                  </label>
                  <input
                    type="text"
                    value={editStForm.startedYear || ''}
                    onChange={(e) => setEditStForm({ ...editStForm, startedYear: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'የተጀመረበት ሩብ ዓመት', 'Started Quarter')}
                  </label>
                  <select
                    value={editStForm.startedQuarter || 'Q1'}
                    onChange={(e) =>
                      setEditStForm({
                        ...editStForm,
                        startedQuarter: e.target.value as QuarterKey,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
                  >
                    <option value="Q1">Q1</option>
                    <option value="Q2">Q2</option>
                    <option value="Q3">Q3</option>
                    <option value="Q4">Q4</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'አማኞች', 'Believers')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editStForm.believersCount ?? 0}
                    onChange={(e) =>
                      setEditStForm({
                        ...editStForm,
                        believersCount: parseInt(e.target.value || '0', 10) || 0,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ደረጃ', 'Stage')}
                  </label>
                  <select
                    value={editStForm.status || 'station'}
                    onChange={(e) =>
                      setEditStForm({
                        ...editStForm,
                        status: e.target.value as 'station' | 'church',
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs bg-white"
                  >
                    <option value="station">{t(lang, 'የተከላ ጣቢያ', 'Planting Station')}</option>
                    <option value="church">{t(lang, 'አጥቢያ ሆኗል', 'Matured Church')}</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStation(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white"
                >
                  {t(lang, 'አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Reset Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(
                lang,
                `«${deleteTarget.label}» ለመሰረዝ እርግጠኛ ነዎት?`,
                `Are you sure you want to delete "${deleteTarget.label}"?`
              )}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {deleteTarget.type === 'reset'
                ? t(
                    lang,
                    'ይህ እርምጃ የተጨመሩ ለውጦችን አጥፍቶ የመጀመሪያውን መነሻ መረጃ ይመልሳል።',
                    'This action will overwrite recent changes and restore the initial baseline dataset.'
                  )
                : t(
                    lang,
                    'ይህ መረጃ ከስርዓቱ ይወገዳል።',
                    'This record will be permanently removed from the system.'
                  )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Go Back')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAction}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-red-700 text-xs font-semibold text-white hover:bg-red-800"
              >
                {t(lang, 'አዎ፣ አረጋግጥ', 'Yes, Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
