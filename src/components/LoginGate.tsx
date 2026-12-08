import React, { useEffect, useState } from 'react';
import {
  Building2,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import type { AuthSession, LoginPortalType } from '../types/mission';
import { LanguageSwitcher, useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface LoginGateProps {
  onAuthenticated: (token: string, session: AuthSession) => void;
}

interface PublicFellowshipOption {
  id: string;
  name: string;
  zoneArea: string;
}

export const LoginGate: React.FC<LoginGateProps> = ({ onAuthenticated }) => {
  const { lang } = useLanguage();
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [portal, setPortal] = useState<LoginPortalType>('super_admin');
  const [fellowships, setFellowships] = useState<PublicFellowshipOption[]>([]);
  const [selectedFellowshipId, setSelectedFellowshipId] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const LOGIN_PORTALS: Array<{
    id: LoginPortalType;
    title: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'super_admin',
      title: t(lang, 'የዋና አድሚን', 'Super Admin'),
      icon: Shield,
    },
    {
      id: 'zone',
      title: t(lang, 'ደቡብ ምዕራብ ቀጠና', 'Southwest Zone'),
      icon: Compass,
    },
    {
      id: 'fellowship',
      title: t(lang, 'ሕብረቶች', 'Fellowships'),
      icon: Building2,
    },
  ];

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/auth/status', { cache: 'no-store' }).then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      }),
      fetch('/api/auth/fellowships', { cache: 'no-store' })
        .then(async (r) => {
          if (!r.ok) return { fellowships: [] };
          return r.json();
        })
        .catch(() => ({ fellowships: [] })),
    ])
      .then(
        ([statusInfo, felInfo]: [
          { needsInitialSetup?: boolean },
          { fellowships?: PublicFellowshipOption[] },
        ]) => {
          if (!active) return;
          setNeedsInitialSetup(Boolean(statusInfo.needsInitialSetup));
          const list = Array.isArray(felInfo.fellowships) ? felInfo.fellowships : [];
          setFellowships(list);
          setSelectedFellowshipId((prev) => prev || (list[0]?.id ?? ''));
        }
      )
      .catch(() => {
        if (!active) return;
        setError(
          t(
            lang,
            'ከአገልጋዩ ጋር መገናኘት አልተቻለም። እባክዎ ገጹን ያድሱ።',
            'Unable to connect to the server. Please refresh the page.'
          )
        );
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePortalSwitch = (nextPortal: LoginPortalType) => {
    setPortal(nextPortal);
    setPin('');
    setError('');
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pin.trim().length < 4) {
      setError(
        t(
          lang,
          'የዋና አድሚን ሚስጢር ቁጥር ቢያንስ 4 ቁምፊ መሆን አለበት።',
          'Super Admin PIN must be at least 4 characters.'
        )
      );
      return;
    }
    if (pin.trim() !== confirmPin.trim()) {
      setError(
        t(
          lang,
          'ያስገቡት ሚስጢር ቁጥር እና ማረጋገጫው አልተመሳሰሉም።',
          'The entered PIN and confirmation do not match.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Lang': lang,
        },
        body: JSON.stringify({ pin: pin.trim(), lang }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        session?: AuthSession;
        error?: string;
      };
      if (!res.ok || !body.token || !body.session) {
        setError(
          body.error ||
            t(
              lang,
              `ማዘጋጀት አልተቻለም (HTTP ${res.status})።`,
              `Setup failed (HTTP ${res.status}).`
            )
        );
        return;
      }
      onAuthenticated(body.token, body.session);
    } catch {
      setError(t(lang, 'የአውታረ መረብ ችግር ተከስቷል።', 'A network error occurred.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (portal === 'fellowship' && !selectedFellowshipId) {
      setError(t(lang, 'እባክዎ መጀመሪያ ሕብረትዎን ይምረጡ።', 'Please select your fellowship first.'));
      return;
    }
    if (!pin.trim()) {
      setError(t(lang, 'እባክዎ መግቢያ ሚስጢር ቁጥር ያስገቡ።', 'Please enter your PIN.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Lang': lang,
        },
        body: JSON.stringify({
          portal,
          fellowshipId: portal === 'fellowship' ? selectedFellowshipId : undefined,
          pin: pin.trim(),
          lang,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        session?: AuthSession;
        error?: string;
      };
      if (!res.ok || !body.token || !body.session) {
        setError(
          body.error ||
            t(
              lang,
              `መግባት አልተቻለም (HTTP ${res.status})። እባክዎ ገጹን አድሰው ይሞክሩ።`,
              `Sign-in failed (HTTP ${res.status}). Please refresh and try again.`
            )
        );
        return;
      }
      onAuthenticated(body.token, body.session);
    } catch {
      setError(
        t(lang, 'ከአገልጋዩ ጋር መገናኘት አልተቻለም።', 'Unable to connect to the server.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Institutional Header */}
        <div className="bg-[#0f2922] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/src/assets/images/mission_emblem_mark_1795334271807.jpg"
              alt={t(lang, 'የሚሽን ክፍል አርማ', 'Mission Department Emblem')}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-300">
                {t(
                  lang,
                  'ደቡብ ምዕራብ ቀጠና ቃለ ሕይወት ቤተክርስቲያን',
                  'Southwest Zone Kale Heywet Church'
                )}
              </div>
              <h1 className="text-lg font-bold leading-snug mt-0.5">
                {t(lang, 'ሚሽን ክፍል — የሪፖርት ስርዓት', 'Mission Department — Reporting System')}
              </h1>
              <div className="text-xs text-slate-300 mt-0.5">
                {t(lang, 'አስተባባሪ፦ መጋቢ ደስታ ደኤ', "Coordinator: Pastor Desta De'e")}
              </div>
            </div>
          </div>
          <LanguageSwitcher dark compact />
        </div>

        <div className="p-5 sm:p-6">
          {checkingStatus ? (
            <div className="py-10 text-center text-sm text-slate-500">
              {t(lang, 'የደህንነት ሁኔታ በመፈተሽ ላይ...', 'Checking security status...')}
            </div>
          ) : needsInitialSetup ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div className="flex items-start gap-2.5 text-slate-800">
                <ShieldCheck className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {t(
                      lang,
                      'የመጀመሪያ ጊዜ የዋና አድሚን ሚስጢር ቁጥር ማዘጋጃ',
                      'Initial Super Admin PIN Setup'
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {t(
                      lang,
                      'ስርዓቱን ለመጠበቅ እባክዎ የመጀመሪያውን የዋና አድሚን መግቢያ ሚስጢር ቁጥር ያዘጋጁ።',
                      'To protect the system, please set your initial Super Admin access PIN.'
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'አዲስ የዋና አድሚን ሚስጢር ቁጥር', 'New Super Admin PIN')}
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder={t(lang, 'ሚስጥር ቁጥር ያስገቡ', 'Enter PIN')}
                    autoFocus
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 pr-11 text-sm font-num tracking-widest focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
                    aria-label={t(lang, 'ሚስጢር ቁጥር አሳይ/ደብቅ', 'Show/hide PIN')}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'ሚስጢር ቁጥሩን በድጋሚ ያረጋግጡ', 'Confirm PIN')}
                </label>
                <input
                  type={showPin ? 'text' : 'password'}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder={t(lang, 'በድጋሚ ያስገቡ...', 'Re-enter PIN...')}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm font-num tracking-widest focus:border-emerald-700 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-[#0f2922] text-sm font-semibold text-white hover:bg-[#163b31] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? t(lang, 'በማስቀመጥ ላይ...', 'Saving...')
                  : t(lang, 'ወደ ገጹ ግባ', 'Enter Page')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {/* 3 Login Portals */}
              <div className="grid grid-cols-3 gap-2">
                {LOGIN_PORTALS.map((item) => {
                  const Icon = item.icon;
                  const active = portal === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePortalSwitch(item.id)}
                      className={`min-h-[68px] flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors ${
                        active
                          ? 'border-[#0f2922] bg-[#0f2922] text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-amber-300' : 'text-emerald-800'
                        }`}
                      />
                      <span className="text-xs font-bold leading-tight">
                        {item.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Fellowship Selector when "ሕብረቶች" is chosen */}
              {portal === 'fellowship' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'የሚገቡበትን ሕብረት ይምረጡ', 'Select Your Fellowship')}
                  </label>
                  <select
                    value={selectedFellowshipId}
                    onChange={(e) => {
                      setError('');
                      setSelectedFellowshipId(e.target.value);
                    }}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {fellowships.length === 0 ? (
                      <option value="">{t(lang, 'ሕብረቶች አልተገኙም', 'No fellowships found')}</option>
                    ) : (
                      fellowships.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.zoneArea
                            ? `${txData(f.name, lang)} (${txData(f.zoneArea, lang)})`
                            : txData(f.name, lang)}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* PIN Input Box */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'ሚስጥር ቁጥር መጻፊያ', 'Enter Secret PIN')}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => {
                      setError('');
                      setPin(e.target.value);
                    }}
                    placeholder={t(lang, 'ሚስጥር ቁጥር ያስገቡ', 'Enter PIN')}
                    autoFocus
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 pl-10 pr-11 text-base font-num tracking-[0.2em] focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
                    aria-label={t(lang, 'ሚስጢር ቁጥር አሳይ/ደብቅ', 'Show/hide PIN')}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 leading-relaxed">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#0f2922] text-sm font-semibold text-white hover:bg-[#163b31] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? t(lang, 'በማረጋገጥ ላይ...', 'Verifying...')
                  : t(lang, 'ወደ ገጹ ግባ', 'Enter Page')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
