import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type { AuthSession, Fellowship, NavSection } from '../types/mission';
import { LanguageSwitcher, useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import { PWAInstallButton } from './PWAComponents';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  authToken: string;
  authSession: AuthSession;
  selectedYear: string;
  availableYears: string[];
  onYearChange: (year: string) => void;
  onAddYear: (yearLabel: string) => void;
  departmentName: string;
  coordinatorName: string;
  onUpdateDepartmentInfo: (patch: { departmentName?: string; coordinatorName?: string }) => void;
  scopedFellowship: Fellowship | null;
  onUpdateFellowship: (id: string, patch: Partial<Fellowship>) => void;
  onNavigate: (section: NavSection) => void;
  onExportExcel: () => void;
  onLockApp: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  authToken,
  authSession,
  selectedYear,
  availableYears,
  onYearChange,
  onAddYear,
  departmentName,
  coordinatorName,
  onUpdateDepartmentInfo,
  scopedFellowship,
  onUpdateFellowship,
  onNavigate,
  onExportExcel,
  onLockApp,
}) => {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'profile'>('general');

  // Add Year
  const [newYearInput, setNewYearInput] = useState('');

  // Change My PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  // Department or Fellowship Profile state
  const [deptNameInput, setDeptNameInput] = useState(departmentName);
  const [coordNameInput, setCoordNameInput] = useState(coordinatorName);
  const [felCoordInput, setFelCoordInput] = useState(scopedFellowship?.coordinatorName || '');
  const [felChurchesInput, setFelChurchesInput] = useState(
    scopedFellowship?.localChurches.join(', ') || ''
  );

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDeptNameInput(departmentName);
    setCoordNameInput(coordinatorName);
    setFelCoordInput(scopedFellowship?.coordinatorName || '');
    setFelChurchesInput(scopedFellowship?.localChurches.join(', ') || '');
    setNotice(null);
  }, [isOpen, departmentName, coordinatorName, scopedFellowship]);

  if (!isOpen) return null;

  const isSuperAdmin = authSession.role === 'super_admin';
  const isZoneManager =
    isSuperAdmin || (authSession.portalType === 'zone' && authSession.role !== 'reporter');
  const isFellowshipPortal =
    authSession.portalType === 'fellowship' || Boolean(authSession.fellowshipId);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  };

  const handleAddYearSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newYearInput.trim();
    if (!val) return;
    onAddYear(val);
    setNewYearInput('');
    showNotice(
      'ok',
      t(lang, `አዲስ የሥራ ዓመት «${val}» ተጨምሯል።`, `Fiscal year "${val}" added and selected.`)
    );
  };

  const handleChangeMyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      showNotice(
        'err',
        t(lang, 'አዲሱ ሚስጢር ቁጥር ቢያንስ 4 ቁምፊ መሆን አለበት።', 'New PIN must be at least 4 characters.')
      );
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      showNotice(
        'err',
        t(lang, 'አዲሱ ሚስጢር ቁጥር እና ማረጋገጫው አልተመሳሰሉም።', 'New PIN and confirmation do not match.')
      );
      return;
    }

    setPinBusy(true);
    try {
      const res = await fetch('/api/auth/change-my-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-Lang': lang,
        },
        body: JSON.stringify({
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
          lang,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        showNotice(
          'err',
          body.error || t(lang, 'ሚስጢር ቁጥር መቀየር አልተቻለም።', 'Unable to update PIN.')
        );
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      showNotice(
        'ok',
        t(lang, 'የመግቢያ ሚስጢር ቁጥርዎ በተሳካ ሁኔታ ተቀይሯል።', 'Your login PIN has been updated.')
      );
    } catch {
      showNotice(
        'err',
        t(lang, 'ከአገልጋዩ ጋር መገናኘት አልተቻለም።', 'Network error while updating PIN.')
      );
    } finally {
      setPinBusy(false);
    }
  };

  const handleSaveProfileSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFellowshipPortal && scopedFellowship) {
      const churches = felChurchesInput
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      onUpdateFellowship(scopedFellowship.id, {
        coordinatorName: felCoordInput.trim() || scopedFellowship.coordinatorName,
        localChurches: churches.length > 0 ? churches : scopedFellowship.localChurches,
      });
      showNotice(
        'ok',
        t(lang, 'የሕብረቱ መረጃ ቅንብር ተቀምጧል።', 'Fellowship profile settings saved.')
      );
      return;
    }

    if (isZoneManager) {
      onUpdateDepartmentInfo({
        departmentName: deptNameInput,
        coordinatorName: coordNameInput,
      });
      showNotice(
        'ok',
        t(lang, 'የሚሽን ክፍሉ መረጃ ቅንብር ተቀምጧል።', 'Department profile settings saved.')
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0f2922] text-amber-300 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {t(lang, 'የስርዓት ቅንብሮች (Settings)', 'System Settings')}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {txData(authSession.label, lang)} ·{' '}
                {isFellowshipPortal
                  ? t(lang, 'የሕብረት መግቢያ', 'Fellowship Portal')
                  : isSuperAdmin
                    ? t(lang, 'ዋና አድሚን', 'Super Admin')
                    : t(lang, 'የቀጠና አስተባባሪ', 'Zone Coordinator')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label={t(lang, 'ዝጋ', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap gap-1.5 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'general'
                ? 'border-[#0f2922] text-[#0f2922] bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t(lang, 'ቋንቋ እና ዓመት', 'Language & Year')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'security'
                ? 'border-[#0f2922] text-[#0f2922] bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{t(lang, 'ሚስጢር ቁጥር (PIN)', 'Access PIN')}</span>
          </button>
          {(isZoneManager || isFellowshipPortal) && (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl text-xs font-semibold border-b-2 transition-colors ${
                activeTab === 'profile'
                  ? 'border-[#0f2922] text-[#0f2922] bg-slate-50'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>
                {isFellowshipPortal
                  ? t(lang, 'የሕብረት ቅንብር', 'Fellowship Info')
                  : t(lang, 'የቀጠና ቅንብር', 'Department Info')}
              </span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {notice && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                notice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {notice.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{notice.text}</span>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="space-y-4">
              {/* Language Setting */}
              <div className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {t(lang, 'የሲስተም ቋንቋ (Language)', 'Interface Language')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {t(
                      lang,
                      'በአማርኛ እና በእንግሊዝኛ መካከል በቀጥታ ይቀያይሩ።',
                      'Switch the entire application between Amharic and English.'
                    )}
                  </div>
                </div>
                <LanguageSwitcher />
              </div>

              {/* Active Fiscal Year */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-emerald-800 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {t(lang, 'ንቁ የአገልግሎት ዓመት', 'Active Fiscal Year')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {t(
                          lang,
                          'ለዕቅድ፣ ለክንውን እና ለሪፖርቶች የሚታየውን ዓመት ይምረጡ።',
                          'Select the fiscal year shown across plans, execution, and reports.'
                        )}
                      </div>
                    </div>
                  </div>
                  <select
                    value={selectedYear}
                    onChange={(e) => onYearChange(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {txData(y, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                {isZoneManager && (
                  <form onSubmit={handleAddYearSubmit} className="pt-2 border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={newYearInput}
                      onChange={(e) => setNewYearInput(e.target.value)}
                      placeholder={t(lang, 'አዲስ ዓመት ጨምር (ለምሳሌ 2020)', 'Add new year (e.g. 2020)')}
                      className="flex-1 min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#0f2922] px-3.5 text-xs font-semibold text-white hover:bg-[#163b31]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t(lang, 'ዓመት ጨምር', 'Add Year')}</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Quick Tools */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  {t(lang, 'ፈጣን መሣሪያዎች እና መተግበሪያ', 'Quick Actions & App')}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onExportExcel();
                      onClose();
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="w-4 h-4 text-emerald-800" />
                    <span>{t(lang, 'ወደ Excel አውርድ (.xlsx)', 'Export Excel (.xlsx)')}</span>
                  </button>
                  <PWAInstallButton />
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('superadmin');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
                    >
                      <Shield className="w-4 h-4" />
                      <span>{t(lang, 'የዋና አድሚን መቆጣጠሪያ ገጽ', 'Open Super Admin Center')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {t(lang, 'የራሴን የመግቢያ ሚስጢር ቁጥር ቀይር', 'Change My Login PIN')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(
                      lang,
                      'ለአሁኑ መግቢያዎ የሚጠቀሙበትን ሚስጢር ቁጥር በደህንነት ያድሱ።',
                      'Securely update the access PIN for your currently signed-in account.'
                    )}
                  </p>
                </div>

                <form onSubmit={handleChangeMyPin} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'የአሁኑ ሚስጢር ቁጥር', 'Current PIN')}
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'አዲስ ሚስጢር ቁጥር (ቢያንስ 4 ቁምፊ)', 'New PIN (min 4 chars)')}
                      </label>
                      <input
                        type="password"
                        required
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'አዲሱን ሚስጢር ቁጥር ያረጋግጡ', 'Confirm New PIN')}
                      </label>
                      <input
                        type="password"
                        required
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm font-num"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={pinBusy}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 text-xs font-semibold text-white hover:bg-[#163b31] disabled:opacity-50"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {pinBusy
                        ? t(lang, 'በማስቀመጥ ላይ...', 'Updating...')
                        : t(lang, 'ሚስጢር ቁጥር ቀይር', 'Update My PIN')}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfileSettings} className="rounded-xl border border-slate-200 p-4 space-y-3">
              {isFellowshipPortal && scopedFellowship ? (
                <>
                  <div className="text-xs font-bold text-slate-900">
                    {txData(scopedFellowship.name, lang)} —{' '}
                    {t(lang, 'የሕብረት መገለጫ ቅንብር', 'Fellowship Profile')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'የሕብረት አስተባባሪ ስም', 'Fellowship Coordinator Name')}
                    </label>
                    <input
                      type="text"
                      value={felCoordInput}
                      onChange={(e) => setFelCoordInput(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'በሕብረቱ ያሉ አጥቢያዎች (በኮማ ይለዩ)', 'Local Churches (comma separated)')}
                    </label>
                    <textarea
                      rows={3}
                      value={felChurchesInput}
                      onChange={(e) => setFelChurchesInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 p-3 text-xs"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-bold text-slate-900">
                    {t(lang, 'የቀጠና ሚሽን ክፍል መረጃ', 'Southwest Zone Department Info')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'የሚሽን ክፍል ስም', 'Department Name')}
                    </label>
                    <input
                      type="text"
                      value={deptNameInput}
                      onChange={(e) => setDeptNameInput(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t(lang, 'የቀጠና አስተባባሪ ስም', 'Zone Coordinator Name')}
                    </label>
                    <input
                      type="text"
                      value={coordNameInput}
                      onChange={(e) => setCoordNameInput(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </div>
                </>
              )}
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-[#0f2922] px-4 text-xs font-semibold text-white hover:bg-[#163b31]"
              >
                {t(lang, 'ቅንብር አስቀምጥ', 'Save Settings')}
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLockApp();
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t(lang, 'ስርዓቱን ቆልፍ (ውጣ)', 'Lock System (Sign Out)')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {t(lang, 'ዝጋ', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
