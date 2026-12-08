import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Globe,
  Landmark,
  ShieldCheck,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../i18n/LanguageContext';
import { t } from '../i18n/translations';
import { formatNumber } from '../utils/calculations';
import {
  CHARTER_MOTTO,
  DEPLOYMENT_AND_FIVE_YEAR_PLAN,
  EXPENSE_GUIDELINES,
  GLOBAL_MISSION_AFRICA,
  GLOBAL_MISSION_ASIA,
  HISTORICAL_MILESTONES,
  INCOME_GUIDELINES,
  LOCAL_COMMITTEE_STRUCTURE,
  OFFICIAL_FELLOWSHIP_DEPLOYMENTS,
  OFFICIAL_FELLOWSHIP_ORDER,
  THEOLOGICAL_FOUNDATION,
  UNITY_EXHORTATION,
  ZONE_DEPLOYMENT_TOTALS,
} from '../data/ministryCharterData';

export const IncomeExpenseAndCommitteePanel: React.FC<{ defaultExpanded?: boolean }> = ({
  defaultExpanded = false,
}) => {
  const { lang } = useLanguage();
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-emerald-800">
              {t(
                lang,
                '1ኛ ቆሮ 9፡23 · የፋይናንስ እና የአጥቢያ ኮሚቴ መመሪያ',
                '1 Cor 9:23 · Financial & Local Committee Guidelines'
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                'የወንጌል አገልግሎት ገቢ፣ ወጪ እና የ3 ፈራሚ አጥቢያ ኮሚቴ አወቃቀር',
                'Gospel Ministry Income (10% Rules), Expenses & 3-Signatory Local Committee'
              )}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>
            {expanded
              ? t(lang, 'መመሪያውን ሰብስብ', 'Collapse Guidelines')
              : t(lang, 'ዝርዝር መመሪያውን ክፈት', 'Open Full Guidelines')}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="p-5 space-y-6 bg-slate-50/40">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Income Guidelines */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-emerald-900">
                  {t(lang, 'ገቢን በሚመለከት (7 ምንጮች)', 'A. Income Mobilization Rules (7 Sources)')}
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 font-num">
                  10% · 1 Cor 9:23
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {INCOME_GUIDELINES.map((item) => (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="text-xs font-bold text-slate-900">{item.title[lang]}</div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.detail[lang]}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Expense Guidelines */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-amber-900">
                  {t(lang, 'ወጪን በሚመለከት (4 ዘርፎች)', 'B. Expense Allocation Rules (4 Areas)')}
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  {t(lang, 'ተልዕኮ ተኮር', 'Mission Priority')}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {EXPENSE_GUIDELINES.map((item) => (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="text-xs font-bold text-slate-900">{item.title[lang]}</div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.detail[lang]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Local Church Committee Structure */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0" />
                  <span>
                    {t(
                      lang,
                      'የአጥቢያ የወንጌል አገልግሎት ኮሚቴ አመሠራረት እና የ3 ፈራሚ ባንክ አካውንት መመሪያ',
                      'Local Church Gospel Ministry Committee & 3-Signatory Bank Account Rule'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    lang,
                    'ከቤ/ክያን ሽማግሌዎች 1 ተወካይ (ሰብሳቢ) + ከወንጌላውያን 1 አስተባባሪ (ጸሐፊ) + ከጉባኤ ሸክምና ጥሪ ያላቸው 3 አባላት (ገንዘብ ያዥ፣ ሒሳብ ሹም፣ ሞብላይዘር)',
                    '1 Elder Representative (Chair) + 1 Evangelists Coordinator (Secretary) + 3 Burdened Congregation Members (Treasurer, Accountant, Mobilizer)'
                  )}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-800 whitespace-nowrap shrink-0">
                {t(
                  lang,
                  'ከነዚህ ውስጥ በ3 ሰዎች ፊርማ የሚንቀሳቀስ ባንክ አካውንት',
                  'Bank Account Operated by 3 Signatories'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {LOCAL_COMMITTEE_STRUCTURE.map((member, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                >
                  <div className="text-[11px] font-bold text-emerald-800 font-num">
                    {t(lang, `አባል #${idx + 1}`, `Seat #${idx + 1}`)}
                  </div>
                  <div className="text-xs font-bold text-slate-900 leading-snug">
                    {member.role[lang]}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {member.responsibility[lang]}
                  </p>
                  {member.subItems && member.subItems.length > 0 && (
                    <ul className="pt-1 space-y-0.5 text-[11px] font-semibold text-emerald-900">
                      {member.subItems.map((sub, sIdx) => (
                        <li key={sIdx}>{sub[lang]}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export const MinistryCharterSection: React.FC = () => {
  const { lang } = useLanguage();

  const planChartData = useMemo(
    () =>
      DEPLOYMENT_AND_FIVE_YEAR_PLAN.map((row) => ({
        name: row.label[lang],
        current: row.currentZone,
        target: row.fiveYearPlan,
      })),
    [lang]
  );

  const africaTotal = GLOBAL_MISSION_AFRICA.reduce((sum, c) => sum + c.families, 0);
  const asiaTotal = GLOBAL_MISSION_ASIA.reduce((sum, c) => sum + c.families, 0);

  const maleShort = t(lang, 'ወ', 'M');
  const femaleShort = t(lang, 'ሴ', 'F');

  return (
    <div className="space-y-6">
      {/* 1. Motto, Scripture & Unity Exhortation */}
      <section className="rounded-2xl border border-slate-200 bg-[#0f2922] text-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-semibold text-amber-300">
              {t(
                lang,
                'የኢትዮጵያ ቃለ ሕይወት ቤተክርስቲያን · የደቡብ ምዕራብ ቀጠና የወንጌል አገልግሎት ታሪክና ራዕይ',
                'Ethiopian Kale Heywet Church · Southwest Zone Gospel Ministry Heritage & Vision'
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {CHARTER_MOTTO.line1[lang]} · {CHARTER_MOTTO.line2[lang]}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
              {t(
                lang,
                `${CHARTER_MOTTO.scripture.am} — ከ1920 ዓ/ም በዶ/ር ቶማስ ላንቤ ከተጀመረው የወንጌል ዘር፣ ከ1968 ዓ/ም የደቡብ ምዕራብ ቀጠና ምስረታ እስከ 100ኛ ዓመት የ5 ዓመት ስትራቴጂክ ዕቅድ ድረስ።`,
                `${CHARTER_MOTTO.scripture.en} — From Dr. Thomas Lambie's 1920 E.C. arrival and the 1968 E.C. founding of Southwest Zone to our Centennial 5-Year Strategic Plan.`
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3">
              <div className="text-[11px] text-emerald-200">
                {t(lang, 'በቀጠናው አሁን ያሉ', 'Zone Active Now')}
              </div>
              <div className="text-xl font-bold font-num text-white mt-0.5">
                {formatNumber(ZONE_DEPLOYMENT_TOTALS.currentActive)}
              </div>
            </div>
            <div className="rounded-xl border border-amber-400/30 bg-amber-400/15 px-4 py-3">
              <div className="text-[11px] text-amber-200">
                {t(lang, 'የ5 ዓመት ዕቅድ (100ኛ ዓመት)', 'Centennial 5-Yr Goal')}
              </div>
              <div className="text-xl font-bold font-num text-amber-300 mt-0.5">
                {formatNumber(ZONE_DEPLOYMENT_TOTALS.fiveYearTarget)}
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3">
              <div className="text-[11px] text-emerald-200">
                {t(lang, 'EKHC ብሔራዊ ወንጌላውያን', 'EKHC National Evang.')}
              </div>
              <div className="text-xl font-bold font-num text-white mt-0.5">
                {formatNumber(ZONE_DEPLOYMENT_TOTALS.ekhcNationalEvangelists)}+
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3">
              <div className="text-[11px] text-emerald-200">
                {t(lang, 'ዓለም አቀፍ ሚስዮናውያን', 'Global Missionaries')}
              </div>
              <div className="text-xl font-bold font-num text-white mt-0.5">
                {formatNumber(ZONE_DEPLOYMENT_TOTALS.ekhcGlobalMissionaries)}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
          <p className="text-emerald-50 leading-relaxed">{UNITY_EXHORTATION.text[lang]}</p>
          <div className="text-amber-300 font-semibold shrink-0 md:text-right">
            <div>{UNITY_EXHORTATION.verseRef[lang]}</div>
            <div className="text-[11px] text-amber-100 font-normal">
              {UNITY_EXHORTATION.verseQuote[lang]}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Centennial 5-Year Plan vs Current Active Deployment */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
              <Target className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  'የ100ኛ ዓመት የ5 ዓመት ስትራቴጂክ ዕቅድ እና ወቅታዊ ስምሪት',
                  'Centennial 5-Year Strategic Plan & Current Deployment'
                )}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                'የደቡብ ምዕራብ ቀጠና ወቅታዊ ስምሪት (175) እና የ100ኛ ዓመት የ5 ዓመት ዕቅድ (4,517)',
                'Southwest Zone Current Deployment (175) & Centennial 5-Year Plan (4,517)'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                lang,
                'በቀጠናው ውስጥ በአሁኑ ወቅት 62 አከባቢያዊ፣ 70 ክልላዊ፣ 41 ብሔራዊ እና 2 ሚስዮናውያን (ጠቅላላ 175) በማገልገል ላይ ሲሆኑ፣ በ5 ዓመት ውስጥ 4,517 ለመላክ ታቅዷል።',
                'Currently 62 Local, 70 Regional, 41 National, and 2 Missionaries (175 total) serve across the zone, targeting 4,517 in the Centennial 5-Year Plan.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">
                    {t(lang, 'የአገልጋይ ምድብ (የሐዋ 15፡22)', 'Worker Category (Acts 15:22)')}
                  </th>
                  <th className="text-right font-semibold px-3 py-3 whitespace-nowrap">
                    {t(lang, 'አሁን በቀጠናው', 'Active Now')}
                  </th>
                  <th className="text-right font-semibold px-4 py-3 whitespace-nowrap">
                    {t(lang, 'የ5 ዓመት ዕቅድ', '5-Year Plan')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DEPLOYMENT_AND_FIVE_YEAR_PLAN.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{item.label[lang]}</div>
                      <div className="text-[11px] text-slate-500">{item.scope[lang]}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-num font-bold text-emerald-800">
                      {formatNumber(item.currentZone)}
                    </td>
                    <td className="px-4 py-3 text-right font-num font-bold text-amber-700">
                      {formatNumber(item.fiveYearPlan)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0f2922] text-white font-semibold">
                  <td className="px-4 py-3">{t(lang, 'ጠቅላላ ድምር', 'Grand Total')}</td>
                  <td className="px-3 py-3 text-right font-num">
                    {formatNumber(ZONE_DEPLOYMENT_TOTALS.currentActive)}
                  </td>
                  <td className="px-4 py-3 text-right font-num text-amber-300">
                    {formatNumber(ZONE_DEPLOYMENT_TOTALS.fiveYearTarget)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="lg:col-span-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planChartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => formatNumber(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="current"
                  name={t(lang, 'አሁን በአገልግሎት ላይ (175)', 'Currently Active (175)')}
                  fill="#0f2922"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="target"
                  name={t(lang, 'የ5 ዓመት ዕቅድ (4,517)', '5-Year Centennial Plan (4,517)')}
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 3. Historical Timeline & Global Mission Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Historical Timeline */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-800 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                'የወንጌል አገልግሎት ታሪካዊ አመጣጥ (1920 ዓ/ም – ዛሬ)',
                'Historical Origin of Gospel Ministry (1920 E.C. – Present)'
              )}
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {HISTORICAL_MILESTONES.map((milestone) => (
              <div key={milestone.yearEC} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-xs font-bold font-num text-emerald-800">
                    {milestone.yearEC}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{milestone.title[lang]}</h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{milestone.summary[lang]}</p>
                {milestone.highlights.map((h, i) => (
                  <div key={i} className="text-[11px] font-medium text-slate-700 pl-3 leading-relaxed">
                    — {h[lang]}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* Global Mission Breakdown (Africa 31, Asia 6) */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-800 shrink-0" />
              <h2 className="text-base font-bold text-slate-900">
                {t(
                  lang,
                  'ዓለም አቀፍ የወንጌል ተልዕኮ ስምሪት (ከ1990 ዓ/ም)',
                  'Global Mission Deployment (Since 1990 E.C.)'
                )}
              </h2>
            </div>
            <span className="text-xs font-bold font-num text-emerald-800 whitespace-nowrap">
              {t(lang, '36 ሚስዮናውያን', '36 Missionaries')}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 pb-1.5 border-b border-slate-200">
                <span>
                  {t(lang, 'ሀ. በአፍሪካ አህጉር (11 ሀገራት)', 'A. African Continent (11 Countries)')}
                </span>
                <span className="font-num text-emerald-800">
                  {africaTotal} {t(lang, 'ቤተሰብ / አገልጋዮች', 'families / workers')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 text-xs">
                {GLOBAL_MISSION_AFRICA.map((entry) => (
                  <div
                    key={entry.rank}
                    className="flex items-center justify-between py-1 border-b border-slate-100"
                  >
                    <span className="text-slate-700">
                      <span className="font-num text-slate-400 mr-1">{entry.rank}.</span>
                      {entry.country[lang]}
                    </span>
                    <span className="font-num font-bold text-slate-900">
                      {entry.families}{' '}
                      <span className="text-[11px] font-normal text-slate-500">
                        {entry.unitLabel
                          ? entry.unitLabel[lang]
                          : t(lang, 'ቤተሰብ', 'fam')}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 pb-1.5 border-b border-slate-200 pt-2">
                <span>{t(lang, 'ለ. በእስያ አህጉር (4 ሀገራት)', 'B. Asian Continent (4 Countries)')}</span>
                <span className="font-num text-amber-700">
                  {asiaTotal} {t(lang, 'ቤተሰብ', 'families')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 text-xs">
                {GLOBAL_MISSION_ASIA.map((entry) => (
                  <div
                    key={entry.rank}
                    className="flex items-center justify-between py-1 border-b border-slate-100"
                  >
                    <span className="text-slate-700">
                      <span className="font-num text-slate-400 mr-1">{entry.rank}.</span>
                      {entry.country[lang]}
                    </span>
                    <span className="font-num font-bold text-slate-900">
                      {entry.families}{' '}
                      <span className="text-[11px] font-normal text-slate-500">
                        {t(lang, 'ቤተሰብ', 'fam')}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Theological Stance on Church Life & Ministry + Messenger Governance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Landmark className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>{THEOLOGICAL_FOUNDATION.callingTitle[lang]}</span>
            </h2>
            <p className="text-xs font-semibold text-emerald-800 mt-1">
              {THEOLOGICAL_FOUNDATION.callingDescription[lang]}
            </p>
          </div>
          <div className="text-xs font-bold text-slate-700 whitespace-nowrap shrink-0">
            {THEOLOGICAL_FOUNDATION.messengerTitle[lang]}
          </div>
        </div>

        {/* Servant Identity & Whom the Church Serves */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-emerald-900">
              {THEOLOGICAL_FOUNDATION.servantMeaningTitle[lang]}
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {THEOLOGICAL_FOUNDATION.servantMeaningPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-num font-bold text-emerald-800">{idx + 1}.</span>
                  <span>{pt[lang]}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-amber-900">
              {THEOLOGICAL_FOUNDATION.whomChurchServesTitle[lang]}
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {THEOLOGICAL_FOUNDATION.whomChurchServesPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-num font-bold text-amber-700">{idx + 1}.</span>
                  <span>{pt[lang]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 4 Structural Messenger Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DEPLOYMENT_AND_FIVE_YEAR_PLAN.map((cat, idx) => (
            <div key={cat.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-[11px] font-bold text-emerald-800 font-num">
                {t(lang, `ምድብ ${idx + 1}`, `Role ${idx + 1}`)}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1">{cat.label[lang]}</div>
              <div className="text-xs text-slate-600 mt-1">{cat.scope[lang]}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Full Financial Guidelines & Local Committee Structure (Expanded by default in Charter) */}
      <IncomeExpenseAndCommitteePanel defaultExpanded={true} />

      {/* 6. Complete Official 16-Fellowship Deployment & 2016 E.C. Report */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  'የ16ቱ ሕብረቶች ኦፊሴላዊ ስምሪት እና የ2016 ዓ/ም የተላኩ ወንጌላውያን መዝገብ',
                  'Official 16-Fellowship Registry & 2016 E.C. Sent Evangelists Report'
                )}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              {t(
                lang,
                'ከምዕራብ ዓባያ እስከ ሾጮራ ታዳጊ አጥቢያዎች ህብረት — አጠቃላይ እና የ2016 ዓ/ም ድምር',
                'From Mirab Abaya to Shochora Emerging Fellowship — Cumulative & 2016 E.C. Counts'
              )}
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500 font-num">
            {t(lang, 'ጠቅላላ የቀጠናው ድምር፦ 175', 'Official Zone Active Total: 175')}
          </span>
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
                      <div className="font-semibold text-slate-900">{off.officialName[lang]}</div>
                      {off.designation && (
                        <div className="text-[11px] font-medium text-amber-700">
                          {off.designation[lang]}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">
                      {off.local}
                      {off.genderBreakdown && (
                        <span className="block text-[10px] text-slate-400">
                          {maleShort}/{off.genderBreakdown.local.male} · {femaleShort}/
                          {off.genderBreakdown.local.female}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">
                      {off.regional}
                      {off.genderBreakdown && (
                        <span className="block text-[10px] text-slate-400">
                          {maleShort}/{off.genderBreakdown.regional.male} · {femaleShort}/
                          {off.genderBreakdown.regional.female}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">
                      {off.national}
                      {off.genderBreakdown && (
                        <span className="block text-[10px] text-slate-400">
                          {maleShort}/{off.genderBreakdown.national.male} · {femaleShort}/
                          {off.genderBreakdown.national.female}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-num text-slate-700">
                      {off.international}
                      {off.genderBreakdown && (
                        <span className="block text-[10px] text-slate-400">
                          {maleShort}/{off.genderBreakdown.international.male} · {femaleShort}/
                          {off.genderBreakdown.international.female}
                        </span>
                      )}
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
                  {t(
                    lang,
                    '(17 ሚስዮን · 1,000 ብሔራዊ · 2,000 ክልላዊ · 1,500 አከባቢያዊ)',
                    '(17 Int · 1,000 Nat · 2,000 Reg · 1,500 Loc)'
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};
