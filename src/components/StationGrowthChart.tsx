import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus, TrendingUp } from 'lucide-react';
import { useLanguage, type AppLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';
import type { PlantingStation } from '../types/mission';
import {
  buildStationGrowthAnalysis,
  formatGrowthTag,
  type StationAnnualPoint,
  type StationQuarterPoint,
} from '../utils/stationGrowth';

interface StationGrowthChartProps {
  stations: PlantingStation[];
  availableYears: string[];
  selectedYear: string;
  onOpenSpiritualSector: () => void;
}

type ChartViewMode = 'continuous' | 'yearly';

interface CustomTooltipPayloadItem {
  payload?: StationQuarterPoint | StationAnnualPoint;
}

const QuarterlyTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: AppLanguage;
}> = ({ active, payload, lang }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as StationQuarterPoint | undefined;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs max-w-[260px]">
      <div className="font-bold text-slate-900">{point.fullLabel}</div>
      <div className="mt-2 space-y-1 font-num">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {t(lang, 'በዚህ ሩብ ዓመት የተጨመሩ:', 'Added this quarter:')}
          </span>
          <span className="font-bold text-emerald-800">+{point.newStations}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {t(lang, 'ቀጣይነት ያለው ጠቅላላ:', 'Cumulative total:')}
          </span>
          <span className="font-bold text-amber-700">{point.cumulativeStations}</span>
        </div>
      </div>
      {point.stationNames.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
          {point.stationNames.map((name, i) => (
            <div key={`${point.key}-${i}`} className="truncate">
              · {name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AnnualTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: AppLanguage;
}> = ({ active, payload, lang }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as StationAnnualPoint | undefined;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs min-w-[220px]">
      <div className="font-bold text-slate-900">{point.yearLabel}</div>
      <div className="mt-2 space-y-1 font-num">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {t(lang, 'በዓመቱ የተጨመሩ አዲስ ጣቢያዎች:', 'New stations in year:')}
          </span>
          <span className="font-bold text-emerald-800">+{point.newStations}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {t(lang, 'ጠቅላላ የተከላ ጣቢያዎች:', 'Cumulative total:')}
          </span>
          <span className="font-bold text-amber-700">{point.cumulativeStations}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">
            {t(lang, 'ከዓመት ወደ ዓመት እድገት:', 'YoY Growth:')}
          </span>
          <span className="font-semibold text-slate-900">
            {formatGrowthTag(point.yoyGrowthPct, lang)}
          </span>
        </div>
      </div>
      <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-4 gap-1.5 text-[11px] font-num text-slate-600">
        <div>Q1: {point.q1}</div>
        <div>Q2: {point.q2}</div>
        <div>Q3: {point.q3}</div>
        <div>Q4: {point.q4}</div>
      </div>
    </div>
  );
};

export const StationGrowthChart: React.FC<StationGrowthChartProps> = ({
  stations,
  availableYears,
  selectedYear,
  onOpenSpiritualSector,
}) => {
  const { lang } = useLanguage();
  const [viewMode, setViewMode] = useState<ChartViewMode>('continuous');

  const analysis = useMemo(
    () => buildStationGrowthAnalysis(stations, availableYears, selectedYear, lang),
    [stations, availableYears, selectedYear, lang]
  );

  const axisStroke = '#cbd5e1';
  const tickStyle = { fontSize: 11, fill: '#475569' };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Section Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-800 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {t(
                lang,
                'በየሩብ ዓመቱ የተጨመሩ አዲስ የሚሽነሪ ጣቢያዎች እና ከዓመት ወደ ዓመት እድገት',
                'Quarterly New Missionary Stations & Year-over-Year Growth'
              )}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              lang,
              `በየሩብ ዓመቱ (Q1–Q4) የተከፈቱ አዲስ የተከላ ጣቢያዎች ብዛት እና ቀጣይነት ያለው ከዓመት ወደ ዓመት ጠቅላላ እድገት · ${txData(selectedYear, lang)}`,
              `New planting stations added each quarter (Q1–Q4) alongside continuous year-over-year cumulative growth · ${txData(selectedYear, lang)}`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label={t(lang, 'የግራፍ እይታ', 'Chart view mode')}
          >
            <button
              type="button"
              onClick={() => setViewMode('continuous')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'continuous'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(lang, 'ቀጣይነት ያለው (ሩብ ዓመት)', 'Continuous (Quarterly)')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('yearly')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'yearly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(lang, 'ከዓመት ወደ ዓመት (Q1–Q4)', 'Year-over-Year (Q1–Q4)')}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSpiritualSector}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t(lang, 'ጣቢያዎችን አስተዳድር', 'Manage Stations')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Empty State or Recharts Visualization */}
      {stations.length === 0 ? (
        <div className="py-12 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
          <p className="text-sm font-semibold text-slate-800">
            {t(
              lang,
              'እስካሁን የተመዘገቡ የሚሽነሪ የተከላ ጣቢያዎች የሉም።',
              'No missionary planting stations have been recorded yet.'
            )}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              lang,
              'የሩብ ዓመት እና ከዓመት ወደ ዓመት እድገት ግራፉን ለማየት የመጀመሪያውን ጣቢያ ይመዝግቡ።',
              'Register your first planting station to visualize quarterly and year-over-year growth.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenSpiritualSector}
            className="mt-4 min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31]"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'የመጀመሪያ ጣቢያ ጨምር', 'Add First Station')}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="w-full h-[300px] sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              {viewMode === 'continuous' ? (
                <ComposedChart
                  data={analysis.quarterlySeries}
                  margin={{ top: 20, right: 12, left: -8, bottom: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={tickStyle}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                    interval={0}
                    angle={analysis.quarterlySeries.length > 10 ? -25 : 0}
                    textAnchor={analysis.quarterlySeries.length > 10 ? 'end' : 'middle'}
                    height={analysis.quarterlySeries.length > 10 ? 52 : 32}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={tickStyle}
                    axisLine={false}
                    tickLine={false}
                    width={34}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#b45309' }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  {analysis.yearBoundaryLabels.map((boundary) => (
                    <ReferenceLine
                      key={boundary.xKey}
                      x={boundary.xKey}
                      yAxisId="left"
                      stroke="#94a3b8"
                      strokeDasharray="4 4"
                      label={{
                        value: boundary.yearLabel,
                        position: 'top',
                        fill: '#334155',
                        fontSize: 11,
                        fontWeight: 600,
                      }}
                    />
                  ))}
                  <Tooltip content={<QuarterlyTooltip lang={lang} />} />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="newStations"
                    name={t(
                      lang,
                      'በሩብ ዓመቱ የተጨመሩ አዲስ ጣቢያዎች',
                      'New Stations Added (Quarter)'
                    )}
                    fill="#0f2922"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeStations"
                    name={t(
                      lang,
                      'ቀጣይነት ያለው ጠቅላላ ጣቢያዎች (ከዓመት ወደ ዓመት)',
                      'Continuous Cumulative Stations (YoY)'
                    )}
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              ) : (
                <ComposedChart
                  data={analysis.annualSeries}
                  margin={{ top: 18, right: 12, left: -8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="yearLabel"
                    tick={tickStyle}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={tickStyle}
                    axisLine={false}
                    tickLine={false}
                    width={34}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#b45309' }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip content={<AnnualTooltip lang={lang} />} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    yAxisId="left"
                    stackId="quarters"
                    dataKey="q1"
                    name={t(lang, '1ኛ ሩብ (Q1)', 'Q1')}
                    fill="#0f2922"
                    maxBarSize={44}
                  />
                  <Bar
                    yAxisId="left"
                    stackId="quarters"
                    dataKey="q2"
                    name={t(lang, '2ኛ ሩብ (Q2)', 'Q2')}
                    fill="#047857"
                    maxBarSize={44}
                  />
                  <Bar
                    yAxisId="left"
                    stackId="quarters"
                    dataKey="q3"
                    name={t(lang, '3ኛ ሩብ (Q3)', 'Q3')}
                    fill="#10b981"
                    maxBarSize={44}
                  />
                  <Bar
                    yAxisId="left"
                    stackId="quarters"
                    dataKey="q4"
                    name={t(lang, '4ኛ ሩብ (Q4)', 'Q4')}
                    fill="#6ee7b7"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={44}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeStations"
                    name={t(
                      lang,
                      'ከዓመት ወደ ዓመት ጠቅላላ ጣቢያዎች',
                      'Cumulative Stations (Year-over-Year)'
                    )}
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Continuous Year-over-Year Progression Strip */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-slate-700">
                {t(
                  lang,
                  'ቀጣይነት ያለው ከዓመት ወደ ዓመት የጣቢያዎች እድገት ማጠቃለያ',
                  'Continuous Year-over-Year Station Progression'
                )}
              </div>
              <div className="text-xs text-slate-500 font-num">
                {t(lang, 'ጠቅላላ የተከፈቱ፦', 'Total Recorded:')}{' '}
                <strong className="text-slate-900">{analysis.totalStations}</strong>
                <span aria-hidden="true"> · </span>
                {t(lang, 'አጥቢያ የሆኑ፦', 'Matured Churches:')}{' '}
                <strong className="text-emerald-800">{analysis.totalChurches}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              {analysis.annualSeries.map((yr) => (
                <div
                  key={yr.year}
                  className={`py-2.5 sm:px-3 first:sm:pl-0 last:sm:pr-0 ${
                    yr.isSelectedYear ? 'bg-emerald-50/40 rounded-lg sm:px-3' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">{yr.yearLabel}</span>
                    <span className="font-num font-semibold text-emerald-800">
                      {formatGrowthTag(yr.yoyGrowthPct, lang)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 font-num">
                    <span className="text-sm font-bold text-slate-900">
                      +{yr.newStations} {t(lang, 'አዲስ', 'new')}
                    </span>
                    <span className="text-xs text-slate-600">
                      {t(lang, 'ጠቅላላ:', 'Total:')}{' '}
                      <strong className="text-amber-700">{yr.cumulativeStations}</strong>
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-num text-slate-500">
                    Q1: {yr.q1} · Q2: {yr.q2} · Q3: {yr.q3} · Q4: {yr.q4}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
