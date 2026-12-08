import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Fellowship,
  MissionPlanDocument,
  PlanLineItem,
  QuarterKey,
} from '../types/mission';
import { formatNumber, pct } from '../utils/calculations';
import {
  buildPlanLineItem,
  computeDocumentTotals,
  computeItemSummary,
  downloadBlankPlanExcelTemplate,
  exportPlanToExcel,
  exportPlanToPdf,
  exportPlanToWord,
  inspectExcelWorkbook,
  parseUploadedPlanFile,
  splitAnnualIntoQuarters,
  type ParsedExcelSheetPreview,
  type PlanExportMode,
} from '../utils/planImportExport';
import { ExcelImportPreviewModal } from './ExcelImportPreviewModal';
import { useLanguage } from '../i18n/LanguageContext';
import { t, txData } from '../i18n/translations';

interface PlanExecutionWorkspaceProps {
  mode: 'zone' | 'fellowship';
  fellowships: Fellowship[];
  activeFellowshipId?: string;
  plans: MissionPlanDocument[];
  selectedYear: string;
  availableYears: string[];
  onYearChange?: (year: string) => void;
  onUpsertPlan: (
    plan: Omit<MissionPlanDocument, 'id' | 'updatedAt'> & { id?: string }
  ) => string;
  onDeletePlan: (planId: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  preparedByDefault?: string;
}

type WorkspaceTab = 'annual_half' | 'quarters' | 'execution' | 'fellowships_feed';

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export const PlanExecutionWorkspace: React.FC<PlanExecutionWorkspaceProps> = ({
  mode,
  fellowships,
  activeFellowshipId,
  plans,
  selectedYear,
  availableYears,
  onYearChange,
  onUpsertPlan,
  onDeletePlan,
  canEdit = true,
  canDelete = true,
  preparedByDefault = '',
}) => {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('annual_half');
  const [execQuarterFilter, setExecQuarterFilter] = useState<'ALL' | 'H1' | 'H2' | QuarterKey>('ALL');
  const [exportMode, setExportMode] = useState<PlanExportMode>('combined');
  const [importKind, setImportKind] = useState<'plan' | 'execution'>('plan');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // When Zone Coordinator inspects a fellowship plan inside the Fellowships Feed
  const [inspectedFelPlanId, setInspectedFelPlanId] = useState<string | null>(null);
  const [feedFellowshipFilter, setFeedFellowshipFilter] = useState<string>('all');

  // Add / Edit line item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({
    code: '',
    activityTitle: '',
    category: '',
    unit: '',
    annualTarget: 0,
    q1P: 0,
    q2P: 0,
    q3P: 0,
    q4P: 0,
    customQuarters: false,
  });

  // Delete confirmation modal
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(null);

  // Interactive Excel preview & column-mapping modal
  const [excelPreviewState, setExcelPreviewState] = useState<{
    fileName: string;
    importKind: 'plan' | 'execution';
    sheets: ParsedExcelSheetPreview[];
    initialSheetIndex: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeFellowship = useMemo(
    () => fellowships.find((f) => f.id === activeFellowshipId) || null,
    [fellowships, activeFellowshipId]
  );

  // Target document for current scope & selectedYear
  const primaryDoc: MissionPlanDocument | null = useMemo(() => {
    if (mode === 'zone') {
      if (inspectedFelPlanId) {
        return plans.find((p) => p.id === inspectedFelPlanId) || null;
      }
      return (
        plans.find((p) => p.scopeType === 'zone' && p.year === selectedYear) ||
        plans.find((p) => p.scopeType === 'zone') ||
        null
      );
    }
    if (!activeFellowshipId) return null;
    return (
      plans.find(
        (p) =>
          p.scopeType === 'fellowship' &&
          p.fellowshipId === activeFellowshipId &&
          p.year === selectedYear
      ) ||
      plans.find(
        (p) => p.scopeType === 'fellowship' && p.fellowshipId === activeFellowshipId
      ) ||
      null
    );
  }, [mode, plans, selectedYear, activeFellowshipId, inspectedFelPlanId]);

  const activeDocScopeLabel = useMemo(() => {
    if (primaryDoc?.scopeType === 'fellowship') {
      const fel = fellowships.find((f) => f.id === primaryDoc.fellowshipId);
      return fel ? txData(fel.name, lang) : t(lang, 'ሕብረት', 'Fellowship');
    }
    if (mode === 'fellowship' && activeFellowship) {
      return txData(activeFellowship.name, lang);
    }
    return t(lang, 'ደቡብ ምዕራብ ቀጠና', 'Southwest Zone');
  }, [primaryDoc, fellowships, mode, activeFellowship, lang]);

  const fellowshipPlans = useMemo(() => {
    return plans.filter((p) => {
      if (p.scopeType !== 'fellowship') return false;
      if (feedFellowshipFilter !== 'all' && p.fellowshipId !== feedFellowshipFilter) return false;
      return true;
    });
  }, [plans, feedFellowshipFilter]);

  const fellowshipPlansTotals = useMemo(() => {
    const allItems = fellowshipPlans.flatMap((p) => p.items);
    return computeDocumentTotals(allItems);
  }, [fellowshipPlans]);

  const docItems = primaryDoc?.items || [];
  const docTotals = useMemo(() => computeDocumentTotals(docItems), [docItems]);

  const showTempNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const ensureDocumentAndSaveItems = (
    nextItems: PlanLineItem[],
    meta?: { sourceFormat?: MissionPlanDocument['sourceFormat']; sourceFileName?: string; title?: string }
  ) => {
    if (primaryDoc) {
      onUpsertPlan({
        ...primaryDoc,
        items: nextItems,
        sourceFormat: meta?.sourceFormat || primaryDoc.sourceFormat,
        sourceFileName: meta?.sourceFileName || primaryDoc.sourceFileName,
        title: meta?.title || primaryDoc.title,
      });
      return;
    }

    const defaultTitle =
      mode === 'zone'
        ? t(lang, `የደቡብ ምዕራብ ቀጠና ${selectedYear} ዓመታዊ ዕቅድ እና ክንውን`, `Southwest Zone ${selectedYear} Plan & Execution`)
        : t(
            lang,
            `የ${activeFellowship?.name || ''} ${selectedYear} ዓመታዊ ዕቅድ እና ክንውን`,
            `${txData(activeFellowship?.name, 'en') || 'Fellowship'} ${selectedYear} Plan & Execution`
          );

    onUpsertPlan({
      scopeType: mode,
      fellowshipId: mode === 'fellowship' ? activeFellowshipId : undefined,
      year: selectedYear,
      title: meta?.title || defaultTitle,
      preparedBy: preparedByDefault || activeFellowship?.coordinatorName || '',
      sourceFormat: meta?.sourceFormat || 'manual',
      sourceFileName: meta?.sourceFileName,
      items: nextItems,
    });
  };

  const triggerUpload = (kind: 'plan' | 'execution') => {
    setImportKind(kind);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const applyImportedItems = (
    parsedItems: PlanLineItem[],
    kind: 'plan' | 'execution',
    sourceFormat: 'excel' | 'word' | 'pdf',
    fileName: string,
    saveMode: 'replace' | 'append' = 'replace'
  ) => {
    if (kind === 'execution' && primaryDoc && primaryDoc.items.length > 0 && saveMode === 'append') {
      const updatedExisting = primaryDoc.items.map((existing) => {
        const match = parsedItems.find(
          (p) =>
            p.activityTitle.toLowerCase() === existing.activityTitle.toLowerCase() ||
            existing.activityTitle.toLowerCase().includes(p.activityTitle.toLowerCase()) ||
            p.activityTitle.toLowerCase().includes(existing.activityTitle.toLowerCase())
        );
        if (!match) return existing;
        return {
          ...existing,
          quarters: {
            Q1: { ...existing.quarters.Q1, actual: match.quarters.Q1.actual || match.quarters.Q1.planned },
            Q2: { ...existing.quarters.Q2, actual: match.quarters.Q2.actual || match.quarters.Q2.planned },
            Q3: { ...existing.quarters.Q3, actual: match.quarters.Q3.actual || match.quarters.Q3.planned },
            Q4: { ...existing.quarters.Q4, actual: match.quarters.Q4.actual || match.quarters.Q4.planned },
          },
        };
      });
      const existingTitles = new Set(updatedExisting.map((x) => x.activityTitle.toLowerCase()));
      const extras = parsedItems.filter((p) => !existingTitles.has(p.activityTitle.toLowerCase()));
      ensureDocumentAndSaveItems([...updatedExisting, ...extras], {
        sourceFormat,
        sourceFileName: fileName,
      });
      setActiveTab('execution');
      showTempNotice(
        'ok',
        t(
          lang,
          `የክንውን ሪፖርቱ ከ«${fileName}» ተጭኖ ከዕቅዱ ጋር ተጣምሯል (${parsedItems.length} ተግባራት)።`,
          `Execution report synced from "${fileName}" (${parsedItems.length} rows).`
        )
      );
      return;
    }

    const finalItems =
      saveMode === 'append' && primaryDoc && primaryDoc.items.length > 0
        ? [...primaryDoc.items, ...parsedItems]
        : parsedItems;

    ensureDocumentAndSaveItems(finalItems, {
      sourceFormat,
      sourceFileName: fileName,
    });
    if (kind === 'execution') {
      setActiveTab('execution');
    }
    showTempNotice(
      'ok',
      t(
        lang,
        `ዕቅዱ ከ«${fileName}» በExcel/ሰነዱ ቅርጽ መሰረት ተነቧል፤ በዓመት፣ በግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት ተዘጋጅቶ የክንውን ሪፖርቱም ተከፍቷል (${parsedItems.length} ተግባራት)።`,
        `Imported from "${fileName}" (${parsedItems.length} items) across Annual, Half-Year, Q1–Q4, and Execution Report.`
      )
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      setBusyMessage(
        t(lang, `«${file.name}» ከExcel በመነበብ ላይ ነው...`, `Reading Excel workbook "${file.name}"...`)
      );
      try {
        const { sheets, defaultSheetIndex } = await inspectExcelWorkbook(file, lang);
        setExcelPreviewState({
          fileName: file.name,
          importKind,
          sheets,
          initialSheetIndex: defaultSheetIndex,
        });
      } catch (err) {
        showTempNotice(
          'err',
          err instanceof Error
            ? err.message
            : t(lang, 'የExcel ፋይሉን ማንበብ አልተቻለም።', 'Failed to read Excel workbook.')
        );
      } finally {
        setBusyMessage(null);
      }
      return;
    }

    setBusyMessage(
      t(lang, `«${file.name}» በመነበብ እና በመሸንሸን ላይ ነው...`, `Parsing "${file.name}" and splitting into Annual / Half-Year / Q1-Q4...`)
    );
    try {
      const { items: parsedItems, sourceFormat } = await parseUploadedPlanFile(file, importKind, lang);
      applyImportedItems(
        parsedItems,
        importKind,
        sourceFormat,
        file.name,
        importKind === 'execution' ? 'append' : 'replace'
      );
    } catch (err) {
      showTempNotice(
        'err',
        err instanceof Error
          ? err.message
          : t(lang, 'ፋይሉን መጫን አልተቻለም።', 'Failed to import file.')
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const openAddItemModal = () => {
    setEditingItemId(null);
    setItemForm({
      code: String(docItems.length + 1),
      activityTitle: '',
      category: '',
      unit: '',
      annualTarget: 0,
      q1P: 0,
      q2P: 0,
      q3P: 0,
      q4P: 0,
      customQuarters: false,
    });
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: PlanLineItem) => {
    setEditingItemId(item.id);
    setItemForm({
      code: item.code || '',
      activityTitle: item.activityTitle,
      category: item.category || '',
      unit: item.unit || '',
      annualTarget: item.annualTarget,
      q1P: item.quarters.Q1.planned,
      q2P: item.quarters.Q2.planned,
      q3P: item.quarters.Q3.planned,
      q4P: item.quarters.Q4.planned,
      customQuarters: true,
    });
    setItemModalOpen(true);
  };

  const handleAnnualInputChange = (valStr: string) => {
    const num = Math.max(0, parseInt(valStr || '0', 10) || 0);
    const split = splitAnnualIntoQuarters(num);
    setItemForm((prev) => ({
      ...prev,
      annualTarget: num,
      q1P: split.Q1,
      q2P: split.Q2,
      q3P: split.Q3,
      q4P: split.Q4,
      customQuarters: false,
    }));
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.activityTitle.trim()) return;

    const existing = editingItemId ? docItems.find((i) => i.id === editingItemId) : undefined;
    const newItem = buildPlanLineItem({
      id: editingItemId || undefined,
      code: itemForm.code,
      activityTitle: itemForm.activityTitle,
      category: itemForm.category,
      unit: itemForm.unit,
      annualTarget: itemForm.annualTarget,
      quarterPlans: itemForm.customQuarters
        ? { Q1: itemForm.q1P, Q2: itemForm.q2P, Q3: itemForm.q3P, Q4: itemForm.q4P }
        : undefined,
      quarterActuals: existing
        ? {
            Q1: existing.quarters.Q1.actual,
            Q2: existing.quarters.Q2.actual,
            Q3: existing.quarters.Q3.actual,
            Q4: existing.quarters.Q4.actual,
          }
        : undefined,
    });

    const nextItems = editingItemId
      ? docItems.map((i) => (i.id === editingItemId ? newItem : i))
      : [...docItems, newItem];
    ensureDocumentAndSaveItems(nextItems);
    setItemModalOpen(false);
    showTempNotice(
      'ok',
      t(
        lang,
        'ዕቅዱ ተቀምጧል፤ በግማሽ ዓመት፣ በ4ቱ ሩብ ዓመታት እና በክንውን ሪፖርት ላይ በራስ-ሰር ተዘጋጅቷል።',
        'Plan item saved and auto-synced across Half-Year, Q1–Q4, and Execution Report.'
      )
    );
  };

  const handleDeleteItem = (itemId: string) => {
    const nextItems = docItems.filter((i) => i.id !== itemId);
    ensureDocumentAndSaveItems(nextItems);
  };

  const handleUpdateQuarterActual = (itemId: string, quarter: QuarterKey, valStr: string) => {
    if (!canEdit) return;
    const val = Math.max(0, parseInt(valStr || '0', 10) || 0);
    const nextItems = docItems.map((item) =>
      item.id === itemId
        ? {
            ...item,
            quarters: {
              ...item.quarters,
              [quarter]: {
                ...item.quarters[quarter],
                actual: val,
              },
            },
          }
        : item
    );
    ensureDocumentAndSaveItems(nextItems);
  };

  const handleUpdateQuarterPlanned = (itemId: string, quarter: QuarterKey, valStr: string) => {
    if (!canEdit) return;
    const val = Math.max(0, parseInt(valStr || '0', 10) || 0);
    const nextItems = docItems.map((item) => {
      if (item.id !== itemId) return item;
      const updatedQuarters = {
        ...item.quarters,
        [quarter]: {
          ...item.quarters[quarter],
          planned: val,
        },
      };
      const annualTarget =
        updatedQuarters.Q1.planned +
        updatedQuarters.Q2.planned +
        updatedQuarters.Q3.planned +
        updatedQuarters.Q4.planned;
      return {
        ...item,
        annualTarget,
        quarters: updatedQuarters,
      };
    });
    ensureDocumentAndSaveItems(nextItems);
  };

  const handleAutoSplitAllRows = () => {
    if (!canEdit || docItems.length === 0) return;
    const nextItems = docItems.map((item) =>
      buildPlanLineItem({
        id: item.id,
        code: item.code,
        activityTitle: item.activityTitle,
        category: item.category,
        unit: item.unit,
        annualTarget: item.annualTarget,
        quarterActuals: {
          Q1: item.quarters.Q1.actual,
          Q2: item.quarters.Q2.actual,
          Q3: item.quarters.Q3.actual,
          Q4: item.quarters.Q4.actual,
        },
      })
    );
    ensureDocumentAndSaveItems(nextItems);
    showTempNotice(
      'ok',
      t(
        lang,
        'ሁሉም ዓመታዊ ዕቅዶች በ1ኛ/2ኛ ግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት (Q1–Q4) ተሸንሽነዋል።',
        'All annual plans have been split evenly across H1/H2 and Q1–Q4.'
      )
    );
  };

  const handleExport = async (
    format: 'excel' | 'word' | 'pdf',
    targetDoc?: MissionPlanDocument,
    targetLabel?: string
  ) => {
    const d = targetDoc || primaryDoc;
    if (!d || d.items.length === 0) {
      showTempNotice(
        'err',
        t(lang, 'ለማውረድ መጀመሪያ ቢያንስ አንድ የዕቅድ/ክንውን መረጃ ያስገቡ።', 'Add or upload at least one plan item before exporting.')
      );
      return;
    }
    const label = targetLabel || activeDocScopeLabel;
    try {
      if (format === 'excel') {
        exportPlanToExcel(d, label, exportMode, lang);
      } else if (format === 'word') {
        await exportPlanToWord(d, label, exportMode, lang);
      } else {
        await exportPlanToPdf(d, label, exportMode, lang);
      }
    } catch (err) {
      showTempNotice(
        'err',
        err instanceof Error
          ? err.message
          : t(lang, 'ፋይሉን ማውረድ አልተቻለም።', 'Failed to export document.')
      );
    }
  };

  const formatSourceLabel = (fmt?: MissionPlanDocument['sourceFormat']) => {
    if (fmt === 'excel') return 'Excel';
    if (fmt === 'word') return 'Word';
    if (fmt === 'pdf') return 'PDF';
    return t(lang, 'በቀጥታ የተሞላ', 'Manual');
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.docx,.doc,.pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Header & Import/Export Controls */}
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-emerald-800">
              {mode === 'zone'
                ? t(
                    lang,
                    'የቀጠና አስተባባሪ ዕቅድ እና ክንውን ቦታ (የሁሉም ሕብረቶች ቀጥታ ቅብብሎሽ)',
                    'Zone Coordinator Plan & Execution Hub (Direct Live Feed from All Fellowships)'
                  )
                : t(
                    lang,
                    'የሕብረቱ ዕቅድ እና ክንውን ቦታ (ወደ ቀጠና አስተባባሪ ቀጥታ ይደርሳል)',
                    'Fellowship Plan & Execution Workspace (Syncs Live to Zone Coordinator)'
                  )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
              <ClipboardList className="w-5 h-5 text-emerald-800 shrink-0" />
              <span>
                {primaryDoc
                  ? primaryDoc.title
                  : mode === 'zone'
                    ? t(lang, 'የደቡብ ምዕራብ ቀጠና ዕቅድ እና ክንውን ሪፖርት', 'Southwest Zone Plan & Execution Report')
                    : t(
                        lang,
                        `የ${activeFellowship ? txData(activeFellowship.name, lang) : ''} ዕቅድ እና ክንውን`,
                        `${activeFellowship ? txData(activeFellowship.name, lang) : 'Fellowship'} Plan & Execution`
                      )}
              </span>
              {inspectedFelPlanId && mode === 'zone' && (
                <button
                  type="button"
                  onClick={() => setInspectedFelPlanId(null)}
                  className="text-xs font-semibold text-amber-800 underline ml-1"
                >
                  {t(lang, '← ወደ ቀጠና ዋና ዕቅድ ተመለስ', '← Back to Zone Plan')}
                </button>
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {t(
                lang,
                'ዕቅዱ ሲጫን ወይም ሲሞላ በዓመት፣ በ1ኛ/2ኛ ግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት በራስ-ሰር ይሸነሸናል፤ የክንውን ሪፖርቱም ከዕቅዱ ላይ በቀጥታ ይዘጋጃል።',
                'Plans entered or uploaded (Excel/Word/PDF) are automatically split into Annual, Half-Year, and Q1–Q4, and the Execution Report is automatically initialized from the plan.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onYearChange && (
              <select
                value={selectedYear}
                onChange={(e) => onYearChange(e.target.value)}
                aria-label={t(lang, 'የዕቅድ ዓመት', 'Plan Year')}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {t(lang, 'ዓመት:', 'Year:')} {txData(y, lang)}
                  </option>
                ))}
              </select>
            )}

            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={openAddItemModal}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163b31] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'አዲስ ዕቅድ ጨምር', 'Add Plan Item')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerUpload('plan')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/40 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t(lang, 'ዕቅድ ጫን (Excel/Word/PDF)', 'Upload Plan')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerUpload('execution')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4 text-amber-700" />
                  <span>{t(lang, 'ክንውን ጫን (Excel/Word/PDF)', 'Upload Execution')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadBlankPlanExcelTemplate(lang)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  title={t(lang, 'ባዶ የExcel ዕቅድ ቅጽ አውርድ', 'Download blank Excel plan template')}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>{t(lang, 'የExcel ቅጽ', 'Excel Template')}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Summary KPI Strip + Export Bar */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">
              {t(lang, 'ዓመታዊ ዕቅድ ድምር', 'Annual Planned')}
            </div>
            <div className="text-lg font-bold font-num text-slate-900 mt-0.5">
              {formatNumber(docTotals.annualP)}
            </div>
            <div className="text-[11px] text-slate-500 font-num">
              {docItems.length} {t(lang, 'ተግባራት', 'activities')}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">
              {t(lang, '1ኛ ግማሽ ዓመት (Q1+Q2)', '1st Half (Q1+Q2)')}
            </div>
            <div className="text-lg font-bold font-num text-slate-900 mt-0.5">
              {formatNumber(docTotals.h1P)}
            </div>
            <div className="text-[11px] text-emerald-800 font-num font-semibold">
              {t(lang, 'ክንውን:', 'Exec:')} {formatNumber(docTotals.h1A)} ({pct(docTotals.h1A, docTotals.h1P)})
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">
              {t(lang, '2ኛ ግማሽ ዓመት (Q3+Q4)', '2nd Half (Q3+Q4)')}
            </div>
            <div className="text-lg font-bold font-num text-slate-900 mt-0.5">
              {formatNumber(docTotals.h2P)}
            </div>
            <div className="text-[11px] text-emerald-800 font-num font-semibold">
              {t(lang, 'ክንውን:', 'Exec:')} {formatNumber(docTotals.h2A)} ({pct(docTotals.h2A, docTotals.h2P)})
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">
              {t(lang, 'ዓመታዊ ክንውን ድምር', 'Annual Executed')}
            </div>
            <div className="text-lg font-bold font-num text-emerald-800 mt-0.5">
              {formatNumber(docTotals.annualA)}
            </div>
            <div className="text-[11px] text-slate-600 font-num font-semibold">
              {t(lang, 'አፈጻጸም:', 'Rate:')} {docTotals.ratePct}
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between">
            <div className="text-[11px] font-medium text-slate-500">
              {t(lang, 'አውርድ (Excel / Word / PDF)', 'Export Document')}
            </div>
            <div className="mt-1.5 space-y-1.5">
              <select
                value={exportMode}
                onChange={(e) => setExportMode(e.target.value as PlanExportMode)}
                className="w-full min-h-[30px] rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800"
              >
                <option value="combined">{t(lang, 'ዕቅድ እና ክንውን ንጽጽር', 'Plan vs Execution')}</option>
                <option value="plan">{t(lang, 'ዕቅድ ብቻ', 'Plan Only')}</option>
                <option value="execution">{t(lang, 'ክንውን ሪፖርት ብቻ', 'Execution Report Only')}</option>
              </select>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => handleExport('excel')}
                  className="min-h-[30px] inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                  title="Excel (.xlsx)"
                >
                  <FileSpreadsheet className="w-3 h-3 text-emerald-700 shrink-0" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('word')}
                  className="min-h-[30px] inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                  title="Word (.docx)"
                >
                  <FileText className="w-3 h-3 text-blue-700 shrink-0" />
                  <span>Word</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  className="min-h-[30px] inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                  title="PDF (.pdf)"
                >
                  <Download className="w-3 h-3 text-red-700 shrink-0" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('annual_half')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'annual_half'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(lang, 'ዓመታዊ እና ግማሽ ዓመት (H1 & H2)', 'Annual & Half-Year (H1 & H2)')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quarters')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'quarters'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(lang, 'የ4ቱ ሩብ ዓመታት ሽንሽን (Q1–Q4)', '4 Quarters Breakdown (Q1–Q4)')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('execution')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'execution'
                  ? 'bg-[#0f2922] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(lang, 'የክንውን ሪፖርት (ከዕቅድ የተዘጋጀ)', 'Execution Report (From Plan)')}
            </button>
            {mode === 'zone' && (
              <button
                type="button"
                onClick={() => setActiveTab('fellowships_feed')}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'fellowships_feed'
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {t(
                    lang,
                    `የሕብረቶች ዕቅድ እና ክንውን (${plans.filter((p) => p.scopeType === 'fellowship').length})`,
                    `Fellowships Plans & Executions (${plans.filter((p) => p.scopeType === 'fellowship').length})`
                  )}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && docItems.length > 0 && activeTab === 'quarters' && (
              <button
                type="button"
                onClick={handleAutoSplitAllRows}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>{t(lang, 'ሁሉንም በ4ቱ ሩብ ዓመታት ሸንሽን', 'Auto-Split All to Q1–Q4')}</span>
              </button>
            )}
            {canDelete && primaryDoc && (
              <button
                type="button"
                onClick={() => setConfirmDeleteDocId(primaryDoc.id)}
                className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'ዕቅዱን ሰርዝ', 'Delete Document')}</span>
              </button>
            )}
          </div>
        </div>

        {busyMessage && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
            {busyMessage}
          </div>
        )}

        {notice && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
              notice.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {notice.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}
      </div>

      {/* TAB 4: ZONE LIVE FEED OF ALL FELLOWSHIPS PLANS & EXECUTIONS */}
      {mode === 'zone' && activeTab === 'fellowships_feed' ? (
        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t(
                  lang,
                  'ከሁሉም ሕብረቶች ቀጥታ የደረሱ የዕቅድ እና የክንውን ሪፖርቶች',
                  'Live Plans & Execution Reports Received Directly from Fellowships'
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  lang,
                  `አጠቃላይ የሕብረቶች ዕቅድ: ${formatNumber(fellowshipPlansTotals.annualP)} · ክንውን: ${formatNumber(fellowshipPlansTotals.annualA)} (${fellowshipPlansTotals.ratePct})`,
                  `Combined Fellowships Planned: ${formatNumber(fellowshipPlansTotals.annualP)} · Executed: ${formatNumber(fellowshipPlansTotals.annualA)} (${fellowshipPlansTotals.ratePct})`
                )}
              </p>
            </div>
            <select
              value={feedFellowshipFilter}
              onChange={(e) => setFeedFellowshipFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
            >
              <option value="all">{t(lang, 'ሁሉም ሕብረቶች', 'All Fellowships')}</option>
              {fellowships.map((f) => (
                <option key={f.id} value={f.id}>
                  {txData(f.name, lang)}
                </option>
              ))}
            </select>
          </div>

          {fellowshipPlans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              {t(
                lang,
                'እስካሁን ከሕብረቶች የገባ ዕቅድ ወይም ክንውን የለም። ሕብረቶች በገጻቸው ላይ ዕቅድ ወይም ክንውን ሲሞሉ ወይም ሲጭኑ በቀጥታ እዚህ ይደርሳል።',
                'No fellowship plans or execution reports submitted yet. Any plan uploaded or entered by a fellowship appears here live.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3">
                      {t(lang, 'ሕብረት', 'Fellowship')}
                    </th>
                    <th className="text-left font-semibold px-4 py-3">
                      {t(lang, 'የዕቅድ ርዕስ / ምንጭ', 'Title / Source')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, 'ዓመት', 'Year')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, 'ተግባራት', 'Items')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, '1ኛ ግማሽ (ዕ/ክ)', 'H1 (P/A)')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, '2ኛ ግማሽ (ዕ/ክ)', 'H2 (P/A)')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, 'ዓመታዊ ዕቅድ', 'Annual Plan')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">
                      {t(lang, 'ዓመታዊ ክንውን', 'Annual Exec')}
                    </th>
                    <th className="text-right font-semibold px-3 py-3">%</th>
                    <th className="text-right font-semibold px-4 py-3">
                      {t(lang, 'እርምጃ / አውርድ', 'Actions / Download')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fellowshipPlans.map((fp) => {
                    const felName =
                      fellowships.find((f) => f.id === fp.fellowshipId)?.name ||
                      fp.fellowshipId ||
                      '-';
                    const sum = computeDocumentTotals(fp.items);
                    return (
                      <tr key={fp.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {txData(felName, lang)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">{fp.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatSourceLabel(fp.sourceFormat)}
                            {fp.sourceFileName ? ` · ${fp.sourceFileName}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-num text-slate-700">{fp.year}</td>
                        <td className="px-3 py-3 text-right font-num text-slate-700">
                          {fp.items.length}
                        </td>
                        <td className="px-3 py-3 text-right font-num text-slate-700">
                          {formatNumber(sum.h1P)} / {formatNumber(sum.h1A)}
                        </td>
                        <td className="px-3 py-3 text-right font-num text-slate-700">
                          {formatNumber(sum.h2P)} / {formatNumber(sum.h2A)}
                        </td>
                        <td className="px-3 py-3 text-right font-num font-bold text-slate-900">
                          {formatNumber(sum.annualP)}
                        </td>
                        <td className="px-3 py-3 text-right font-num font-bold text-emerald-800">
                          {formatNumber(sum.annualA)}
                        </td>
                        <td className="px-3 py-3 text-right font-num font-semibold text-slate-900">
                          {sum.ratePct}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedFelPlanId(fp.id);
                                setActiveTab('execution');
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                            >
                              {t(lang, 'ክፈት / አርም', 'Open / Edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport('excel', fp, txData(felName, lang))}
                              className="min-h-[32px] px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                            >
                              XLSX
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport('word', fp, txData(felName, lang))}
                              className="min-h-[32px] px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-blue-800 hover:bg-blue-50"
                            >
                              DOCX
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport('pdf', fp, txData(felName, lang))}
                              className="min-h-[32px] px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-red-800 hover:bg-red-50"
                            >
                              PDF
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDocId(fp.id)}
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                                title={t(lang, 'ሰርዝ', 'Delete')}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : docItems.length === 0 ? (
        /* Empty State */
        <div className="p-10 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-700">
            {t(
              lang,
              `ለ${txData(selectedYear, lang)} ዓ/ም እስካሁን የተመዘገበ ዕቅድ የለም።`,
              `No plan items recorded for ${txData(selectedYear, lang)} yet.`
            )}
          </div>
          <p className="text-xs text-slate-500 max-w-xl mx-auto">
            {t(
              lang,
              'አዲስ ዕቅድ በእጅ ያስገቡ ወይም Excel / Word / PDF ፋይል ይጫኑ — ስርዓቱ በዓመት፣ በግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት ሸንሽኖ የክንውን ሪፖርቱን በራስ-ሰር ያዘጋጃል።',
              'Add plan items manually or upload an Excel, Word (.docx), or PDF file — the system will automatically split targets into Annual, Half-Year, and Q1–Q4 and initialize your Execution Report.'
            )}
          </p>
          {canEdit && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={openAddItemModal}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#0f2922] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163b31]"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'የመጀመሪያውን ዕቅድ ጨምር', 'Add First Plan Item')}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerUpload('plan')}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Upload className="w-4 h-4 text-emerald-800" />
                <span>{t(lang, 'ፋይል ጫን (Excel / Word / PDF)', 'Upload Excel / Word / PDF')}</span>
              </button>
            </div>
          )}
        </div>
      ) : activeTab === 'annual_half' ? (
        /* TAB 1: ANNUAL & HALF-YEAR BREAKDOWN */
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3 w-14">
                  {t(lang, 'ተ.ቁ', 'No.')}
                </th>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'የዕቅድ ተግባር', 'Planned Activity')}
                </th>
                <th className="text-left font-semibold px-3 py-3">
                  {t(lang, 'መለኪያ', 'Unit')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, '1ኛ ግማሽ ዓመት ዕቅድ', '1st Half Plan (H1)')}
                </th>
                <th className="text-right font-semibold px-3 py-3">
                  {t(lang, '2ኛ ግማሽ ዓመት ዕቅድ', '2nd Half Plan (H2)')}
                </th>
                <th className="text-right font-bold px-4 py-3 bg-emerald-50/70 text-emerald-950">
                  {t(lang, 'ዓመታዊ ዕቅድ', 'Annual Plan')}
                </th>
                <th className="text-right font-semibold px-4 py-3">
                  {t(lang, 'ዓመታዊ ክንውን (%)', 'Annual Exec (%)')}
                </th>
                {canEdit && (
                  <th className="text-right font-semibold px-4 py-3">
                    {t(lang, 'እርምጃ', 'Actions')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docItems.map((item, idx) => {
                const s = computeItemSummary(item);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-num text-slate-500">{item.code || idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.activityTitle}</div>
                      {item.category && (
                        <div className="text-[11px] text-slate-500">{item.category}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{item.unit || '-'}</td>
                    <td className="px-3 py-3 text-right font-num font-semibold text-slate-800">
                      {formatNumber(s.h1P)}
                    </td>
                    <td className="px-3 py-3 text-right font-num font-semibold text-slate-800">
                      {formatNumber(s.h2P)}
                    </td>
                    <td className="px-4 py-3 text-right font-num font-bold bg-emerald-50/40 text-emerald-950">
                      {formatNumber(s.annualP)}
                    </td>
                    <td className="px-4 py-3 text-right font-num text-slate-700">
                      <strong>{formatNumber(s.annualA)}</strong>{' '}
                      <span className="text-emerald-800">({s.ratePct})</span>
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            className="p-1.5 rounded text-slate-500 hover:text-emerald-800 hover:bg-slate-100"
                            title={t(lang, 'አርም', 'Edit')}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50"
                              title={t(lang, 'ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold">
                <td className="px-4 py-3" colSpan={3}>
                  {t(lang, 'ጠቅላላ ድምር', 'Total')}
                </td>
                <td className="px-3 py-3 text-right font-num">{formatNumber(docTotals.h1P)}</td>
                <td className="px-3 py-3 text-right font-num">{formatNumber(docTotals.h2P)}</td>
                <td className="px-4 py-3 text-right font-num text-amber-300 font-bold">
                  {formatNumber(docTotals.annualP)}
                </td>
                <td className="px-4 py-3 text-right font-num">
                  {formatNumber(docTotals.annualA)} ({docTotals.ratePct})
                </td>
                {canEdit && <td className="px-4 py-3"></td>}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : activeTab === 'quarters' ? (
        /* TAB 2: ALL 4 QUARTERS BREAKDOWN (Q1, Q2, H1, Q3, Q4, H2, ANNUAL) */
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">
                  {t(lang, 'የዕቅድ ተግባር', 'Planned Activity')}
                </th>
                <th className="text-right font-semibold px-2.5 py-3">{t(lang, '1ኛ ሩብ (Q1)', 'Q1')}</th>
                <th className="text-right font-semibold px-2.5 py-3">{t(lang, '2ኛ ሩብ (Q2)', 'Q2')}</th>
                <th className="text-right font-semibold px-2.5 py-3 bg-slate-100/80">
                  {t(lang, '1ኛ ግማሽ', '1st Half')}
                </th>
                <th className="text-right font-semibold px-2.5 py-3">{t(lang, '3ኛ ሩብ (Q3)', 'Q3')}</th>
                <th className="text-right font-semibold px-2.5 py-3">{t(lang, '4ኛ ሩብ (Q4)', 'Q4')}</th>
                <th className="text-right font-semibold px-2.5 py-3 bg-slate-100/80">
                  {t(lang, '2ኛ ግማሽ', '2nd Half')}
                </th>
                <th className="text-right font-bold px-4 py-3 bg-emerald-50 text-emerald-950">
                  {t(lang, 'ዓመታዊ ድምር', 'Annual')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-num">
              {docItems.map((item) => {
                const s = computeItemSummary(item);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-sans font-semibold text-slate-900 min-w-[210px]">
                      {item.activityTitle}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {canEdit ? (
                        <input
                          type="number"
                          min={0}
                          value={item.quarters.Q1.planned}
                          onChange={(e) => handleUpdateQuarterPlanned(item.id, 'Q1', e.target.value)}
                          className="w-20 min-h-[34px] rounded border border-slate-200 px-2 text-right font-num focus:border-emerald-700 focus:outline-none"
                        />
                      ) : (
                        formatNumber(s.q1P)
                      )}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {canEdit ? (
                        <input
                          type="number"
                          min={0}
                          value={item.quarters.Q2.planned}
                          onChange={(e) => handleUpdateQuarterPlanned(item.id, 'Q2', e.target.value)}
                          className="w-20 min-h-[34px] rounded border border-slate-200 px-2 text-right font-num focus:border-emerald-700 focus:outline-none"
                        />
                      ) : (
                        formatNumber(s.q2P)
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold bg-slate-50 text-slate-900">
                      {formatNumber(s.h1P)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {canEdit ? (
                        <input
                          type="number"
                          min={0}
                          value={item.quarters.Q3.planned}
                          onChange={(e) => handleUpdateQuarterPlanned(item.id, 'Q3', e.target.value)}
                          className="w-20 min-h-[34px] rounded border border-slate-200 px-2 text-right font-num focus:border-emerald-700 focus:outline-none"
                        />
                      ) : (
                        formatNumber(s.q3P)
                      )}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {canEdit ? (
                        <input
                          type="number"
                          min={0}
                          value={item.quarters.Q4.planned}
                          onChange={(e) => handleUpdateQuarterPlanned(item.id, 'Q4', e.target.value)}
                          className="w-20 min-h-[34px] rounded border border-slate-200 px-2 text-right font-num focus:border-emerald-700 focus:outline-none"
                        />
                      ) : (
                        formatNumber(s.q4P)
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold bg-slate-50 text-slate-900">
                      {formatNumber(s.h2P)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold bg-emerald-50/60 text-emerald-950">
                      {formatNumber(s.annualP)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2922] text-white font-semibold font-num">
                <td className="px-4 py-3 font-sans">{t(lang, 'ጠቅላላ ድምር', 'Total')}</td>
                <td className="px-2.5 py-3 text-right">{formatNumber(docTotals.q1P)}</td>
                <td className="px-2.5 py-3 text-right">{formatNumber(docTotals.q2P)}</td>
                <td className="px-2.5 py-3 text-right bg-white/10">{formatNumber(docTotals.h1P)}</td>
                <td className="px-2.5 py-3 text-right">{formatNumber(docTotals.q3P)}</td>
                <td className="px-2.5 py-3 text-right">{formatNumber(docTotals.q4P)}</td>
                <td className="px-2.5 py-3 text-right bg-white/10">{formatNumber(docTotals.h2P)}</td>
                <td className="px-4 py-3 text-right text-amber-300 font-bold">
                  {formatNumber(docTotals.annualP)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        /* TAB 3: EXECUTION REPORT AUTOMATICALLY PREPARED FROM PLAN */
        <div className="space-y-3">
          <div className="px-5 pt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              {t(
                lang,
                'ይህ የክንውን ሪፖርት ከተሞላው ዕቅድ ላይ በቀጥታ የተዘጋጀ ነው። የሩብ ዓመት ክንውኖችን በቀጥታ መሙላት ወይም ማስተካከል ይችላሉ።',
                'Execution Report automatically generated from the active Plan. Edit quarterly actuals inline below.'
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['ALL', t(lang, 'ሁሉም (ዓመታዊ)', 'All (Annual)')],
                  ['H1', t(lang, '1ኛ ግማሽ', '1st Half')],
                  ['H2', t(lang, '2ኛ ግማሽ', '2nd Half')],
                  ['Q1', 'Q1'],
                  ['Q2', 'Q2'],
                  ['Q3', 'Q3'],
                  ['Q4', 'Q4'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setExecQuarterFilter(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                    execQuarterFilter === id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-3 min-w-[200px]">
                    {t(lang, 'ተግባር (ከዕቅድ የተወሰደ)', 'Activity (From Plan)')}
                  </th>
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H1' || execQuarterFilter === 'Q1') && (
                    <th className="text-right font-semibold px-2.5 py-3">
                      {t(lang, 'Q1 ዕቅድ / ክንውን', 'Q1 Plan / Exec')}
                    </th>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H1' || execQuarterFilter === 'Q2') && (
                    <th className="text-right font-semibold px-2.5 py-3">
                      {t(lang, 'Q2 ዕቅድ / ክንውን', 'Q2 Plan / Exec')}
                    </th>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H2' || execQuarterFilter === 'Q3') && (
                    <th className="text-right font-semibold px-2.5 py-3">
                      {t(lang, 'Q3 ዕቅድ / ክንውን', 'Q3 Plan / Exec')}
                    </th>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H2' || execQuarterFilter === 'Q4') && (
                    <th className="text-right font-semibold px-2.5 py-3">
                      {t(lang, 'Q4 ዕቅድ / ክንውን', 'Q4 Plan / Exec')}
                    </th>
                  )}
                  <th className="text-right font-semibold px-3 py-3 bg-slate-100/80">
                    {execQuarterFilter === 'H1'
                      ? t(lang, '1ኛ ግማሽ ዕ/ክ', 'H1 P/A')
                      : execQuarterFilter === 'H2'
                        ? t(lang, '2ኛ ግማሽ ዕ/ክ', 'H2 P/A')
                        : t(lang, 'ዓመታዊ ዕ/ክ', 'Annual P/A')}
                  </th>
                  <th className="text-right font-bold px-4 py-3 bg-emerald-50 text-emerald-950">
                    {t(lang, 'አፈጻጸም %', 'Achieved %')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-num">
                {docItems.map((item) => {
                  const s = computeItemSummary(item);
                  const visibleQuarters: QuarterKey[] =
                    execQuarterFilter === 'Q1' ||
                    execQuarterFilter === 'Q2' ||
                    execQuarterFilter === 'Q3' ||
                    execQuarterFilter === 'Q4'
                      ? [execQuarterFilter]
                      : execQuarterFilter === 'H1'
                        ? ['Q1', 'Q2']
                        : execQuarterFilter === 'H2'
                          ? ['Q3', 'Q4']
                          : QUARTERS;

                  const periodPlan =
                    execQuarterFilter === 'H1'
                      ? s.h1P
                      : execQuarterFilter === 'H2'
                        ? s.h2P
                        : execQuarterFilter === 'ALL'
                          ? s.annualP
                          : item.quarters[execQuarterFilter].planned;

                  const periodExec =
                    execQuarterFilter === 'H1'
                      ? s.h1A
                      : execQuarterFilter === 'H2'
                        ? s.h2A
                        : execQuarterFilter === 'ALL'
                          ? s.annualA
                          : item.quarters[execQuarterFilter].actual;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-sans">
                        <div className="font-semibold text-slate-900">{item.activityTitle}</div>
                        {item.unit && (
                          <div className="text-[11px] text-slate-500">{item.unit}</div>
                        )}
                      </td>
                      {visibleQuarters.map((q) => (
                        <td key={q} className="px-2.5 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <span className="text-[11px] text-slate-500">
                              {formatNumber(item.quarters[q].planned)} /
                            </span>
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                value={item.quarters[q].actual}
                                onChange={(e) =>
                                  handleUpdateQuarterActual(item.id, q, e.target.value)
                                }
                                aria-label={`${item.activityTitle} ${q}`}
                                className="w-18 min-h-[34px] rounded border border-emerald-700/30 bg-white px-2 text-right font-num font-semibold text-slate-900 focus:border-emerald-800 focus:outline-none"
                              />
                            ) : (
                              <span className="font-bold text-slate-900">
                                {formatNumber(item.quarters[q].actual)}
                              </span>
                            )}
                          </div>
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-right bg-slate-50 whitespace-nowrap">
                        <span className="text-slate-600">{formatNumber(periodPlan)}</span>
                        <span className="mx-1 text-slate-400">/</span>
                        <strong className="text-emerald-800">{formatNumber(periodExec)}</strong>
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold bg-emerald-50/50 text-emerald-950">
                        {pct(periodExec, periodPlan)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#0f2922] text-white font-semibold font-num">
                  <td className="px-4 py-3 font-sans">{t(lang, 'ጠቅላላ ድምር', 'Total')}</td>
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H1' || execQuarterFilter === 'Q1') && (
                    <td className="px-2.5 py-3 text-right">
                      {formatNumber(docTotals.q1P)} / {formatNumber(docTotals.q1A)}
                    </td>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H1' || execQuarterFilter === 'Q2') && (
                    <td className="px-2.5 py-3 text-right">
                      {formatNumber(docTotals.q2P)} / {formatNumber(docTotals.q2A)}
                    </td>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H2' || execQuarterFilter === 'Q3') && (
                    <td className="px-2.5 py-3 text-right">
                      {formatNumber(docTotals.q3P)} / {formatNumber(docTotals.q3A)}
                    </td>
                  )}
                  {(execQuarterFilter === 'ALL' || execQuarterFilter === 'H2' || execQuarterFilter === 'Q4') && (
                    <td className="px-2.5 py-3 text-right">
                      {formatNumber(docTotals.q4P)} / {formatNumber(docTotals.q4A)}
                    </td>
                  )}
                  <td className="px-3 py-3 text-right bg-white/10">
                    {formatNumber(docTotals.annualP)} / {formatNumber(docTotals.annualA)}
                  </td>
                  <td className="px-4 py-3 text-right text-amber-300 font-bold">
                    {docTotals.ratePct}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Plan Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingItemId
                  ? t(lang, 'የዕቅድ ተግባር አርም', 'Edit Plan Activity')
                  : t(lang, 'አዲስ የዕቅድ ተግባር ጨምር', 'Add New Plan Activity')}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'የዕቅድ ተግባር', 'Planned Activity')}
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.activityTitle}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, activityTitle: e.target.value })
                  }
                  placeholder={t(
                    lang,
                    'ለምሳሌ፡ አዲስ የተከላ ጣቢያዎች መክፈት',
                    'e.g. Open new church planting stations'
                  )}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ዘርፍ / ክፍል', 'Sector / Category')}
                  </label>
                  <input
                    type="text"
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    placeholder={t(lang, 'ወንጌል / ተከላ', 'Gospel / Planting')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'መለኪያ', 'Unit')}
                  </label>
                  <input
                    type="text"
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    placeholder={t(lang, 'ሰዎች / ጣቢያ', 'People / Station')}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'ዓመታዊ ዕቅድ', 'Annual Target')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={itemForm.annualTarget}
                    onChange={(e) => handleAnnualInputChange(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm font-num font-bold"
                  />
                </div>
              </div>

              {/* Automatic Half-Year & 4-Quarter Preview / Override */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {t(
                      lang,
                      'በግማሽ ዓመት እና በ4ቱ ሩብ ዓመታት ራስ-ሰር ሽንሽን',
                      'Automatic Half-Year & Quarterly Breakdown'
                    )}
                  </span>
                  <span className="font-num text-[11px] font-bold text-emerald-800">
                    H1: {itemForm.q1P + itemForm.q2P} · H2: {itemForm.q3P + itemForm.q4P}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['q1P', 'Q1'],
                      ['q2P', 'Q2'],
                      ['q3P', 'Q3'],
                      ['q4P', 'Q4'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={itemForm[field]}
                        onChange={(e) => {
                          const v = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                          setItemForm((prev) => {
                            const updated = { ...prev, [field]: v, customQuarters: true };
                            return {
                              ...updated,
                              annualTarget:
                                updated.q1P + updated.q2P + updated.q3P + updated.q4P,
                            };
                          });
                        }}
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-right text-xs font-num"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {t(lang, 'ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-lg bg-[#0f2922] text-xs font-semibold text-white hover:bg-[#163b31]"
                >
                  {t(lang, 'ዕቅዱን እና ክንውኑን አስቀምጥ', 'Save Plan & Init Execution')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Plan Document Confirmation */}
      {confirmDeleteDocId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {t(lang, 'ይህን የዕቅድ እና ክንውን ሰነድ ይሰረዝ?', 'Delete this Plan & Execution document?')}
            </h3>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                'ይህን ሰነድ ከመዝገብ ላይ ሙሉ በሙሉ ያስወግደዋል።',
                'This will permanently remove the plan and execution items.'
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDocId(null)}
                className="min-h-[38px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t(lang, 'ተመለስ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePlan(confirmDeleteDocId);
                  if (inspectedFelPlanId === confirmDeleteDocId) {
                    setInspectedFelPlanId(null);
                  }
                  setConfirmDeleteDocId(null);
                }}
                className="min-h-[38px] px-4 rounded-lg bg-red-700 text-xs font-semibold text-white"
              >
                {t(lang, 'አዎ፣ ሰርዝ', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Interactive Excel Column Mapping & Preview Modal */}
      {excelPreviewState && (
        <ExcelImportPreviewModal
          isOpen={Boolean(excelPreviewState)}
          fileName={excelPreviewState.fileName}
          importKind={excelPreviewState.importKind}
          sheets={excelPreviewState.sheets}
          initialSheetIndex={excelPreviewState.initialSheetIndex}
          hasExistingItems={Boolean(primaryDoc && primaryDoc.items.length > 0)}
          onClose={() => setExcelPreviewState(null)}
          onConfirmImport={(items, saveMode) => {
            const { importKind: kind, fileName } = excelPreviewState;
            setExcelPreviewState(null);
            applyImportedItems(items, kind, 'excel', fileName, saveMode);
          }}
        />
      )}
    </section>
  );
};
