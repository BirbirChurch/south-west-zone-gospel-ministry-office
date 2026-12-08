import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLanguage } from '../i18n/LanguageContext';
import { t } from '../i18n/translations';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg border border-emerald-700/20 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>
          {compact
            ? t(lang, 'አፕ ጫን', 'Install')
            : t(lang, 'ሞባይል አፕ ጫን', 'Install Mobile App')}
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        title={t(lang, 'በሞባይል ስልክ ላይ እንደ አፕ መጫን', 'Install as a mobile app')}
      >
        <Smartphone className="w-4 h-4 shrink-0 text-emerald-800" />
        <span>
          {compact ? t(lang, 'ሞባይል', 'Mobile') : t(lang, 'በስልክ ጫን', 'Install App')}
        </span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {t(
                    lang,
                    'የሚሽን ሪፖርት ሞባይል አፕ መጫኛ መመሪያ',
                    'Mission Report Mobile App Install Guide'
                  )}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {t(
                    lang,
                    'ያለ ኢንተርኔትም በስልክዎ ላይ እንደ መደበኛ አፕሊኬሽን መጠቀም ይችላሉ።',
                    'Use on your phone like a native app even when offline.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label={t(lang, 'ዝጋ', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
              {isIOS ? (
                <ol className="list-decimal list-inside space-y-2">
                  <li>
                    {lang === 'en' ? (
                      <>
                        Tap the <strong>Share</strong> icon in Safari’s bottom bar.
                      </>
                    ) : (
                      <>
                        በ Safari ታችኛው አሞሌ ላይ ያለውን <strong>Share</strong> (ማጋሪያ) አዶ ይንኩ።
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        Scroll down and select <strong>Add to Home Screen</strong>.
                      </>
                    ) : (
                      <>
                        ወደ ታች በማንሸራተት <strong>Add to Home Screen</strong> የሚለውን ይምረጡ።
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        Tap <strong>Add</strong> at the top right corner.
                      </>
                    ) : (
                      <>
                        በቀኝ በኩል <strong>Add</strong> የሚለውን ይንኩ።
                      </>
                    )}
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-2">
                  <li>
                    {lang === 'en' ? (
                      <>
                        Open the <strong>⋮ (Menu)</strong> at the top right of Chrome or Edge.
                      </>
                    ) : (
                      <>
                        በ Chrome ወይም Edge ብራውዘር በላይኛው ቀኝ ጥግ ያለውን <strong>⋮ (ሜኑ)</strong> ይንኩ።
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        Select <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                      </>
                    ) : (
                      <>
                        <strong>Install App</strong> ወይም <strong>Add to Home screen</strong> የሚለውን ይምረጡ።
                      </>
                    )}
                  </li>
                  <li>
                    {t(
                      lang,
                      'አፑ በስልክዎ ወይም በኮምፒውተርዎ መነሻ ገጽ ላይ ይቀመጣል።',
                      'The app will be installed on your phone or desktop home screen.'
                    )}
                  </li>
                </ol>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#0f2922] py-2.5 text-sm font-semibold text-white hover:bg-[#163b31] transition-colors"
            >
              {t(lang, 'ገባኝ፣ ዝጋ', 'Got it, Close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { lang } = useLanguage();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-sm">
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
      <span>
        {t(
          lang,
          'ከመስመር ውጭ ሁኔታ — በስልክዎ የተቀመጠው መረጃ በስራ ላይ ነው',
          'Offline Mode — Working with locally cached data'
        )}
      </span>
    </div>
  );
};
