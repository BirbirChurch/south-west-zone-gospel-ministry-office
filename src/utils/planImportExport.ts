import * as XLSX from 'xlsx';
import * as mammoth from 'mammoth';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  MissionPlanDocument,
  PlanLineItem,
  PlanQuarterValues,
  QuarterKey,
} from '../types/mission';
import type { AppLanguage } from '../i18n/LanguageContext';
import { formatNumber, pct } from './calculations';

if (typeof pdfWorkerUrl === 'string') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export type PlanExportMode = 'plan' | 'execution' | 'combined';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function splitAnnualIntoQuarters(annualTarget: number): Record<QuarterKey, number> {
  const safe = Math.max(0, Math.round(Number.isFinite(annualTarget) ? annualTarget : 0));
  const base = Math.floor(safe / 4);
  const rem = safe % 4;
  return {
    Q1: base + (rem >= 1 ? 1 : 0),
    Q2: base + (rem >= 2 ? 1 : 0),
    Q3: base + (rem >= 3 ? 1 : 0),
    Q4: base,
  };
}

export function buildPlanLineItem(params: {
  id?: string;
  code?: string;
  activityTitle: string;
  category?: string;
  unit?: string;
  annualTarget?: number;
  quarterPlans?: Partial<Record<QuarterKey, number>>;
  quarterActuals?: Partial<Record<QuarterKey, number>>;
}): PlanLineItem {
  const qp = params.quarterPlans;
  const hasExplicitQuarters =
    qp &&
    (qp.Q1 !== undefined || qp.Q2 !== undefined || qp.Q3 !== undefined || qp.Q4 !== undefined) &&
    (Number(qp.Q1 || 0) + Number(qp.Q2 || 0) + Number(qp.Q3 || 0) + Number(qp.Q4 || 0) > 0 ||
      (params.annualTarget ?? 0) === 0);

  const plannedByQuarter = hasExplicitQuarters
    ? {
        Q1: Math.max(0, Math.round(Number(qp?.Q1 || 0))),
        Q2: Math.max(0, Math.round(Number(qp?.Q2 || 0))),
        Q3: Math.max(0, Math.round(Number(qp?.Q3 || 0))),
        Q4: Math.max(0, Math.round(Number(qp?.Q4 || 0))),
      }
    : splitAnnualIntoQuarters(params.annualTarget ?? 0);

  const qa = params.quarterActuals;
  const actualByQuarter = {
    Q1: Math.max(0, Math.round(Number(qa?.Q1 || 0))),
    Q2: Math.max(0, Math.round(Number(qa?.Q2 || 0))),
    Q3: Math.max(0, Math.round(Number(qa?.Q3 || 0))),
    Q4: Math.max(0, Math.round(Number(qa?.Q4 || 0))),
  };

  const annualTarget =
    plannedByQuarter.Q1 + plannedByQuarter.Q2 + plannedByQuarter.Q3 + plannedByQuarter.Q4;

  const quarters: Record<QuarterKey, PlanQuarterValues> = {
    Q1: { planned: plannedByQuarter.Q1, actual: actualByQuarter.Q1 },
    Q2: { planned: plannedByQuarter.Q2, actual: actualByQuarter.Q2 },
    Q3: { planned: plannedByQuarter.Q3, actual: actualByQuarter.Q3 },
    Q4: { planned: plannedByQuarter.Q4, actual: actualByQuarter.Q4 },
  };

  return {
    id: params.id || `pi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    code: params.code?.trim() || undefined,
    activityTitle: params.activityTitle.trim(),
    category: params.category?.trim() || undefined,
    unit: params.unit?.trim() || undefined,
    annualTarget,
    quarters,
  };
}

export interface ComputedItemSummary {
  q1P: number;
  q2P: number;
  h1P: number;
  q3P: number;
  q4P: number;
  h2P: number;
  annualP: number;
  q1A: number;
  q2A: number;
  h1A: number;
  q3A: number;
  q4A: number;
  h2A: number;
  annualA: number;
  variance: number;
  ratePct: string;
}

export function computeItemSummary(item: PlanLineItem): ComputedItemSummary {
  const q1P = item.quarters.Q1?.planned || 0;
  const q2P = item.quarters.Q2?.planned || 0;
  const q3P = item.quarters.Q3?.planned || 0;
  const q4P = item.quarters.Q4?.planned || 0;
  const h1P = q1P + q2P;
  const h2P = q3P + q4P;
  const annualP = h1P + h2P;

  const q1A = item.quarters.Q1?.actual || 0;
  const q2A = item.quarters.Q2?.actual || 0;
  const q3A = item.quarters.Q3?.actual || 0;
  const q4A = item.quarters.Q4?.actual || 0;
  const h1A = q1A + q2A;
  const h2A = q3A + q4A;
  const annualA = h1A + h2A;

  return {
    q1P,
    q2P,
    h1P,
    q3P,
    q4P,
    h2P,
    annualP,
    q1A,
    q2A,
    h1A,
    q3A,
    q4A,
    h2A,
    annualA,
    variance: annualA - annualP,
    ratePct: pct(annualA, annualP),
  };
}

export function computeDocumentTotals(items: PlanLineItem[]): ComputedItemSummary {
  let q1P = 0,
    q2P = 0,
    q3P = 0,
    q4P = 0,
    q1A = 0,
    q2A = 0,
    q3A = 0,
    q4A = 0;

  for (const item of items) {
    const s = computeItemSummary(item);
    q1P += s.q1P;
    q2P += s.q2P;
    q3P += s.q3P;
    q4P += s.q4P;
    q1A += s.q1A;
    q2A += s.q2A;
    q3A += s.q3A;
    q4A += s.q4A;
  }

  const h1P = q1P + q2P;
  const h2P = q3P + q4P;
  const annualP = h1P + h2P;
  const h1A = q1A + q2A;
  const h2A = q3A + q4A;
  const annualA = h1A + h2A;

  return {
    q1P,
    q2P,
    h1P,
    q3P,
    q4P,
    h2P,
    annualP,
    q1A,
    q2A,
    h1A,
    q3A,
    q4A,
    h2A,
    annualA,
    variance: annualA - annualP,
    ratePct: pct(annualA, annualP),
  };
}

export function splitHalfIntoQuarters(halfTotal: number): [number, number] {
  const safe = Math.max(0, Math.round(Number.isFinite(halfTotal) ? halfTotal : 0));
  const first = Math.ceil(safe / 2);
  const second = safe - first;
  return [first, second];
}

export interface ExcelColumnMapping {
  codeIdx: number;
  titleIdx: number;
  categoryIdx: number;
  unitIdx: number;
  annualPlanIdx: number;
  h1PlanIdx: number;
  h2PlanIdx: number;
  q1PlanIdx: number;
  q2PlanIdx: number;
  q3PlanIdx: number;
  q4PlanIdx: number;
  annualActualIdx: number;
  h1ActualIdx: number;
  h2ActualIdx: number;
  q1ActualIdx: number;
  q2ActualIdx: number;
  q3ActualIdx: number;
  q4ActualIdx: number;
  notesIdx: number;
}

export interface ParsedExcelSheetPreview {
  sheetName: string;
  rawRows: string[][];
  headerRowIndex: number;
  dataStartIndex: number;
  columnLabels: string[];
  mapping: ExcelColumnMapping;
}

function geezToArabic(str: string): string {
  const geezMap: Record<string, number> = {
    '፩': 1, '፪': 2, '፫': 3, '፬': 4, '፭': 5, '፮': 6, '፯': 7, '፰': 8, '፱': 9,
    '፲': 10, '፳': 20, '፴': 30, '፵': 40, '፶': 50, '፷': 60, '፸': 70, '፹': 80, '፺': 90,
    '፻': 100,
  };
  if (!/[፩-፻]/.test(str)) return str;
  return str.replace(/[፩-፻]+/g, (token) => {
    let total = 0;
    let current = 0;
    for (const ch of token) {
      const val = geezMap[ch] || 0;
      if (val === 100) {
        total += (current || 1) * 100;
        current = 0;
      } else {
        current += val;
      }
    }
    return String(total + current);
  });
}

function parseNumericToken(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  if (typeof raw !== 'string') return null;
  const converted = geezToArabic(raw);
  const cleaned = converted.replace(/[,\s%ብርETBbirr]/gi, '').trim();
  if (!cleaned) return null;
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  // Support cells like "4 ጊዜ", "12 አጥቢያ", "85 % (በመቶ)"
  const embedded = converted.trim().match(/^(-?\d[\d,]*(?:\.\d+)?)\s*(?:[%a-zA-Z\u1200-\u137F].*)?$/);
  if (embedded) {
    const n = Number(embedded[1].replace(/,/g, ''));
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  return null;
}

function normalizeHeader(cell: string): string {
  return cell.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isSummaryOrHeaderRow(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return true;
  return /^(ጠቅላላ(\s*ድምር)?|ድምር|total|grand total|sum|subtotal|ተ\.?ቁ|no\.?|#)$/i.test(lower);
}

function isSubHeaderRow(row: string[]): boolean {
  const joined = row.map(normalizeHeader).filter(Boolean);
  if (joined.length < 2) return false;
  const hits = joined.filter((c) =>
    /^(ዕቅድ|ክንውን|target|plan|planned|actual|executed|q[1-4]|h[12]|[1-4]ኛ\s*ሩብ|[12]ኛ\s*(ግማሽ|መንፈቅ)|1st|2nd|3rd|4th|%|ልዩነት|variance)$/.test(
      c
    ) ||
    /(1ኛ\s*ሩብ|2ኛ\s*ሩብ|3ኛ\s*ሩብ|4ኛ\s*ሩብ|1ኛ\s*ግማሽ|2ኛ\s*ግማሽ|q1|q2|q3|q4|h1|h2|ዕቅድ|ክንውን|plan|actual)/i.test(
      c
    )
  ).length;
  return hits >= 2;
}

function emptyColumnMapping(): ExcelColumnMapping {
  return {
    codeIdx: -1,
    titleIdx: -1,
    categoryIdx: -1,
    unitIdx: -1,
    annualPlanIdx: -1,
    h1PlanIdx: -1,
    h2PlanIdx: -1,
    q1PlanIdx: -1,
    q2PlanIdx: -1,
    q3PlanIdx: -1,
    q4PlanIdx: -1,
    annualActualIdx: -1,
    h1ActualIdx: -1,
    h2ActualIdx: -1,
    q1ActualIdx: -1,
    q2ActualIdx: -1,
    q3ActualIdx: -1,
    q4ActualIdx: -1,
    notesIdx: -1,
  };
}

function detectTableColumns(
  headerRow: string[],
  subHeaderRow?: string[]
): { mapping: ExcelColumnMapping; score: number; usedSubHeader: boolean } | null {
  const maxCols = Math.max(headerRow.length, subHeaderRow?.length || 0);
  const useSub = Boolean(subHeaderRow && isSubHeaderRow(subHeaderRow));
  const combinedHeaders: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const top = String(headerRow[c] ?? '').trim();
    const sub = useSub ? String(subHeaderRow?.[c] ?? '').trim() : '';
    const merged = top && sub && top.toLowerCase() !== sub.toLowerCase() ? `${top} ${sub}` : top || sub;
    combinedHeaders.push(normalizeHeader(merged));
  }

  const m = emptyColumnMapping();
  let score = 0;

  combinedHeaders.forEach((h, idx) => {
    if (!h) return;

    if (m.codeIdx === -1 && /(^ተ\.?ቁ$|^ተቁ$|^no\.?$|^#$|^s\/n$|^code$|ተራ\s*ቁጥር)/.test(h)) {
      m.codeIdx = idx;
      score += 2;
      return;
    }

    if (
      m.titleIdx === -1 &&
      /(ተግባር|የዕቅድ\s*ዝርዝር|የሥራ\s*ዝርዝር|የስራ\s*ዝርዝር|ዋና\s*ዋና|የሚከናወኑ|ርዕስ|አርዕስት|መግለጫ|activity|task|description|item|objective|program|title|work|deliverable)/.test(
        h
      )
    ) {
      m.titleIdx = idx;
      score += 5;
      return;
    }

    if (m.categoryIdx === -1 && /(ዘርፍ|ክፍል|ምድብ|ዓላማ|category|sector|pillar|goal|department)/.test(h)) {
      m.categoryIdx = idx;
      score += 2;
      return;
    }

    if (m.unitIdx === -1 && /(መለኪያ|መለክያ|unit|uom|measure)/.test(h)) {
      m.unitIdx = idx;
      score += 2;
      return;
    }

    if (
      m.notesIdx === -1 &&
      /(ማስታወሻ|ምርመራ|አስተያየት|ኃላፊ|በጀት|note|notes|remark|remarks|comment|responsible)/.test(h)
    ) {
      m.notesIdx = idx;
      score += 1;
      return;
    }

    const isActualCol = /(ክንውን|አፈጻጸም|ውጤት|ተከናወነ|actual|executed|achieved|result)/.test(h);
    const isPlanCol = /(ዕቅድ|ዒላማ|ግብ|ብዛት|target|plan|planned|budget|goal|qty|quantity)/.test(h);

    // Quarterly detection (Q1-Q4 + Ethiopian months)
    if (/(q1|1ኛ\s*ሩብ|አንደኛ\s*ሩብ|1st\s*q|quarter\s*1|first\s*quarter|ሐምሌ.*መስከረም)/.test(h)) {
      if (isActualCol) {
        if (m.q1ActualIdx === -1) m.q1ActualIdx = idx;
      } else if (m.q1PlanIdx === -1) {
        m.q1PlanIdx = idx;
      }
      score += 3;
      return;
    }
    if (/(q2|2ኛ\s*ሩብ|ሁለተኛ\s*ሩብ|2nd\s*q|quarter\s*2|second\s*quarter|ጥቅምት.*ታ[ህኅ]ሳስ)/.test(h)) {
      if (isActualCol) {
        if (m.q2ActualIdx === -1) m.q2ActualIdx = idx;
      } else if (m.q2PlanIdx === -1) {
        m.q2PlanIdx = idx;
      }
      score += 3;
      return;
    }
    if (/(q3|3ኛ\s*ሩብ|ሶስተኛ\s*ሩብ|ሦስተኛ\s*ሩብ|3rd\s*q|quarter\s*3|third\s*quarter|ጥር.*መጋቢት)/.test(h)) {
      if (isActualCol) {
        if (m.q3ActualIdx === -1) m.q3ActualIdx = idx;
      } else if (m.q3PlanIdx === -1) {
        m.q3PlanIdx = idx;
      }
      score += 3;
      return;
    }
    if (/(q4|4ኛ\s*ሩብ|አራተኛ\s*ሩብ|4th\s*q|quarter\s*4|fourth\s*quarter|ሚያዝያ.*ሰኔ)/.test(h)) {
      if (isActualCol) {
        if (m.q4ActualIdx === -1) m.q4ActualIdx = idx;
      } else if (m.q4PlanIdx === -1) {
        m.q4PlanIdx = idx;
      }
      score += 3;
      return;
    }

    // Half-Year detection (H1 / H2)
    if (/(1ኛ\s*(ግማሽ|መንፈቅ)|የመጀመሪያ\s*(ግማሽ|መንፈቅ)|h1|1st\s*half|half\s*1|first\s*half|6\s*ወር)/.test(h)) {
      if (isActualCol) {
        if (m.h1ActualIdx === -1) m.h1ActualIdx = idx;
      } else if (m.h1PlanIdx === -1) {
        m.h1PlanIdx = idx;
      }
      score += 3;
      return;
    }
    if (/(2ኛ\s*(ግማሽ|መንፈቅ)|ሁለተኛ\s*(ግማሽ|መንፈቅ)|h2|2nd\s*half|half\s*2|second\s*half)/.test(h)) {
      if (isActualCol) {
        if (m.h2ActualIdx === -1) m.h2ActualIdx = idx;
      } else if (m.h2PlanIdx === -1) {
        m.h2PlanIdx = idx;
      }
      score += 3;
      return;
    }

    // Annual Plan / Annual Actual
    if (isActualCol && !/(%|percent|መቶ|ልዩነት|variance)/.test(h)) {
      if (m.annualActualIdx === -1) {
        m.annualActualIdx = idx;
        score += 3;
      }
      return;
    }
    if (
      (isPlanCol || /(የዓመቱ|ዓመታዊ|annual|yearly|total)/.test(h)) &&
      !/(%|percent|መቶ|ልዩነት|variance)/.test(h)
    ) {
      if (m.annualPlanIdx === -1) {
        m.annualPlanIdx = idx;
        score += 3;
      }
      return;
    }
  });

  const hasPlanOrActual =
    m.annualPlanIdx >= 0 ||
    m.h1PlanIdx >= 0 ||
    m.h2PlanIdx >= 0 ||
    m.q1PlanIdx >= 0 ||
    m.q2PlanIdx >= 0 ||
    m.q3PlanIdx >= 0 ||
    m.q4PlanIdx >= 0 ||
    m.annualActualIdx >= 0 ||
    m.h1ActualIdx >= 0 ||
    m.h2ActualIdx >= 0 ||
    m.q1ActualIdx >= 0 ||
    m.q2ActualIdx >= 0 ||
    m.q3ActualIdx >= 0 ||
    m.q4ActualIdx >= 0;

  if (m.titleIdx === -1 && !hasPlanOrActual) {
    return null;
  }

  if (m.titleIdx === -1) {
    m.titleIdx = m.codeIdx === 0 ? 1 : 0;
  }

  return { mapping: m, score, usedSubHeader: useSub };
}

function expandMergedWorksheetRows(sheet: XLSX.WorkSheet): string[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const totalRows = range.e.r - range.s.r + 1;
  const totalCols = range.e.c - range.s.c + 1;

  const grid: string[][] = Array.from({ length: totalRows }, () =>
    Array.from({ length: totalCols }, () => '')
  );

  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr];
      if (!cell) continue;
      const val = cell.w !== undefined ? String(cell.w) : cell.v !== undefined ? String(cell.v) : '';
      grid[r - range.s.r][c - range.s.c] = val.trim();
    }
  }

  const merges = sheet['!merges'] || [];
  for (const merge of merges) {
    const startR = merge.s.r - range.s.r;
    const endR = merge.e.r - range.s.r;
    const startC = merge.s.c - range.s.c;
    const endC = merge.e.c - range.s.c;
    if (startR < 0 || startC < 0 || startR >= totalRows || startC >= totalCols) continue;
    const topVal = grid[startR]?.[startC] || '';
    if (!topVal) continue;

    // Expand merged header banners horizontally & vertically in top 30 rows
    // and expand vertical category/text merges safely in first 3 columns
    const isTopHeaderArea = startR <= 30;
    const isVerticalTextColumn = startC <= 3 && startC === endC && parseNumericToken(topVal) === null;
    if (isTopHeaderArea || isVerticalTextColumn) {
      for (let rr = startR; rr <= Math.min(endR, totalRows - 1); rr++) {
        for (let cc = startC; cc <= Math.min(endC, totalCols - 1); cc++) {
          if (!grid[rr][cc]) {
            grid[rr][cc] = topVal;
          }
        }
      }
    }
  }

  // Filter completely empty rows
  return grid.filter((r) => r.some((cell) => cell.length > 0));
}

function buildColumnLabelsForRow(
  rows: string[][],
  headerRowIndex: number,
  useSubHeader: boolean,
  lang: AppLanguage
): string[] {
  const headerRow = rows[headerRowIndex] || [];
  const subRow = useSubHeader ? rows[headerRowIndex + 1] || [] : [];
  const colCount = Math.max(
    headerRow.length,
    subRow.length,
    ...rows.slice(headerRowIndex, headerRowIndex + 12).map((r) => r.length),
    1
  );
  const labels: string[] = [];
  for (let c = 0; c < colCount; c++) {
    const top = String(headerRow[c] ?? '').trim();
    const sub = String(subRow[c] ?? '').trim();
    const combined =
      top && sub && top.toLowerCase() !== sub.toLowerCase()
        ? `${top} — ${sub}`
        : top || sub;
    labels.push(combined || `${lang === 'en' ? 'Column' : 'ዓምድ'} ${c + 1}`);
  }
  return labels;
}

export function buildExcelSheetPreview(
  sheetName: string,
  rawRows: string[][],
  lang: AppLanguage,
  forcedHeaderRowIndex?: number
): ParsedExcelSheetPreview {
  if (rawRows.length === 0) {
    return {
      sheetName,
      rawRows: [],
      headerRowIndex: 0,
      dataStartIndex: 0,
      columnLabels: [],
      mapping: emptyColumnMapping(),
    };
  }

  let bestHeaderIdx = 0;
  let bestScore = -1;
  let bestMapping = emptyColumnMapping();
  let bestUseSub = false;

  if (typeof forcedHeaderRowIndex === 'number' && forcedHeaderRowIndex >= 0 && forcedHeaderRowIndex < rawRows.length) {
    bestHeaderIdx = forcedHeaderRowIndex;
    const det = detectTableColumns(rawRows[bestHeaderIdx], rawRows[bestHeaderIdx + 1]);
    if (det) {
      bestMapping = det.mapping;
      bestUseSub = det.usedSubHeader;
    } else {
      bestMapping.titleIdx = rawRows[bestHeaderIdx].length > 1 ? 1 : 0;
    }
  } else {
    const scanLimit = Math.min(30, rawRows.length);
    for (let i = 0; i < scanLimit; i++) {
      const det = detectTableColumns(rawRows[i], rawRows[i + 1]);
      if (det && det.score > bestScore) {
        bestScore = det.score;
        bestHeaderIdx = i;
        bestMapping = det.mapping;
        bestUseSub = det.usedSubHeader;
      }
    }
    if (bestScore < 0) {
      bestHeaderIdx = 0;
      bestMapping.titleIdx = rawRows[0].length > 1 && /^\d+\.?$/.test(rawRows[1]?.[0] || '') ? 1 : 0;
    }
  }

  const dataStartIndex = Math.min(
    rawRows.length,
    bestHeaderIdx + (bestUseSub ? 2 : 1)
  );
  const columnLabels = buildColumnLabelsForRow(rawRows, bestHeaderIdx, bestUseSub, lang);

  return {
    sheetName,
    rawRows,
    headerRowIndex: bestHeaderIdx,
    dataStartIndex,
    columnLabels,
    mapping: bestMapping,
  };
}

export function extractItemsFromExcelPreview(
  preview: ParsedExcelSheetPreview,
  mapping: ExcelColumnMapping,
  importKind: 'plan' | 'execution' | 'combined',
  splitMode: 'auto_split' | 'exact_quarters_or_q1' = 'auto_split'
): PlanLineItem[] {
  const rows = preview.rawRows;
  if (rows.length === 0 || mapping.titleIdx < 0) return [];

  const items: PlanLineItem[] = [];
  for (let rIdx = preview.dataStartIndex; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    const title = String(row[mapping.titleIdx] ?? '').trim();
    if (!title || isSummaryOrHeaderRow(title)) continue;
    if (/^(ዕቅድ|ክንውን|planned|actual|plan|executed|1ኛ\s*ሩብ|2ኛ\s*ሩብ|3ኛ\s*ሩብ|4ኛ\s*ሩብ|q1|q2|q3|q4)$/i.test(title)) {
      continue;
    }

    const code = mapping.codeIdx >= 0 ? String(row[mapping.codeIdx] ?? '').trim() : undefined;
    const category = mapping.categoryIdx >= 0 ? String(row[mapping.categoryIdx] ?? '').trim() : undefined;
    const unit = mapping.unitIdx >= 0 ? String(row[mapping.unitIdx] ?? '').trim() : undefined;
    const notes = mapping.notesIdx >= 0 ? String(row[mapping.notesIdx] ?? '').trim() : undefined;

    const getCellNum = (idx: number) => (idx >= 0 ? parseNumericToken(row[idx]) : null);

    // 1. Read explicit Quarter Plans
    const q1P = getCellNum(mapping.q1PlanIdx);
    const q2P = getCellNum(mapping.q2PlanIdx);
    const q3P = getCellNum(mapping.q3PlanIdx);
    const q4P = getCellNum(mapping.q4PlanIdx);
    const hasExplicitQPlans = q1P !== null || q2P !== null || q3P !== null || q4P !== null;

    // 2. Read explicit Half-Year Plans
    const h1P = getCellNum(mapping.h1PlanIdx);
    const h2P = getCellNum(mapping.h2PlanIdx);
    const hasExplicitHPlans = h1P !== null || h2P !== null;

    // 3. Read Annual Plan
    const annualP = getCellNum(mapping.annualPlanIdx);

    // 4. Read Quarter / Half / Annual Actuals
    const q1A = getCellNum(mapping.q1ActualIdx);
    const q2A = getCellNum(mapping.q2ActualIdx);
    const q3A = getCellNum(mapping.q3ActualIdx);
    const q4A = getCellNum(mapping.q4ActualIdx);
    const hasExplicitQActuals = q1A !== null || q2A !== null || q3A !== null || q4A !== null;

    const h1A = getCellNum(mapping.h1ActualIdx);
    const h2A = getCellNum(mapping.h2ActualIdx);
    const hasExplicitHActuals = h1A !== null || h2A !== null;
    const annualA = getCellNum(mapping.annualActualIdx);

    const quarterPlans: Partial<Record<QuarterKey, number>> = {};
    let resolvedAnnualTarget = annualP ?? 0;

    if (hasExplicitQPlans) {
      quarterPlans.Q1 = q1P ?? 0;
      quarterPlans.Q2 = q2P ?? 0;
      quarterPlans.Q3 = q3P ?? 0;
      quarterPlans.Q4 = q4P ?? 0;
    } else if (hasExplicitHPlans) {
      const [s1, s2] = splitHalfIntoQuarters(h1P ?? 0);
      const [s3, s4] = splitHalfIntoQuarters(h2P ?? 0);
      quarterPlans.Q1 = s1;
      quarterPlans.Q2 = s2;
      quarterPlans.Q3 = s3;
      quarterPlans.Q4 = s4;
    } else if (annualP !== null) {
      if (splitMode === 'exact_quarters_or_q1') {
        quarterPlans.Q1 = Math.max(0, annualP);
        quarterPlans.Q2 = 0;
        quarterPlans.Q3 = 0;
        quarterPlans.Q4 = 0;
      } else {
        Object.assign(quarterPlans, splitAnnualIntoQuarters(annualP));
      }
    }

    const quarterActuals: Partial<Record<QuarterKey, number>> = {};
    if (hasExplicitQActuals) {
      quarterActuals.Q1 = q1A ?? 0;
      quarterActuals.Q2 = q2A ?? 0;
      quarterActuals.Q3 = q3A ?? 0;
      quarterActuals.Q4 = q4A ?? 0;
    } else if (hasExplicitHActuals) {
      const [a1, a2] = splitHalfIntoQuarters(h1A ?? 0);
      const [a3, a4] = splitHalfIntoQuarters(h2A ?? 0);
      quarterActuals.Q1 = a1;
      quarterActuals.Q2 = a2;
      quarterActuals.Q3 = a3;
      quarterActuals.Q4 = a4;
    } else if (annualA !== null) {
      if (splitMode === 'exact_quarters_or_q1') {
        quarterActuals.Q1 = Math.max(0, annualA);
        quarterActuals.Q2 = 0;
        quarterActuals.Q3 = 0;
        quarterActuals.Q4 = 0;
      } else {
        Object.assign(quarterActuals, splitAnnualIntoQuarters(annualA));
      }
    }

    // Fallback when neither plan nor actual columns were mapped or populated on this row
    if (
      !hasExplicitQPlans &&
      !hasExplicitHPlans &&
      annualP === null &&
      !hasExplicitQActuals &&
      !hasExplicitHActuals &&
      annualA === null
    ) {
      const numericVals = row
        .map((cell, idx) =>
          idx === mapping.codeIdx || idx === mapping.titleIdx || idx === mapping.unitIdx || idx === mapping.categoryIdx || idx === mapping.notesIdx
            ? null
            : parseNumericToken(cell)
        )
        .filter((n): n is number => n !== null);
      if (numericVals.length > 0) {
        if (importKind === 'execution') {
          Object.assign(quarterActuals, splitAnnualIntoQuarters(numericVals[0]));
          resolvedAnnualTarget = numericVals[0];
        } else {
          resolvedAnnualTarget = numericVals[0];
          Object.assign(quarterPlans, splitAnnualIntoQuarters(numericVals[0]));
          if (numericVals.length >= 2) {
            Object.assign(quarterActuals, splitAnnualIntoQuarters(numericVals[1]));
          }
        }
      }
    }

    if (
      importKind === 'execution' &&
      !hasExplicitQActuals &&
      !hasExplicitHActuals &&
      annualA === null &&
      (hasExplicitQPlans || hasExplicitHPlans || annualP !== null)
    ) {
      // User uploaded an Execution workbook whose numeric column was detected as generic Target/Plan
      quarterActuals.Q1 = quarterPlans.Q1 ?? 0;
      quarterActuals.Q2 = quarterPlans.Q2 ?? 0;
      quarterActuals.Q3 = quarterPlans.Q3 ?? 0;
      quarterActuals.Q4 = quarterPlans.Q4 ?? 0;
    }

    const item = buildPlanLineItem({
      code: code || String(items.length + 1),
      activityTitle: title,
      category: category || undefined,
      unit: unit || undefined,
      annualTarget: resolvedAnnualTarget,
      quarterPlans: Object.keys(quarterPlans).length > 0 ? quarterPlans : undefined,
      quarterActuals: Object.keys(quarterActuals).length > 0 ? quarterActuals : undefined,
    });
    if (notes) {
      item.notes = notes;
    }
    items.push(item);
  }

  return items;
}

export async function inspectExcelWorkbook(
  file: File,
  lang: AppLanguage
): Promise<{
  sheets: ParsedExcelSheetPreview[];
  defaultSheetIndex: number;
}> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      lang === 'en'
        ? 'File size exceeds the 15 MB limit.'
        : 'የፋይሉ መጠን ከ15 ሜጋባይት መብለጥ የለበትም።'
    );
  }
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheets: ParsedExcelSheetPreview[] = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const expanded = expandMergedWorksheetRows(sheet);
    if (expanded.length === 0) continue;
    sheets.push(buildExcelSheetPreview(sheetName, expanded, lang));
  }

  if (sheets.length === 0) {
    throw new Error(
      lang === 'en'
        ? 'This Excel workbook is empty.'
        : 'የተጫነው የExcel ፋይል ባዶ ነው።'
    );
  }

  let defaultSheetIndex = 0;
  let maxRows = -1;
  sheets.forEach((s, idx) => {
    const count = extractItemsFromExcelPreview(s, s.mapping, 'combined').length;
    if (count > maxRows) {
      maxRows = count;
      defaultSheetIndex = idx;
    }
  });

  return { sheets, defaultSheetIndex };
}

export function downloadBlankPlanExcelTemplate(lang: AppLanguage) {
  const wb = XLSX.utils.book_new();
  const headers =
    lang === 'en'
      ? [
          ['No.', 'Category', 'Activity / Task', 'Unit', 'Q1 Plan', 'Q2 Plan', '1st Half Plan', 'Q3 Plan', 'Q4 Plan', '2nd Half Plan', 'Annual Plan', 'Q1 Exec', 'Q2 Exec', 'Q3 Exec', 'Q4 Exec', 'Notes'],
        ]
      : [
          ['ተ.ቁ', 'ዘርፍ', 'የዕቅድ ተግባር', 'መለኪያ', '1ኛ ሩብ ዕቅድ', '2ኛ ሩብ ዕቅድ', '1ኛ ግማሽ ዓመት', '3ኛ ሩብ ዕቅድ', '4ኛ ሩብ ዕቅድ', '2ኛ ግማሽ ዓመት', 'ዓመታዊ ዕቅድ', '1ኛ ሩብ ክንውን', '2ኛ ሩብ ክንውን', '3ኛ ሩብ ክንውን', '4ኛ ሩብ ክንውን', 'ማስታወሻ'],
        ];
  const ws = XLSX.utils.aoa_to_sheet(headers);
  ws['!cols'] = [
    { wch: 8 }, { wch: 18 }, { wch: 36 }, { wch: 12 },
    { wch: 13 }, { wch: 13 }, { wch: 15 },
    { wch: 13 }, { wch: 13 }, { wch: 15 },
    { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, lang === 'en' ? 'Plan_Template' : 'የዕቅድ_ቅጽ');
  XLSX.writeFile(wb, lang === 'en' ? 'mission_plan_template.xlsx' : 'የዕቅድ_ማዘጋጃ_ቅጽ.xlsx');
}

function parseRowsToPlanItems(
  rawRows: string[][],
  importKind: 'plan' | 'execution' | 'combined'
): PlanLineItem[] {
  const cleanRows = rawRows
    .map((r) => r.map((c) => String(c ?? '').trim()))
    .filter((r) => r.some((c) => c.length > 0));

  if (cleanRows.length === 0) return [];

  let bestDet: { mapping: ExcelColumnMapping; score: number; usedSubHeader: boolean; headerIdx: number } | null = null;
  for (let i = 0; i < Math.min(25, cleanRows.length); i++) {
    const detected = detectTableColumns(cleanRows[i], cleanRows[i + 1]);
    if (detected && (!bestDet || detected.score > bestDet.score)) {
      bestDet = { ...detected, headerIdx: i };
    }
  }

  if (bestDet) {
    const preview: ParsedExcelSheetPreview = {
      sheetName: 'Sheet1',
      rawRows: cleanRows,
      headerRowIndex: bestDet.headerIdx,
      dataStartIndex: bestDet.headerIdx + (bestDet.usedSubHeader ? 2 : 1),
      columnLabels: [],
      mapping: bestDet.mapping,
    };
    return extractItemsFromExcelPreview(preview, bestDet.mapping, importKind);
  }

  const items: PlanLineItem[] = [];

  // Fallback heuristic when document has no formal header row
  for (const row of cleanRows) {
    if (row.length === 1) {
      const fromLine = parseProseLineToItem(row[0], items.length + 1, importKind);
      if (fromLine) items.push(fromLine);
      continue;
    }

    let start = 0;
    let code: string | undefined;
    if (row[0] && /^\d+\.?$/.test(row[0])) {
      code = row[0].replace(/\.$/, '');
      start = 1;
    }
    const textCells: string[] = [];
    const numCells: number[] = [];
    for (let i = start; i < row.length; i++) {
      const n = parseNumericToken(row[i]);
      if (n !== null) {
        numCells.push(n);
      } else if (row[i]) {
        textCells.push(row[i]);
      }
    }
    const title = textCells[0] || '';
    if (!title || isSummaryOrHeaderRow(title)) continue;
    const unit = textCells.length > 1 ? textCells[textCells.length - 1] : undefined;

    if (numCells.length >= 4 && numCells.length <= 5) {
      const quarterPlans: Partial<Record<QuarterKey, number>> = {
        Q1: numCells[0],
        Q2: numCells[1],
        Q3: numCells[2],
        Q4: numCells[3],
      };
      items.push(
        buildPlanLineItem({
          code: code || String(items.length + 1),
          activityTitle: title,
          unit,
          quarterPlans: importKind === 'execution' ? undefined : quarterPlans,
          quarterActuals: importKind === 'execution' ? quarterPlans : undefined,
        })
      );
    } else {
      const firstNum = numCells[0] ?? 0;
      const secondNum = numCells[1];
      items.push(
        buildPlanLineItem({
          code: code || String(items.length + 1),
          activityTitle: title,
          unit,
          annualTarget: firstNum,
          quarterActuals:
            importKind === 'execution'
              ? splitAnnualIntoQuarters(firstNum)
              : secondNum !== undefined
                ? splitAnnualIntoQuarters(secondNum)
                : undefined,
        })
      );
    }
  }

  return items;
}

function parseProseLineToItem(
  line: string,
  seq: number,
  importKind: 'plan' | 'execution' | 'combined'
): PlanLineItem | null {
  const cleaned = line.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length < 3 || isSummaryOrHeaderRow(cleaned)) return null;

  if (/^(ቀን|ዓመት|ገጽ|page|date|year)\s*[:：]/i.test(cleaned)) return null;

  const withoutPrefix = cleaned.replace(/^(\d+)[.)]\s*/, '');
  const codeMatch = cleaned.match(/^(\d+)[.)]\s*/);
  const code = codeMatch ? codeMatch[1] : String(seq);

  const match = withoutPrefix.match(/^(.*?)\s*[-–:|]\s*([\d,]+)(?:\s*[-–:|]\s*([\d,]+))?\s*([^\d]*)$/);
  if (match) {
    const title = match[1].trim();
    const val1 = parseNumericToken(match[2]) ?? 0;
    const val2 = match[3] ? parseNumericToken(match[3]) : null;
    const unit = match[4]?.trim() || undefined;
    if (title.length >= 2) {
      return buildPlanLineItem({
        code,
        activityTitle: title,
        unit,
        annualTarget: val1,
        quarterActuals:
          importKind === 'execution'
            ? splitAnnualIntoQuarters(val1)
            : val2 !== null
              ? splitAnnualIntoQuarters(val2)
              : undefined,
      });
    }
  }

  const tailNum = withoutPrefix.match(/^(.*?\D)\s+([\d,]+)$/);
  if (tailNum) {
    const title = tailNum[1].trim();
    const val = parseNumericToken(tailNum[2]) ?? 0;
    if (title.length >= 3) {
      return buildPlanLineItem({
        code,
        activityTitle: title,
        annualTarget: val,
        quarterActuals: importKind === 'execution' ? splitAnnualIntoQuarters(val) : undefined,
      });
    }
  }

  return null;
}

export async function parseUploadedPlanFile(
  file: File,
  importKind: 'plan' | 'execution' | 'combined',
  lang: AppLanguage
): Promise<{
  items: PlanLineItem[];
  sourceFormat: 'excel' | 'word' | 'pdf';
}> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      lang === 'en'
        ? 'File size exceeds the 15 MB limit.'
        : 'የፋይሉ መጠን ከ15 ሜጋባይት መብለጥ የለበትም።'
    );
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const buffer = await file.arrayBuffer();

  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const { sheets, defaultSheetIndex } = await inspectExcelWorkbook(file, lang);
    const chosen = sheets[defaultSheetIndex];
    const items = extractItemsFromExcelPreview(chosen, chosen.mapping, importKind);
    if (items.length === 0) {
      throw new Error(
        lang === 'en'
          ? 'Could not find plan or execution rows in this Excel file. Please include activity names and numeric targets.'
          : 'በተጫነው የExcel ፋይል ውስጥ የዕቅድ ወይም የክንውን መረጃ አልተገኘም። እባክዎ የተግባር ስም እና ቁጥራዊ ዒላማ ያካተተ ፋይል ይጫኑ።'
      );
    }
    return { items, sourceFormat: 'excel' };
  }

  if (ext === 'docx' || ext === 'doc') {
    let htmlContent = '';
    if (ext === 'docx') {
      const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
      htmlContent = result.value || '';
    } else {
      // Check if .doc is actually HTML/XML Word export; legacy binary OLE .doc is rejected cleanly
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buffer.slice(0, 4096));
      if (!/<html|<table|<body|<w:document/i.test(decoded)) {
        throw new Error(
          lang === 'en'
            ? 'Legacy binary .doc files cannot be parsed directly. Please save as .docx in Microsoft Word and upload again.'
            : 'የድሮው .doc ፎርማት በቀጥታ ስለማይነበብ እባክዎ በWord ውስጥ እንደ .docx አድርገው ያስቀምጡና እንደገና ይጫኑ።'
        );
      }
      htmlContent = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    }

    const doc = new DOMParser().parseFromString(htmlContent, 'text/html');
    const tableRows: string[][] = [];
    doc.querySelectorAll('table tr').forEach((tr) => {
      const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
        (cell.textContent || '').replace(/\s+/g, ' ').trim()
      );
      if (cells.some(Boolean)) tableRows.push(cells);
    });

    let parsed = parseRowsToPlanItems(tableRows, importKind);
    if (parsed.length === 0) {
      const proseRows: string[][] = [];
      doc.querySelectorAll('p, li').forEach((el) => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) proseRows.push([text]);
      });
      parsed = parseRowsToPlanItems(proseRows, importKind);
    }

    if (parsed.length === 0) {
      throw new Error(
        lang === 'en'
          ? 'Could not detect structured plan items in this Word document. Use a table or lines like "1. Activity name - 12".'
          : 'በWord ሰነዱ ውስጥ የዕቅድ/ክንውን መረጃ ማግኘት አልተቻለም። ሰንጠረዥ ወይም "1. የዕቅድ ተግባር - 12" የመሰሉ መስመሮችን ይጠቀሙ።'
      );
    }
    return { items: parsed, sourceFormat: 'word' };
  }

  if (ext === 'pdf') {
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    const extractedRows: string[][] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      type PositionedToken = { x: number; y: number; str: string };
      const tokens: PositionedToken[] = [];

      for (const rawItem of textContent.items) {
        if (!('str' in rawItem) || typeof rawItem.str !== 'string') continue;
        const text = rawItem.str.trim();
        if (!text) continue;
        const transform = Array.isArray(rawItem.transform) ? rawItem.transform : [1, 0, 0, 1, 0, 0];
        tokens.push({
          x: Number(transform[4] || 0),
          y: Number(transform[5] || 0),
          str: text,
        });
      }

      // Group tokens by row Y coordinate (tolerance ~6pt)
      tokens.sort((a, b) => b.y - a.y || a.x - b.x);
      const lineGroups: PositionedToken[][] = [];
      for (const tok of tokens) {
        const lastGroup = lineGroups[lineGroups.length - 1];
        if (!lastGroup || Math.abs(lastGroup[0].y - tok.y) > 6) {
          lineGroups.push([tok]);
        } else {
          lastGroup.push(tok);
        }
      }

      for (const grp of lineGroups) {
        grp.sort((a, b) => a.x - b.x);
        const cells: string[] = [];
        let currentCell = grp[0].str;
        let prevEndX = grp[0].x + grp[0].str.length * 4.5;

        for (let i = 1; i < grp.length; i++) {
          const tok = grp[i];
          if (tok.x - prevEndX > 16) {
            cells.push(currentCell.trim());
            currentCell = tok.str;
          } else {
            currentCell += ` ${tok.str}`;
          }
          prevEndX = tok.x + tok.str.length * 4.5;
        }
        if (currentCell.trim()) {
          cells.push(currentCell.trim());
        }
        if (cells.length > 0) {
          extractedRows.push(cells);
        }
      }
    }

    const parsed = parseRowsToPlanItems(extractedRows, importKind);
    if (parsed.length === 0) {
      throw new Error(
        lang === 'en'
          ? 'Could not extract structured plan rows from this PDF. Ensure the PDF contains selectable text (not a scanned image).'
          : 'ከPDF ሰነዱ ውስጥ የዕቅድ/ክንውን ሰንጠረዥ ማውጣት አልተቻለም። PDF ፋይሉ ጽሑፍ ያለው (Scanned image ያልሆነ) መሆኑን ያረጋግጡ።'
      );
    }
    return { items: parsed, sourceFormat: 'pdf' };
  }

  throw new Error(
    lang === 'en'
      ? 'Unsupported file format. Please upload Excel (.xlsx/.xls/.csv), Word (.docx), or PDF (.pdf).'
      : 'ያልተደገፈ የፋይል ዓይነት ነው። እባክዎ Excel (.xlsx/.xls/.csv), Word (.docx), ወይም PDF (.pdf) ይጫኑ።'
  );
}

function getExportTitlePrefix(mode: PlanExportMode, lang: AppLanguage): string {
  if (mode === 'plan') {
    return lang === 'en' ? 'Annual, Half-Year & Quarterly Plan' : 'ዓመታዊ፣ ግማሽ ዓመት እና ሩብ ዓመት ዕቅድ';
  }
  if (mode === 'execution') {
    return lang === 'en' ? 'Execution Report' : 'የክንውን ሪፖርት';
  }
  return lang === 'en' ? 'Plan vs Execution Report' : 'የዕቅድ እና ክንውን ንጽጽር ሪፖርት';
}

export function exportPlanToExcel(
  doc: MissionPlanDocument,
  scopeLabel: string,
  mode: PlanExportMode,
  lang: AppLanguage
) {
  const wb = XLSX.utils.book_new();
  const totals = computeDocumentTotals(doc.items);
  const titleLine = `${doc.title} — ${scopeLabel} (${doc.year})`;

  // Sheet 1: Annual & Half-Year Summary
  const s1Rows: Array<Array<string | number>> = [
    [titleLine],
    [getExportTitlePrefix(mode, lang), `${lang === 'en' ? 'Updated' : 'የተሻሻለበት'}: ${doc.updatedAt.slice(0, 10)}`],
    [],
    mode === 'plan'
      ? [
          lang === 'en' ? 'No.' : 'ተ.ቁ',
          lang === 'en' ? 'Activity / Task' : 'የዕቅድ ተግባር',
          lang === 'en' ? 'Category' : 'ዘርፍ',
          lang === 'en' ? 'Unit' : 'መለኪያ',
          lang === 'en' ? '1st Half (H1)' : '1ኛ ግማሽ ዓመት',
          lang === 'en' ? '2nd Half (H2)' : '2ኛ ግማሽ ዓመት',
          lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ',
        ]
      : mode === 'execution'
        ? [
            lang === 'en' ? 'No.' : 'ተ.ቁ',
            lang === 'en' ? 'Activity / Task' : 'የክንውን ተግባር',
            lang === 'en' ? 'Category' : 'ዘርፍ',
            lang === 'en' ? 'Unit' : 'መለኪያ',
            lang === 'en' ? '1st Half Exec' : '1ኛ ግማሽ ክንውን',
            lang === 'en' ? '2nd Half Exec' : '2ኛ ግማሽ ክንውን',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
            lang === 'en' ? 'Achievement %' : 'አፈጻጸም %',
          ]
        : [
            lang === 'en' ? 'No.' : 'ተ.ቁ',
            lang === 'en' ? 'Activity / Task' : 'የዕቅድ እና ክንውን ተግባር',
            lang === 'en' ? 'Unit' : 'መለኪያ',
            lang === 'en' ? 'H1 Plan' : '1ኛ ግማሽ ዕቅድ',
            lang === 'en' ? 'H1 Exec' : '1ኛ ግማሽ ክንውን',
            lang === 'en' ? 'H2 Plan' : '2ኛ ግማሽ ዕቅድ',
            lang === 'en' ? 'H2 Exec' : '2ኛ ግማሽ ክንውን',
            lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
            lang === 'en' ? 'Variance' : 'ልዩነት',
            lang === 'en' ? 'Achievement %' : 'አፈጻጸም %',
          ],
  ];

  doc.items.forEach((item, idx) => {
    const s = computeItemSummary(item);
    if (mode === 'plan') {
      s1Rows.push([
        item.code || idx + 1,
        item.activityTitle,
        item.category || '-',
        item.unit || '-',
        s.h1P,
        s.h2P,
        s.annualP,
      ]);
    } else if (mode === 'execution') {
      s1Rows.push([
        item.code || idx + 1,
        item.activityTitle,
        item.category || '-',
        item.unit || '-',
        s.h1A,
        s.h2A,
        s.annualA,
        s.ratePct,
      ]);
    } else {
      s1Rows.push([
        item.code || idx + 1,
        item.activityTitle,
        item.unit || '-',
        s.h1P,
        s.h1A,
        s.h2P,
        s.h2A,
        s.annualP,
        s.annualA,
        s.variance,
        s.ratePct,
      ]);
    }
  });

  if (mode === 'plan') {
    s1Rows.push(['', lang === 'en' ? 'Total' : 'ጠቅላላ ድምር', '', '', totals.h1P, totals.h2P, totals.annualP]);
  } else if (mode === 'execution') {
    s1Rows.push(['', lang === 'en' ? 'Total' : 'ጠቅላላ ድምር', '', '', totals.h1A, totals.h2A, totals.annualA, totals.ratePct]);
  } else {
    s1Rows.push([
      '',
      lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
      '',
      totals.h1P,
      totals.h1A,
      totals.h2P,
      totals.h2A,
      totals.annualP,
      totals.annualA,
      totals.variance,
      totals.ratePct,
    ]);
  }

  const ws1 = XLSX.utils.aoa_to_sheet(s1Rows);
  XLSX.utils.book_append_sheet(wb, ws1, lang === 'en' ? 'Annual_&_HalfYear' : 'ዓመታዊ_እና_ግማሽ_ዓመት');

  // Sheet 2: Quarterly Q1-Q4 Breakdown
  const s2Rows: Array<Array<string | number>> = [
    [titleLine],
    [lang === 'en' ? 'All 4 Quarters Breakdown (Q1-Q4)' : 'የአራቱም ሩብ ዓመታት ዝርዝር (Q1-Q4)'],
    [],
    mode === 'plan'
      ? [
          lang === 'en' ? 'No.' : 'ተ.ቁ',
          lang === 'en' ? 'Activity / Task' : 'የዕቅድ ተግባር',
          lang === 'en' ? 'Q1' : '1ኛ ሩብ',
          lang === 'en' ? 'Q2' : '2ኛ ሩብ',
          lang === 'en' ? '1st Half' : '1ኛ ግማሽ',
          lang === 'en' ? 'Q3' : '3ኛ ሩብ',
          lang === 'en' ? 'Q4' : '4ኛ ሩብ',
          lang === 'en' ? '2nd Half' : '2ኛ ግማሽ',
          lang === 'en' ? 'Annual' : 'ዓመታዊ',
        ]
      : mode === 'execution'
        ? [
            lang === 'en' ? 'No.' : 'ተ.ቁ',
            lang === 'en' ? 'Activity / Task' : 'የክንውን ተግባር',
            lang === 'en' ? 'Q1 Exec' : '1ኛ ሩብ ክንውን',
            lang === 'en' ? 'Q2 Exec' : '2ኛ ሩብ ክንውን',
            lang === 'en' ? '1st Half Exec' : '1ኛ ግማሽ ክንውን',
            lang === 'en' ? 'Q3 Exec' : '3ኛ ሩብ ክንውን',
            lang === 'en' ? 'Q4 Exec' : '4ኛ ሩብ ክንውን',
            lang === 'en' ? '2nd Half Exec' : '2ኛ ግማሽ ክንውን',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
          ]
        : [
            lang === 'en' ? 'No.' : 'ተ.ቁ',
            lang === 'en' ? 'Activity / Task' : 'ተግባር',
            'Q1 Plan',
            'Q1 Exec',
            'Q2 Plan',
            'Q2 Exec',
            'Q3 Plan',
            'Q3 Exec',
            'Q4 Plan',
            'Q4 Exec',
            lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
            '%',
          ],
  ];

  doc.items.forEach((item, idx) => {
    const s = computeItemSummary(item);
    if (mode === 'plan') {
      s2Rows.push([item.code || idx + 1, item.activityTitle, s.q1P, s.q2P, s.h1P, s.q3P, s.q4P, s.h2P, s.annualP]);
    } else if (mode === 'execution') {
      s2Rows.push([item.code || idx + 1, item.activityTitle, s.q1A, s.q2A, s.h1A, s.q3A, s.q4A, s.h2A, s.annualA]);
    } else {
      s2Rows.push([
        item.code || idx + 1,
        item.activityTitle,
        s.q1P,
        s.q1A,
        s.q2P,
        s.q2A,
        s.q3P,
        s.q3A,
        s.q4P,
        s.q4A,
        s.annualP,
        s.annualA,
        s.ratePct,
      ]);
    }
  });

  if (mode === 'plan') {
    s2Rows.push(['', lang === 'en' ? 'Total' : 'ድምር', totals.q1P, totals.q2P, totals.h1P, totals.q3P, totals.q4P, totals.h2P, totals.annualP]);
  } else if (mode === 'execution') {
    s2Rows.push(['', lang === 'en' ? 'Total' : 'ድምር', totals.q1A, totals.q2A, totals.h1A, totals.q3A, totals.q4A, totals.h2A, totals.annualA]);
  } else {
    s2Rows.push([
      '',
      lang === 'en' ? 'Total' : 'ድምር',
      totals.q1P,
      totals.q1A,
      totals.q2P,
      totals.q2A,
      totals.q3P,
      totals.q3A,
      totals.q4P,
      totals.q4A,
      totals.annualP,
      totals.annualA,
      totals.ratePct,
    ]);
  }

  const ws2 = XLSX.utils.aoa_to_sheet(s2Rows);
  XLSX.utils.book_append_sheet(wb, ws2, lang === 'en' ? 'Quarterly_Q1_Q4' : 'የ4ቱ_ሩብ_ዓመታት');

  const safeSlug = doc.year.replace(/[^\w\u1200-\u137F-]+/g, '_');
  XLSX.writeFile(wb, `mission_${mode}_${safeSlug}.xlsx`);
}

function makeDocxCell(
  text: string,
  opts?: { bold?: boolean; header?: boolean; alignRight?: boolean; totalRow?: boolean }
): TableCell {
  const fill = opts?.header ? '0F2922' : opts?.totalRow ? 'E2E8F0' : undefined;
  const color = opts?.header ? 'FFFFFF' : '0F172A';
  return new TableCell({
    shading: fill ? { type: ShadingType.CLEAR, fill } : undefined,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    },
    children: [
      new Paragraph({
        alignment: opts?.alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: opts?.bold || opts?.header || opts?.totalRow,
            color,
            size: 18,
            font: 'Noto Sans Ethiopic',
          }),
        ],
      }),
    ],
  });
}

export async function exportPlanToWord(
  doc: MissionPlanDocument,
  scopeLabel: string,
  mode: PlanExportMode,
  lang: AppLanguage
) {
  const totals = computeDocumentTotals(doc.items);
  const subtitle = getExportTitlePrefix(mode, lang);

  const headers =
    mode === 'plan'
      ? [
          lang === 'en' ? '#' : 'ተ.ቁ',
          lang === 'en' ? 'Activity' : 'ተግባር',
          'Q1',
          'Q2',
          lang === 'en' ? 'H1' : '1ኛ ግማሽ',
          'Q3',
          'Q4',
          lang === 'en' ? 'H2' : '2ኛ ግማሽ',
          lang === 'en' ? 'Annual' : 'ዓመታዊ',
        ]
      : mode === 'execution'
        ? [
            lang === 'en' ? '#' : 'ተ.ቁ',
            lang === 'en' ? 'Activity' : 'ተግባር',
            lang === 'en' ? 'Q1 Exec' : '1ኛ ሩብ',
            lang === 'en' ? 'Q2 Exec' : '2ኛ ሩብ',
            lang === 'en' ? 'H1 Exec' : '1ኛ ግማሽ',
            lang === 'en' ? 'Q3 Exec' : '3ኛ ሩብ',
            lang === 'en' ? 'Q4 Exec' : '4ኛ ሩብ',
            lang === 'en' ? 'H2 Exec' : '2ኛ ግማሽ',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
            '%',
          ]
        : [
            lang === 'en' ? '#' : 'ተ.ቁ',
            lang === 'en' ? 'Activity' : 'ተግባር',
            lang === 'en' ? 'Q1 (P/A)' : 'Q1 (ዕ/ክ)',
            lang === 'en' ? 'Q2 (P/A)' : 'Q2 (ዕ/ክ)',
            lang === 'en' ? 'H1 (P/A)' : '1ኛ ግማሽ',
            lang === 'en' ? 'Q3 (P/A)' : 'Q3 (ዕ/ክ)',
            lang === 'en' ? 'Q4 (P/A)' : 'Q4 (ዕ/ክ)',
            lang === 'en' ? 'H2 (P/A)' : '2ኛ ግማሽ',
            lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ',
            lang === 'en' ? 'Annual Exec' : 'ዓመታዊ ክንውን',
            '%',
          ];

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: headers.map((h, i) => makeDocxCell(h, { header: true, alignRight: i >= 2 })),
    }),
  ];

  doc.items.forEach((item, idx) => {
    const s = computeItemSummary(item);
    const vals =
      mode === 'plan'
        ? [
            item.code || String(idx + 1),
            item.activityTitle,
            formatNumber(s.q1P),
            formatNumber(s.q2P),
            formatNumber(s.h1P),
            formatNumber(s.q3P),
            formatNumber(s.q4P),
            formatNumber(s.h2P),
            formatNumber(s.annualP),
          ]
        : mode === 'execution'
          ? [
              item.code || String(idx + 1),
              item.activityTitle,
              formatNumber(s.q1A),
              formatNumber(s.q2A),
              formatNumber(s.h1A),
              formatNumber(s.q3A),
              formatNumber(s.q4A),
              formatNumber(s.h2A),
              formatNumber(s.annualA),
              s.ratePct,
            ]
          : [
              item.code || String(idx + 1),
              item.activityTitle,
              `${s.q1P}/${s.q1A}`,
              `${s.q2P}/${s.q2A}`,
              `${s.h1P}/${s.h1A}`,
              `${s.q3P}/${s.q3A}`,
              `${s.q4P}/${s.q4A}`,
              `${s.h2P}/${s.h2A}`,
              formatNumber(s.annualP),
              formatNumber(s.annualA),
              s.ratePct,
            ];

    rows.push(
      new TableRow({
        children: vals.map((v, i) =>
          makeDocxCell(v, { alignRight: i >= 2, bold: i === vals.length - 1 })
        ),
      })
    );
  });

  const totalVals =
    mode === 'plan'
      ? [
          '',
          lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
          formatNumber(totals.q1P),
          formatNumber(totals.q2P),
          formatNumber(totals.h1P),
          formatNumber(totals.q3P),
          formatNumber(totals.q4P),
          formatNumber(totals.h2P),
          formatNumber(totals.annualP),
        ]
      : mode === 'execution'
        ? [
            '',
            lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
            formatNumber(totals.q1A),
            formatNumber(totals.q2A),
            formatNumber(totals.h1A),
            formatNumber(totals.q3A),
            formatNumber(totals.q4A),
            formatNumber(totals.h2A),
            formatNumber(totals.annualA),
            totals.ratePct,
          ]
        : [
            '',
            lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
            `${totals.q1P}/${totals.q1A}`,
            `${totals.q2P}/${totals.q2A}`,
            `${totals.h1P}/${totals.h1A}`,
            `${totals.q3P}/${totals.q3A}`,
            `${totals.q4P}/${totals.q4A}`,
            `${totals.h2P}/${totals.h2A}`,
            formatNumber(totals.annualP),
            formatNumber(totals.annualA),
            totals.ratePct,
          ];

  rows.push(
    new TableRow({
      children: totalVals.map((v, i) => makeDocxCell(v, { totalRow: true, alignRight: i >= 2 })),
    })
  );

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
          },
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: `${doc.title} — ${scopeLabel}`,
                bold: true,
                size: 28,
                font: 'Noto Sans Ethiopic',
                color: '0F2922',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `${subtitle} · ${lang === 'en' ? 'Year' : 'ዓመት'}: ${doc.year} · ${lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ'}: ${formatNumber(totals.annualP)} · ${lang === 'en' ? 'Executed' : 'ክንውን'}: ${formatNumber(totals.annualA)} (${totals.ratePct})`,
                size: 20,
                font: 'Noto Sans Ethiopic',
                color: '475569',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mission_${mode}_${doc.year}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

// High-DPI Canvas-to-PDF renderer guarantees crisp Ethiopic Amharic + numeric/English glyphs
export async function exportPlanToPdf(
  doc: MissionPlanDocument,
  scopeLabel: string,
  mode: PlanExportMode,
  lang: AppLanguage
) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const W = 2240;
  const H = 1584;
  const MARGIN = 72;
  const TABLE_W = W - MARGIN * 2;
  const ROW_H = 54;
  const HEADER_H = 62;
  const totals = computeDocumentTotals(doc.items);
  const subtitle = getExportTitlePrefix(mode, lang);
  const fontBody = `'Noto Sans Ethiopic', 'Plus Jakarta Sans', sans-serif`;
  const fontMono = `'JetBrains Mono', 'Noto Sans Ethiopic', monospace`;

  const colDefs =
    mode === 'plan'
      ? [
          { label: lang === 'en' ? '#' : 'ተ.ቁ', w: 80, align: 'left' as const },
          { label: lang === 'en' ? 'Activity / Task' : 'የዕቅድ ተግባር', w: 690, align: 'left' as const },
          { label: 'Q1', w: 170, align: 'right' as const },
          { label: 'Q2', w: 170, align: 'right' as const },
          { label: lang === 'en' ? '1st Half' : '1ኛ ግማሽ', w: 185, align: 'right' as const },
          { label: 'Q3', w: 170, align: 'right' as const },
          { label: 'Q4', w: 170, align: 'right' as const },
          { label: lang === 'en' ? '2nd Half' : '2ኛ ግማሽ', w: 185, align: 'right' as const },
          { label: lang === 'en' ? 'Annual' : 'ዓመታዊ', w: TABLE_W - 1820, align: 'right' as const },
        ]
      : mode === 'execution'
        ? [
            { label: lang === 'en' ? '#' : 'ተ.ቁ', w: 80, align: 'left' as const },
            { label: lang === 'en' ? 'Activity / Task' : 'የክንውን ተግባር', w: 600, align: 'left' as const },
            { label: 'Q1', w: 155, align: 'right' as const },
            { label: 'Q2', w: 155, align: 'right' as const },
            { label: lang === 'en' ? '1st Half' : '1ኛ ግማሽ', w: 175, align: 'right' as const },
            { label: 'Q3', w: 155, align: 'right' as const },
            { label: 'Q4', w: 155, align: 'right' as const },
            { label: lang === 'en' ? '2nd Half' : '2ኛ ግማሽ', w: 175, align: 'right' as const },
            { label: lang === 'en' ? 'Annual' : 'ዓመታዊ', w: 195, align: 'right' as const },
            { label: '%', w: TABLE_W - 1845, align: 'right' as const },
          ]
        : [
            { label: lang === 'en' ? '#' : 'ተ.ቁ', w: 70, align: 'left' as const },
            { label: lang === 'en' ? 'Activity / Task' : 'ተግባር', w: 500, align: 'left' as const },
            { label: 'Q1(ዕ/ክ)', w: 155, align: 'right' as const },
            { label: 'Q2(ዕ/ክ)', w: 155, align: 'right' as const },
            { label: lang === 'en' ? 'H1(P/A)' : '1ኛ ግማሽ', w: 175, align: 'right' as const },
            { label: 'Q3(ዕ/ክ)', w: 155, align: 'right' as const },
            { label: 'Q4(ዕ/ክ)', w: 155, align: 'right' as const },
            { label: lang === 'en' ? 'H2(P/A)' : '2ኛ ግማሽ', w: 175, align: 'right' as const },
            { label: lang === 'en' ? 'Plan' : 'ዕቅድ', w: 185, align: 'right' as const },
            { label: lang === 'en' ? 'Exec' : 'ክንውን', w: 185, align: 'right' as const },
            { label: '%', w: TABLE_W - 1910, align: 'right' as const },
          ];

  const allRows: Array<{ cells: string[]; isTotal?: boolean }> = doc.items.map((item, idx) => {
    const s = computeItemSummary(item);
    if (mode === 'plan') {
      return {
        cells: [
          item.code || String(idx + 1),
          item.activityTitle,
          formatNumber(s.q1P),
          formatNumber(s.q2P),
          formatNumber(s.h1P),
          formatNumber(s.q3P),
          formatNumber(s.q4P),
          formatNumber(s.h2P),
          formatNumber(s.annualP),
        ],
      };
    }
    if (mode === 'execution') {
      return {
        cells: [
          item.code || String(idx + 1),
          item.activityTitle,
          formatNumber(s.q1A),
          formatNumber(s.q2A),
          formatNumber(s.h1A),
          formatNumber(s.q3A),
          formatNumber(s.q4A),
          formatNumber(s.h2A),
          formatNumber(s.annualA),
          s.ratePct,
        ],
      };
    }
    return {
      cells: [
        item.code || String(idx + 1),
        item.activityTitle,
        `${s.q1P}/${s.q1A}`,
        `${s.q2P}/${s.q2A}`,
        `${s.h1P}/${s.h1A}`,
        `${s.q3P}/${s.q3A}`,
        `${s.q4P}/${s.q4A}`,
        `${s.h2P}/${s.h2A}`,
        formatNumber(s.annualP),
        formatNumber(s.annualA),
        s.ratePct,
      ],
    };
  });

  allRows.push({
    isTotal: true,
    cells:
      mode === 'plan'
        ? [
            '',
            lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
            formatNumber(totals.q1P),
            formatNumber(totals.q2P),
            formatNumber(totals.h1P),
            formatNumber(totals.q3P),
            formatNumber(totals.q4P),
            formatNumber(totals.h2P),
            formatNumber(totals.annualP),
          ]
        : mode === 'execution'
          ? [
              '',
              lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
              formatNumber(totals.q1A),
              formatNumber(totals.q2A),
              formatNumber(totals.h1A),
              formatNumber(totals.q3A),
              formatNumber(totals.q4A),
              formatNumber(totals.h2A),
              formatNumber(totals.annualA),
              totals.ratePct,
            ]
          : [
              '',
              lang === 'en' ? 'Total' : 'ጠቅላላ ድምር',
              `${totals.q1P}/${totals.q1A}`,
              `${totals.q2P}/${totals.q2A}`,
              `${totals.h1P}/${totals.h1A}`,
              `${totals.q3P}/${totals.q3A}`,
              `${totals.q4P}/${totals.q4A}`,
              `${totals.h2P}/${totals.h2A}`,
              formatNumber(totals.annualP),
              formatNumber(totals.annualA),
              totals.ratePct,
            ],
  });

  const rowsPerPageFirst = Math.floor((H - 380) / ROW_H);
  const rowsPerPageRest = Math.floor((H - 280) / ROW_H);
  const pages: Array<typeof allRows> = [];
  let cursor = 0;
  while (cursor < allRows.length) {
    const cap = pages.length === 0 ? rowsPerPageFirst : rowsPerPageRest;
    pages.push(allRows.slice(cursor, cursor + Math.max(1, cap)));
    cursor += Math.max(1, cap);
  }
  if (pages.length === 0) pages.push([]);

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidthPt = pdf.internal.pageSize.getWidth();
  const pageHeightPt = pdf.internal.pageSize.getHeight();

  pages.forEach((pageRows, pageIdx) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top Institutional Header Band
    ctx.fillStyle = '#0F2922';
    ctx.fillRect(MARGIN, 56, TABLE_W, pageIdx === 0 ? 140 : 96);

    ctx.fillStyle = '#FCD34D';
    ctx.font = `600 24px ${fontBody}`;
    ctx.fillText(
      lang === 'en'
        ? 'Southwest Zone Kale Heywet Church Mission Department'
        : 'ደቡብ ምዕራብ ቀጠና ቃለ ሕይወት ቤተክርስቲያን ሚሽን ክፍል',
      MARGIN + 32,
      102
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 32px ${fontBody}`;
    ctx.fillText(`${doc.title} · ${scopeLabel}`, MARGIN + 32, 148);

    let y = pageIdx === 0 ? 236 : 192;

    if (pageIdx === 0) {
      ctx.fillStyle = '#334155';
      ctx.font = `600 24px ${fontBody}`;
      ctx.fillText(
        `${subtitle}   |   ${lang === 'en' ? 'Year' : 'ዓመት'}: ${doc.year}   |   ${lang === 'en' ? 'Annual Plan' : 'ዓመታዊ ዕቅድ'}: ${formatNumber(totals.annualP)}   |   ${lang === 'en' ? 'Executed' : 'ክንውን'}: ${formatNumber(totals.annualA)} (${totals.ratePct})`,
        MARGIN,
        y
      );
      y += 38;
    }

    // Draw Table Header
    ctx.fillStyle = '#0F2922';
    ctx.fillRect(MARGIN, y, TABLE_W, HEADER_H);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${fontBody}`;
    let cx = MARGIN;
    for (const col of colDefs) {
      const tx = col.align === 'right' ? cx + col.w - 14 : cx + 14;
      ctx.textAlign = col.align;
      ctx.fillText(col.label, tx, y + 39);
      cx += col.w;
    }
    ctx.textAlign = 'left';
    y += HEADER_H;

    // Draw Rows
    pageRows.forEach((row, rIdx) => {
      if (row.isTotal) {
        ctx.fillStyle = '#0F2922';
        ctx.fillRect(MARGIN, y, TABLE_W, ROW_H);
      } else {
        ctx.fillStyle = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        ctx.fillRect(MARGIN, y, TABLE_W, ROW_H);
      }

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(MARGIN, y, TABLE_W, ROW_H);

      let rx = MARGIN;
      row.cells.forEach((cellVal, cIdx) => {
        const col = colDefs[cIdx];
        ctx.fillStyle = row.isTotal ? '#FFFFFF' : '#0F172A';
        ctx.font = `${cIdx >= 2 ? '600 20px ' + fontMono : '600 20px ' + fontBody}`;
        ctx.textAlign = col.align;
        const maxChars = Math.max(6, Math.floor((col.w - 22) / 11));
        const clipped =
          cellVal.length > maxChars ? `${cellVal.slice(0, maxChars - 1)}…` : cellVal;
        const drawX = col.align === 'right' ? rx + col.w - 14 : rx + 14;
        ctx.fillText(clipped, drawX, y + 35);
        rx += col.w;
      });
      ctx.textAlign = 'left';
      y += ROW_H;
    });

    // Footer
    ctx.fillStyle = '#64748B';
    ctx.font = `500 18px ${fontBody}`;
    ctx.fillText(
      `${lang === 'en' ? 'Page' : 'ገጽ'} ${pageIdx + 1} / ${pages.length}  ·  ${new Date().toISOString().slice(0, 10)}`,
      MARGIN,
      H - 42
    );

    const imgData = canvas.toDataURL('image/png');
    if (pageIdx > 0) pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidthPt, pageHeightPt);
  });

  pdf.save(`mission_${mode}_${doc.year}.pdf`);
}
