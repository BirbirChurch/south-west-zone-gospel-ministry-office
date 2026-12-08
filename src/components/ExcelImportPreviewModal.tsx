import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, SlidersHorizontal, X } from 'lucide-react';
import type { PlanLineItem } from '../types/mission';
import { formatNumber } from '../utils/calculations';
import {
  buildExcelSheetPreview,
  computeDocumentTotals,
  computeItemSummary,
  extractItemsFromExcelPreview,
  type ExcelColumnMapping,
  type ParsedExcelSheetPreview,
} from '../utils/planImportExport';
import { useLanguage } from '../i18n/LanguageContext';
import { t } from '../i18n/translations';

interface ExcelImportPreviewModalProps {
  isOpen: boolean;
  fileName: string;
  importKind: 'plan' | 'execution';
  sheets: ParsedExcelSheetPreview[];
  initialSheetIndex: number;
  hasExistingItems: boolean;
  onClose: () => void;
  onConfirmImport: (items: PlanLineItem[], saveMode: 'replace' | 'append') => void;
}

export const ExcelImportPreviewModal: React.FC<ExcelImportPreviewModalProps> = ({
  isOpen,
  fileName,
  importKind,
  sheets,
  initialSheetIndex,
  hasExistingItems,
  onClose,
  onConfirmImport,
}) => {
  const { lang } = useLanguage();
  const [sheetIdx, setSheetIdx] = useState(initialSheetIndex);
  const [headerRowIdx, setHeaderRowIdx] = useState(0);
  const [mapping, setMapping] = useState<ExcelColumnMapping | null>(null);
  const [splitMode, setSplitMode] = useState<'auto_split' | 'exact_quarters_or_q1'>('auto_split');
  const [saveMode, setSaveMode] = useState<'replace' | 'append'>('replace');
  const [showAdvancedMapping, setShowAdvancedMapping] = useState(false);

  const currentSheet = sheets[sheetIdx] || sheets[0];

  useEffect(() => {
    if (!isOpen || !sheets.length) return;
    const safeIdx = initialSheetIndex >= 0 && initialSheetIndex < sheets.length ? initialSheetIndex : 0;
    setSheetIdx(safeIdx);
    const chosen = sheets[safeIdx];
    setHeaderRowIdx(chosen.headerRowIndex);
    setMapping(chosen.mapping);
    setSaveMode(hasExistingItems && importKind === 'execution' ? 'append' : 'replace');
  }, [isOpen, sheets, initialSheetIndex, hasExistingItems, importKind]);

  const activePreview = useMemo(() => {
    if (!currentSheet) return null;
    if (headerRowIdx === currentSheet.headerRowIndex) return currentSheet;
    return buildExcelSheetPreview(currentSheet.sheetName, currentSheet.rawRows, lang, headerRowIdx);
  }, [currentSheet, headerRowIdx, lang]);

  const effectiveMapping = mapping || activePreview?.mapping || null;

  const previewItems = useMemo(() => {
    if (!activePreview || !effectiveMapping) return [];
    return extractItemsFromExcelPreview(activePreview, effectiveMapping, importKind, splitMode);
  }, [activePreview, effectiveMapping, importKind, splitMode]);

  const totals = useMemo(() => computeDocumentTotals(previewItems), [previewItems]);

  if (!isOpen || !activePreview || !effectiveMapping) return null;

  const handleSheetChange = (nextIdx: number) => {
    setSheetIdx(nextIdx);
    const nextSheet = sheets[nextIdx];
    if (nextSheet) {
      setHeaderRowIdx(nextSheet.headerRowIndex);
      setMapping(nextSheet.mapping);
    }
  };

  const handleHeaderRowChange = (nextRow: number) => {
    setHeaderRowIdx(nextRow);
    const rebuilt = buildExcelSheetPreview(currentSheet.sheetName, currentSheet.rawRows, lang, nextRow);
    setMapping(rebuilt.mapping);
  };

  const updateMapField = (key: keyof ExcelColumnMapping, value: number) => {
    setMapping((prev) => ({
      ...(prev || activePreview.mapping),
      [key]: value,
    }));
  };

  const renderColSelect = (
    label: string,
    field: keyof ExcelColumnMapping,
    required?: boolean
  ) => (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
        {label} {required ? '*' : ''}
      </label>
      <select
        value={effectiveMapping[field]}
        onChange={(e) => updateMapField(field, Number(e.target.value))}
        className="w-full min-h-[34px] rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800"
      >
        <option value={-1}>{t(lang, '— የለም —', '— None —')}</option>
        {activePreview.columnLabels.map((colName, cIdx) => (
          <option key={cIdx} value={cIdx}>
            {cIdx + 1}. {colName}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-5xl rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {t(
                  lang,
                  `የExcel ንባብ ማረጋገጫ — ${fileName}`,
                  `Confirm Excel Import — ${fileName}`
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                {t(
                  lang,
                  'ፋይሉ በተዘጋጀበት ቅርጽ ተነቧል። አስፈላጊ ከሆነ ዓምዶቹን አስተካክለው ያጽድቁ።',
                  'Read directly from your Excel layout. Adjust sheet or column mapping below if needed, then confirm.'
                )}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Sheet + Header Row + Behavior Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {t(lang, 'የExcel ገጽ (Sheet)', 'Worksheet')}
              </label>
              <select
                value={sheetIdx}
                onChange={(e) => handleSheetChange(Number(e.target.value))}
                className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
              >
                {sheets.map((s, idx) => (
                  <option key={s.sheetName} value={idx}>
                    {s.sheetName} ({s.rawRows.length} {t(lang, 'መስመር', 'rows')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {t(lang, 'የሠንጠረዥ ርዕስ መስመር', 'Header Row')}
              </label>
              <select
                value={headerRowIdx}
                onChange={(e) => handleHeaderRowChange(Number(e.target.value))}
                className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
              >
                {currentSheet.rawRows.slice(0, 20).map((row, rIdx) => {
                  const previewText = row.filter(Boolean).slice(0, 4).join(' | ');
                  return (
                    <option key={rIdx} value={rIdx}>
                      {t(lang, 'መስመር', 'Row')} {rIdx + 1}: {previewText.slice(0, 42)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {t(lang, 'የሩብ ዓመት አከፋፈል', 'Quarter Breakdown')}
              </label>
              <select
                value={splitMode}
                onChange={(e) =>
                  setSplitMode(e.target.value as 'auto_split' | 'exact_quarters_or_q1')
                }
                className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
              >
                <option value="auto_split">
                  {t(
                    lang,
                    'የExcel ሩብ ዓመት ካለ እሱን፣ ዓመታዊ ብቻ ከሆነ ይሸንሽን',
                    'Keep Excel quarters; auto-split if only Annual'
                  )}
                </option>
                <option value="exact_quarters_or_q1">
                  {t(
                    lang,
                    'የተዘጋጀውን ቁጥር ሳይከፋፈል በቀጥታ ይቀበል',
                    'Keep exact numbers as prepared without splitting'
                  )}
                </option>
              </select>
            </div>

            {hasExistingItems ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {t(lang, 'የማስገቢያ ሁኔታ', 'Import Mode')}
                </label>
                <select
                  value={saveMode}
                  onChange={(e) => setSaveMode(e.target.value as 'replace' | 'append')}
                  className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="replace">
                    {t(lang, 'አሁን ባለው ዝርዝር ተካ (Replace)', 'Replace current items')}
                  </option>
                  <option value="append">
                    {t(lang, 'ከነባሩ ላይ ጨምር / አጣምር (Append)', 'Append / Merge with existing')}
                  </option>
                </select>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 flex flex-col justify-center">
                <div className="text-[11px] text-emerald-800 font-semibold">
                  {t(lang, 'የተነበቡ ተግባራት', 'Detected Activities')}
                </div>
                <div className="text-base font-bold font-num text-emerald-950">
                  {previewItems.length} {t(lang, 'መስመሮች', 'items')}
                </div>
              </div>
            )}
          </div>

          {/* Primary Column Mapping */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-800" />
                <span>
                  {t(
                    lang,
                    'የExcel ዓምዶች ትስስር (Column Mapping)',
                    'Excel Column Mapping'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvancedMapping((v) => !v)}
                className="text-xs font-semibold text-emerald-800 hover:underline"
              >
                {showAdvancedMapping
                  ? t(lang, 'ተጨማሪ ዓምዶችን ደብቅ ▲', 'Hide extra columns ▲')
                  : t(lang, 'ሁሉንም ዓምዶች (Q1–Q4 / H1–H2 / ክንውን) አሳይ ▼', 'Show all Q1–Q4 / H1–H2 / Exec columns ▼')}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {renderColSelect(t(lang, 'ተግባር / ዕቅድ', 'Activity / Task'), 'titleIdx', true)}
              {renderColSelect(t(lang, 'ዓመታዊ ዕቅድ', 'Annual Plan'), 'annualPlanIdx')}
              {renderColSelect(t(lang, 'ዓመታዊ ክንውን', 'Annual Exec'), 'annualActualIdx')}
              {renderColSelect(t(lang, 'መለኪያ', 'Unit'), 'unitIdx')}
              {renderColSelect(t(lang, 'ዘርፍ', 'Category'), 'categoryIdx')}
              {renderColSelect(t(lang, 'ተ.ቁ', 'No.'), 'codeIdx')}
            </div>

            {showAdvancedMapping && (
              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {renderColSelect(t(lang, '1ኛ ግማሽ ዕቅድ', 'H1 Plan'), 'h1PlanIdx')}
                  {renderColSelect(t(lang, '2ኛ ግማሽ ዕቅድ', 'H2 Plan'), 'h2PlanIdx')}
                  {renderColSelect(t(lang, '1ኛ ሩብ ዕቅድ (Q1)', 'Q1 Plan'), 'q1PlanIdx')}
                  {renderColSelect(t(lang, '2ኛ ሩብ ዕቅድ (Q2)', 'Q2 Plan'), 'q2PlanIdx')}
                  {renderColSelect(t(lang, '3ኛ ሩብ ዕቅድ (Q3)', 'Q3 Plan'), 'q3PlanIdx')}
                  {renderColSelect(t(lang, '4ኛ ሩብ ዕቅድ (Q4)', 'Q4 Plan'), 'q4PlanIdx')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
                  {renderColSelect(t(lang, '1ኛ ግማሽ ክንውን', 'H1 Exec'), 'h1ActualIdx')}
                  {renderColSelect(t(lang, '2ኛ ግማሽ ክንውን', 'H2 Exec'), 'h2ActualIdx')}
                  {renderColSelect(t(lang, '1ኛ ሩብ ክንውን', 'Q1 Exec'), 'q1ActualIdx')}
                  {renderColSelect(t(lang, '2ኛ ሩብ ክንውን', 'Q2 Exec'), 'q2ActualIdx')}
                  {renderColSelect(t(lang, '3ኛ ሩብ ክንውን', 'Q3 Exec'), 'q3ActualIdx')}
                  {renderColSelect(t(lang, '4ኛ ሩብ ክንውን', 'Q4 Exec'), 'q4ActualIdx')}
                  {renderColSelect(t(lang, 'ማስታወሻ', 'Notes'), 'notesIdx')}
                </div>
              </div>
            )}
          </div>

          {/* Live Parsed Preview Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">
                {t(
                  lang,
                  `ከExcel የተነበበ ቅድመ-ዕይታ (${previewItems.length} ተግባራት)`,
                  `Parsed Excel Preview (${previewItems.length} activities)`
                )}
              </span>
              <span className="font-num text-slate-600">
                {t(lang, 'ዓመታዊ ዕቅድ:', 'Annual Plan:')}{' '}
                <strong className="text-slate-900">{formatNumber(totals.annualP)}</strong> ·{' '}
                {t(lang, 'ክንውን:', 'Exec:')}{' '}
                <strong className="text-emerald-800">{formatNumber(totals.annualA)}</strong>
              </span>
            </div>

            {previewItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-red-700">
                {t(
                  lang,
                  'በተመረጠው የርዕስ መስመር እና ዓምዶች መሰረት የሚነበብ መረጃ አልተገኘም። እባክዎ ከላይ የሠንጠረዥ ርዕስ መስመሩን ወይም የ"ተግባር" ዓምዱን ይቀይሩ።',
                  'No valid rows detected with the current header row and column mapping. Try adjusting Header Row or Activity column above.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[300px]">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-600 sticky top-0">
                    <tr>
                      <th className="text-left font-semibold px-3 py-2">#</th>
                      <th className="text-left font-semibold px-3 py-2">
                        {t(lang, 'የዕቅድ ተግባር', 'Activity')}
                      </th>
                      <th className="text-left font-semibold px-2 py-2">
                        {t(lang, 'መለኪያ', 'Unit')}
                      </th>
                      <th className="text-right font-semibold px-2 py-2">Q1</th>
                      <th className="text-right font-semibold px-2 py-2">Q2</th>
                      <th className="text-right font-semibold px-2 py-2 bg-slate-200/70">H1</th>
                      <th className="text-right font-semibold px-2 py-2">Q3</th>
                      <th className="text-right font-semibold px-2 py-2">Q4</th>
                      <th className="text-right font-semibold px-2 py-2 bg-slate-200/70">H2</th>
                      <th className="text-right font-bold px-3 py-2 bg-emerald-50 text-emerald-950">
                        {t(lang, 'ዓመታዊ ዕቅድ', 'Annual')}
                      </th>
                      <th className="text-right font-semibold px-3 py-2 text-emerald-900">
                        {t(lang, 'ክንውን', 'Exec')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewItems.map((item, idx) => {
                      const s = computeItemSummary(item);
                      return (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-num text-slate-500">
                            {item.code || idx + 1}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900 max-w-[260px]">
                            <div className="truncate">{item.activityTitle}</div>
                            {item.category && (
                              <div className="text-[10px] text-slate-500 truncate">
                                {item.category}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2 text-slate-600">{item.unit || '-'}</td>
                          <td className="px-2 py-2 text-right font-num">{formatNumber(s.q1P)}</td>
                          <td className="px-2 py-2 text-right font-num">{formatNumber(s.q2P)}</td>
                          <td className="px-2 py-2 text-right font-num font-semibold bg-slate-50">
                            {formatNumber(s.h1P)}
                          </td>
                          <td className="px-2 py-2 text-right font-num">{formatNumber(s.q3P)}</td>
                          <td className="px-2 py-2 text-right font-num">{formatNumber(s.q4P)}</td>
                          <td className="px-2 py-2 text-right font-num font-semibold bg-slate-50">
                            {formatNumber(s.h2P)}
                          </td>
                          <td className="px-3 py-2 text-right font-num font-bold bg-emerald-50/50">
                            {formatNumber(s.annualP)}
                          </td>
                          <td className="px-3 py-2 text-right font-num font-semibold text-emerald-800">
                            {formatNumber(s.annualA)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500">
            {t(
              lang,
              'ሲጸድቅ በዓመት፣ በግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት ተዘጋጅቶ የክንውን ሪፖርቱ ይከፈታል።',
              'Once confirmed, Annual, Half-Year, Q1–Q4, and Execution Report rows are saved immediately.'
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t(lang, 'ተወው', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={previewItems.length === 0}
              onClick={() => onConfirmImport(previewItems, saveMode)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31] disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  `አጽድቅና አስገባ (${previewItems.length})`,
                  `Confirm & Import (${previewItems.length})`
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
