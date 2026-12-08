import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { SECTION_LABELS_BY_LANG, t, txData } from '../i18n/translations';
import type { NavSection } from '../types/mission';

export type ChatRolePreset = 'strategy' | 'finance' | 'quick';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  model?: string;
  rolePreset?: ChatRolePreset;
}

interface MissionGeminiChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  authToken: string;
  activeSection: NavSection;
  selectedYear: string;
  focusedFellowshipId?: string | null;
  focusedFellowshipName?: string | null;
  focusedMissionaryId?: string | null;
  focusedMissionaryName?: string | null;
}

export const MissionGeminiChatDrawer: React.FC<MissionGeminiChatDrawerProps> = ({
  isOpen,
  onClose,
  authToken,
  activeSection,
  selectedYear,
  focusedFellowshipId,
  focusedFellowshipName,
  focusedMissionaryId,
  focusedMissionaryName,
}) => {
  const { lang } = useLanguage();
  const [rolePreset, setRolePreset] = useState<ChatRolePreset>('strategy');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, messages.length, isSending]);

  const roleOptions: Array<{
    id: ChatRolePreset;
    label: string;
    modelHint: string;
  }> = useMemo(
    () => [
      {
        id: 'strategy',
        label: t(lang, 'ስትራቴጂ እና ወንጌል', 'Strategy & Outreach'),
        modelHint: 'gemini-4-hydrogen',
      },
      {
        id: 'finance',
        label: t(lang, 'ፋይናንስ እና ድጋፍ', 'Finance & Support'),
        modelHint: 'gemini-4-hydrogen',
      },
      {
        id: 'quick',
        label: t(lang, 'ፈጣን መረጃ ረዳት', 'Quick Lookup'),
        modelHint: 'gemini-3.1-flash-lite',
      },
    ],
    [lang]
  );

  const contextPrompts = useMemo(() => {
    const felLabel = focusedFellowshipName ? txData(focusedFellowshipName, lang) : '';
    const misLabel = focusedMissionaryName ? txData(focusedMissionaryName, lang) : '';
    const yrLabel = txData(selectedYear, lang);

    if (activeSection === 'fellowships' && felLabel) {
      return [
        t(
          lang,
          `የ${felLabel} ሕብረትን አጥቢያዎች እና የተላኩ ሚሽነሪዎች አጠቃላይ ሁኔታ አብራራልኝ።`,
          `Summarize the local churches and sent missionaries under ${felLabel}.`
        ),
        t(
          lang,
          `በ${felLabel} ሕብረት ውስጥ እየከፈሉ ያሉ አባላት መጠን እና ተጨማሪ ድጋፍ የሚያስፈልጋቸውን ሚሽነሪዎች አሳየኝ።`,
          `Show active paying member participation and any underpaid missionaries in ${felLabel}.`
        ),
        t(
          lang,
          `ለ${felLabel} ሕብረት የወንጌል ተልዕኮ መጠናከር ምን ምክር አለህ?`,
          `What strategic steps can strengthen gospel outreach in ${felLabel}?`
        ),
      ];
    }

    if (activeSection === 'admin') {
      return [
        t(
          lang,
          'ከተፈለገው በታች ደመወዝ የሚከፈላቸው ሚሽነሪዎችን እና የወርሃዊ ጉድለት ድምሩን ዘርዝርልኝ።',
          'List all underpaid missionaries and calculate the total monthly salary shortfall.'
        ),
        t(
          lang,
          'በአሁኑ ወቅት ከቀጠናው የሚጨመረው ድጋፍ በበቂ ሁኔታ ክፍተቱን ይሸፍናል?',
          'Do current zone supplements cover the salary gaps across sending churches?'
        ),
        t(
          lang,
          'የአባላት ወርሃዊ መዋጮ ተሳትፎ ዝቅተኛ የሆኑ ሕብረቶች የትኞቹ ናቸው?',
          'Which fellowships have the lowest active paying member ratio?'
        ),
      ];
    }

    if (activeSection === 'spiritual') {
      return [
        t(
          lang,
          'የተከላ ጣቢያዎች ከዓመት ወደ ዓመት እድገት እና ወደ አጥቢያነት የተሸጋገሩትን አጠቃልልኝ።',
          'Summarize church planting station growth year-over-year and matured churches.'
        ),
        t(
          lang,
          'አሁንም በተከላ ጣቢያ ደረጃ ያሉትን እና የአማኞቻቸውን ብዛት አሳየኝ።',
          'List active planting stations not yet matured into churches and their believer counts.'
        ),
        t(
          lang,
          `በ${yrLabel} የተገኘውን የወንጌል እና የደቀመዝሙርነት ውጤት ገምግም።`,
          `Evaluate evangelism and discipleship outcomes for ${yrLabel}.`
        ),
      ];
    }

    if (activeSection === 'missionaries' && misLabel) {
      return [
        t(
          lang,
          `ስለ ${misLabel} የአገልግሎት ቦታ፣ ደመወዝ እና የ${yrLabel} ውጤት አጠቃላይ መረጃ ስጠኝ።`,
          `Give me an overview of ${misLabel}'s field location, support status, and ${yrLabel} impact.`
        ),
        t(
          lang,
          `በ${misLabel} ላይ ከ4ቱ ሩብ ዓመታት ውስጥ የትኛው ሩብ ዓመት የተሻለ ውጤት ነበረው?`,
          `Which quarter had the strongest results for ${misLabel}?`
        ),
        t(
          lang,
          `ለ${misLabel} አገልግሎት የሚያስፈልጉ ድጋፎች ምን ምን ናቸው?`,
          `What support gaps or follow-up items exist for ${misLabel}?`
        ),
      ];
    }

    return [
      t(
        lang,
        `የ${yrLabel} ዓመት አጠቃላይ የወንጌል ውጤትና በየሩብ ዓመቱ የተከፈቱ ጣቢያዎችን እድገት ገምግም።`,
        `Analyze ${yrLabel} overall evangelism impact and quarterly planting station growth.`
      ),
      t(
        lang,
        'በቀጠናው ውስጥ ከተፈለገው በታች ደመወዝ የሚከፈላቸው ሚሽነሪዎች እና ላኪ አጥቢያዎች እነማን ናቸው?',
        'Which missionaries and sending churches currently have a monthly salary shortfall?'
      ),
      t(
        lang,
        'የ4ቱን የሚሽነሪ ምድቦች (ዓለም አቀፋዊ፣ አገር አቀፋዊ፣ ክልላዊ፣ አከባቢያዊ) አፈጻጸም አነጻጽር።',
        'Compare performance across International, National, Regional, and Local missionary categories.'
      ),
    ];
  }, [activeSection, focusedFellowshipName, focusedMissionaryName, selectedYear, lang]);

  const sendMessage = async (textToSend?: string) => {
    const cleanText = (textToSend ?? input).trim();
    if (!cleanText || isSending) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: cleanText,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) {
      setInput('');
    }
    setIsSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-Lang': lang,
        },
        body: JSON.stringify({
          message: cleanText,
          history: nextHistory,
          rolePreset,
          context: {
            activeSection,
            selectedYear,
            focusedFellowshipId: focusedFellowshipId || undefined,
            focusedMissionaryId: focusedMissionaryId || undefined,
            lang,
          },
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        reply?: string;
        model?: string;
        rolePreset?: ChatRolePreset;
        error?: string;
      };

      if (!res.ok || !payload.reply) {
        setErrorMsg(
          payload.error ||
            t(
              lang,
              'ከAI ረዳቱ ምላሽ ማግኘት አልተቻለም። እባክዎ እንደገና ይሞክሩ።',
              'Unable to get a response from the assistant. Please try again.'
            )
        );
        return;
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: payload.reply,
        timestamp: new Date().toISOString(),
        model: payload.model,
        rolePreset: payload.rolePreset ?? rolePreset,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch {
      setErrorMsg(
        t(
          lang,
          'የኔትወርክ ግንኙነት ችግር ተከስቷል። እባክዎ ግንኙነትዎን ያረጋግጡ።',
          'Network error while contacting the assistant. Please check your connection.'
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  if (!isOpen) return null;

  const activeSectionLabel = SECTION_LABELS_BY_LANG[lang][activeSection];
  const activeRoleMeta = roleOptions.find((r) => r.id === rolePreset) ?? roleOptions[0];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'የሚሽን AI ረዳት', 'Mission AI Assistant')}
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-[#0f2922] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                {t(lang, 'የሚሽን ክፍል AI ረዳት', 'Mission Department AI Assistant')}
              </h2>
              <div className="text-[11px] text-slate-300 truncate">
                {activeSectionLabel} · {txData(selectedYear, lang)} · {activeRoleMeta.modelHint}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setErrorMsg(null);
                }}
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap"
                title={t(lang, 'ውይይቱን አጽዳ', 'Clear conversation')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t(lang, 'አዲስ ውይይት', 'New Chat')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
              aria-label={t(lang, 'ዝጋ', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Chatbot Role Selector (System Instruction Presets) */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>{t(lang, 'የረዳቱ ሚና (System Role)', 'Assistant Role')}</span>
            <span className="font-mono text-slate-600">{activeRoleMeta.modelHint}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-200/70">
            {roleOptions.map((opt) => {
              const active = rolePreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRolePreset(opt.id)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors truncate whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-white">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {t(
                      lang,
                      'ከቀጥታ የሚሽን መረጃ ጋር የተገናኘ ረዳት',
                      'Context-Aware Live Mission Data Chat'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {t(
                    lang,
                    `በአሁኑ ጊዜ በ«${activeSectionLabel}» (${txData(selectedYear, lang)}) እይታ ላይ ነዎት። ስለ ሚሽነሪዎች ሪፖርት፣ የደመወዝ ድጋፍ ጉድለት፣ የሕብረቶች አጥቢያዎች እና የተከላ ጣቢያዎች እድገት ማንኛውንም ጥያቄ ይጠይቁ።`,
                    `Grounded in your live view (${activeSectionLabel} · ${txData(selectedYear, lang)}). Ask about evangelism results, salary shortfalls, fellowship churches, or planting station growth.`
                  )}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  {t(lang, 'ፈጣን ጥያቄዎችን ይሞክሩ፦', 'Suggested context-aware questions:')}
                </div>
                {contextPrompts.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(promptText)}
                    className="w-full text-left rounded-xl border border-slate-200 bg-white hover:border-emerald-700/40 hover:bg-emerald-50/40 px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isUser
                        ? 'bg-[#0f2922] text-white'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-[#0f2922] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                    <div
                      className={`mt-1.5 text-[10px] font-num ${
                        isUser ? 'text-slate-300 text-right' : 'text-slate-400'
                      }`}
                    >
                      {new Date(msg.timestamp).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {!isUser && msg.model ? ` · ${msg.model}` : ''}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 border border-amber-200 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-800" />
                <span>{t(lang, 'መረጃውን በመመርመር ላይ...', 'Analyzing mission data...')}</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div className="leading-relaxed">{errorMsg}</div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Message Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white shrink-0"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending}
              placeholder={t(
                lang,
                'ስለ ሚሽነሪዎች፣ አጥቢያዎች፣ ሪፖርት ወይም ድጋፍ ይጠይቁ...',
                'Ask about missionaries, churches, reports, or support...'
              )}
              className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#0f2922] px-3.5 text-xs font-semibold text-white hover:bg-[#163b31] disabled:opacity-40 transition-colors shrink-0"
              aria-label={t(lang, 'ላክ', 'Send message')}
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
          <div className="mt-1.5 text-[10px] text-slate-400 flex items-center justify-between">
            <span>
              {t(lang, 'Enter ለመላክ · Shift+Enter አዲስ መስመር', 'Enter to send · Shift+Enter for newline')}
            </span>
            <span>{txData(selectedYear, lang)}</span>
          </div>
        </form>
      </div>
    </div>
  );
};
