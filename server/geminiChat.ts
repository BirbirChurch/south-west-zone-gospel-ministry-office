import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import type {
  AuthSession,
  MissionStoreData,
  Missionary,
  NavSection,
  PlantingStation,
  QuarterKey,
} from '../src/types/mission.ts';
import {
  CHARTER_MOTTO,
  DEPLOYMENT_AND_FIVE_YEAR_PLAN,
  EXPENSE_GUIDELINES,
  GLOBAL_MISSION_AFRICA,
  GLOBAL_MISSION_ASIA,
  INCOME_GUIDELINES,
  LOCAL_COMMITTEE_STRUCTURE,
  OFFICIAL_FELLOWSHIP_DEPLOYMENTS,
  THEOLOGICAL_FOUNDATION,
  UNITY_EXHORTATION,
  ZONE_DEPLOYMENT_TOTALS,
} from '../src/data/ministryCharterData.ts';

export type ChatRolePreset = 'strategy' | 'finance' | 'quick';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface ChatContextInput {
  activeSection?: NavSection;
  selectedYear?: string;
  focusedFellowshipId?: string | null;
  focusedMissionaryId?: string | null;
  lang?: 'am' | 'en';
}

export interface ChatExecutionResult {
  reply: string;
  model: string;
  rolePreset: ChatRolePreset;
}

function getStationQuarter(s: PlantingStation): QuarterKey {
  if (
    s.startedQuarter === 'Q1' ||
    s.startedQuarter === 'Q2' ||
    s.startedQuarter === 'Q3' ||
    s.startedQuarter === 'Q4'
  ) {
    return s.startedQuarter;
  }
  return 'Q1';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveModelAndThinking(rolePreset: ChatRolePreset): {
  model: string;
  thinkingLevel: ThinkingLevel;
} {
  switch (rolePreset) {
    case 'quick':
      return {
        model: 'gemini-3.1-flash-lite',
        thinkingLevel: ThinkingLevel.MINIMAL,
      };
    case 'finance':
      return {
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.MEDIUM,
      };
    case 'strategy':
    default:
      return {
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.HIGH,
      };
  }
}

function scopeDataForSession(
  rawData: MissionStoreData,
  session: AuthSession
): MissionStoreData {
  const safePlans = Array.isArray(rawData.plans) ? rawData.plans : [];
  if (session.role === 'super_admin' || !session.fellowshipId) {
    return { ...rawData, plans: safePlans };
  }
  const fId = session.fellowshipId;
  const fellowships = rawData.fellowships.filter((f) => f.id === fId);
  const missionaries = rawData.missionaries.filter((m) => m.sendingFellowshipId === fId);
  const misIds = new Set(missionaries.map((m) => m.id));
  const reports = rawData.reports.filter((r) => misIds.has(r.missionaryId));
  const plantingStations = rawData.plantingStations.filter((s) => s.fellowshipId === fId);
  const plans = safePlans.filter((p) => p.scopeType === 'fellowship' && p.fellowshipId === fId);
  return {
    ...rawData,
    fellowships,
    missionaries,
    reports,
    plantingStations,
    plans,
  };
}

function sumGender(g: { male: number; female: number }): number {
  return (g?.male || 0) + (g?.female || 0);
}

function buildMissionContextSnapshot(
  rawData: MissionStoreData,
  session: AuthSession,
  context: ChatContextInput
): string {
  const data = scopeDataForSession(rawData, session);
  const selectedYear = context.selectedYear || data.availableYears[0] || '2019';
  const activeSection = context.activeSection || 'overview';
  const lang = context.lang === 'en' ? 'en' : 'am';

  // Aggregate fellowship member totals
  const totalMembers = data.fellowships.reduce((s, f) => s + sumGender(f.totalMembers), 0);
  const gmMembers = data.fellowships.reduce((s, f) => s + sumGender(f.gospelMinistryMembers), 0);
  const activePaying = data.fellowships.reduce((s, f) => s + sumGender(f.activePayingMembers), 0);
  const discontinued = data.fellowships.reduce((s, f) => s + sumGender(f.discontinuedMembers), 0);
  const nonParticipating = data.fellowships.reduce(
    (s, f) => s + sumGender(f.nonParticipatingMembers),
    0
  );

  // Aggregate evangelism for selectedYear
  const yearReports = data.reports.filter((r) => r.year === selectedYear);
  const quarters: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];
  const quarterLines = quarters.map((q) => {
    let witnessed = 0;
    let saved = 0;
    let restored = 0;
    let baptized = 0;
    let discipleship = 0;
    for (const r of yearReports) {
      const m = r.quarters?.[q];
      if (!m) continue;
      witnessed += sumGender(m.witnessed);
      saved += sumGender(m.saved);
      restored += sumGender(m.restored);
      baptized += sumGender(m.baptized);
      discipleship += sumGender(m.discipleship);
    }
    return `  - ${q}: Witnessed=${witnessed}, Saved=${saved}, Restored=${restored}, Baptized=${baptized}, Discipleship=${discipleship}`;
  });

  // Category counts
  const catCounts = {
    international: data.missionaries.filter((m) => m.category === 'international').length,
    national: data.missionaries.filter((m) => m.category === 'national').length,
    regional: data.missionaries.filter((m) => m.category === 'regional').length,
    local: data.missionaries.filter((m) => m.category === 'local').length,
  };

  // Financial adequacy
  let totalRequired = 0;
  let totalPaid = 0;
  let totalSupplement = 0;
  const underpaidLines: string[] = [];
  for (const m of data.missionaries) {
    totalRequired += m.requiredMonthlySalary || 0;
    totalPaid += m.actualMonthlySalary || 0;
    totalSupplement += m.zoneMonthlySupplement || 0;
    const shortfall = Math.max(0, (m.requiredMonthlySalary || 0) - (m.actualMonthlySalary || 0));
    if (shortfall > 0) {
      underpaidLines.push(
        `  - ${m.fullName} (${m.sendingChurchName}, ${m.fieldLocation}): Required=${m.requiredMonthlySalary}, Paid=${m.actualMonthlySalary}, Shortfall=${shortfall}, ZoneSupplement=${m.zoneMonthlySupplement}`
      );
    }
  }

  // Planting stations & quarterly/yearly growth
  const stationLines = data.plantingStations.map((s) => {
    const felName = data.fellowships.find((f) => f.id === s.fellowshipId)?.name ?? s.fellowshipId;
    const misName = data.missionaries.find((m) => m.id === s.missionaryId)?.fullName ?? s.missionaryId;
    return `  - ${s.name} | Location=${s.location} | Fellowship=${felName} | Missionary=${misName} | Started=${s.startedYear} ${getStationQuarter(s)} | Status=${s.status}${s.becameChurchYear ? ` (Became church ${s.becameChurchYear})` : ''} | Believers=${s.believersCount}`;
  });

  // Fellowship list
  const fellowshipLines = data.fellowships.map((f) => {
    const misCount = data.missionaries.filter((m) => m.sendingFellowshipId === f.id).length;
    const areaPart = f.zoneArea ? ` (${f.zoneArea})` : '';
    return `  - ${f.name}${areaPart}: Churches=[${f.localChurches.join(', ')}] | Members=${sumGender(f.totalMembers)} (Paying=${sumGender(f.activePayingMembers)}) | SentMissionaries=${misCount}`;
  });

  // Missionary directory (compact)
  const missionaryLines = data.missionaries.map((m: Missionary) => {
    const felName = data.fellowships.find((f) => f.id === m.sendingFellowshipId)?.name ?? '';
    return `  - ${m.fullName} | ${m.gender} | ${m.category} | Fellowship=${felName} | Church=${m.sendingChurchName} | Field=${m.fieldLocation} | Phone=${m.phone} | Salary=${m.actualMonthlySalary}/${m.requiredMonthlySalary}`;
  });

  // Focused entity details
  const focusedFellowship = context.focusedFellowshipId
    ? data.fellowships.find((f) => f.id === context.focusedFellowshipId)
    : undefined;
  const focusedMissionary = context.focusedMissionaryId
    ? data.missionaries.find((m) => m.id === context.focusedMissionaryId)
    : undefined;

  // Official EKHC & Southwest Zone Charter + Official Fellowship Registry (scoped when logged into a fellowship)
  const visibleOfficialStats = data.fellowships
    .map((f) => OFFICIAL_FELLOWSHIP_DEPLOYMENTS[f.id])
    .filter(Boolean)
    .map(
      (o) =>
        `  - ${o.officialName.am} / ${o.officialName.en}: OfficialActive=${o.total} (Local=${o.local}, Regional=${o.regional}, National=${o.national}, Missionary=${o.international}) | Sent2016EC=${o.sent2016.total} (Nat=${o.sent2016.national}, Reg=${o.sent2016.regional}, Loc=${o.sent2016.local})${o.designation ? ` [${o.designation.am}]` : ''}${o.note ? ` | Note: ${o.note.am}` : ''}`
    );

  const africaList = GLOBAL_MISSION_AFRICA.map(
    (c) => `${c.country.en}/${c.country.am}=${c.families}${c.unitLabel ? ` ${c.unitLabel.en}` : ''}`
  ).join(', ');
  const asiaList = GLOBAL_MISSION_ASIA.map(
    (c) => `${c.country.en}/${c.country.am}=${c.families}`
  ).join(', ');

  return [
    '=== LIVE MISSION DEPARTMENT CONTEXT SNAPSHOT ===',
    `Motto & Scripture: ${CHARTER_MOTTO.line1.am} · ${CHARTER_MOTTO.line2.am} (${CHARTER_MOTTO.scripture.am})`,
    `Department: ${data.departmentName}`,
    `Coordinator: ${data.coordinatorName}`,
    `Signed-in User: ${session.label} (role=${session.role}, portal=${session.portalType || 'standard'}${session.fellowshipId ? `, scopedFellowshipId=${session.fellowshipId}` : ''})`,
    `Active UI View: section=${activeSection}, selectedYear=${selectedYear}, uiLanguage=${lang}`,
    focusedFellowship
      ? `Currently Focused Fellowship: ${focusedFellowship.name}${focusedFellowship.zoneArea ? ` (${focusedFellowship.zoneArea})` : ''}, LocalChurches=${focusedFellowship.localChurches.length}`
      : '',
    focusedMissionary
      ? `Currently Focused Missionary: ${focusedMissionary.fullName} (${focusedMissionary.category}, ${focusedMissionary.fieldLocation}, Church=${focusedMissionary.sendingChurchName})`
      : '',
    '',
    '--- EKHC & Southwest Zone Heritage & Centennial 5-Year Plan ---',
    '  - Origins: 1920 E.C. Dr. Thomas Lambie + 11 missionaries; by 1929 E.C. Italian invasion: 15 stations, 92 evangelists, ~100 believers, 53 water-baptized; early fathers preached in markets, funerals, weddings, Debo, traditional sites, house-to-house.',
    '  - Self-Supporting Movement: 1984 E.C. Wolaita Zone -> 1988 E.C. adopted by EKHC (>1,300 national evangelists sent).',
    `  - Global Outreach since 1990 E.C.: 36 missionaries deployed globally (Africa 31: ${africaList}; Asia 6: ${asiaList}).`,
    `  - Southwest Zone founded 1968 E.C. (South Omo, Ale, Gerese Koshale, Derashe Gumayde, Konso Gato & Gidole). Active Official Workers: ${ZONE_DEPLOYMENT_TOTALS.currentActive} (Local=62, Regional=70, National=41, Missionary=2).`,
    `  - Centennial 5-Year Goal: ${ZONE_DEPLOYMENT_TOTALS.fiveYearTarget} (${DEPLOYMENT_AND_FIVE_YEAR_PLAN.map((d) => `${d.label.en}=${d.fiveYearPlan}`).join(', ')}).`,
    `  - Exhortation & 1 Cor 9:23: ${UNITY_EXHORTATION.text.am} | ${UNITY_EXHORTATION.verseQuote.am}`,
    `  - Theology (Eph 2:8-10, Matt 16:18-19): ${THEOLOGICAL_FOUNDATION.callingDescription.en} Servant meaning: ${THEOLOGICAL_FOUNDATION.servantMeaningPoints.map((p) => p.en).join('; ')}. Whom the Church serves: ${THEOLOGICAL_FOUNDATION.whomChurchServesPoints.map((p) => p.en).join('; ')}.`,
    '  - Acts 15:22 Categories: Local=neighboring fellowship, Regional=zone fellowships, National=Head Office, Missionary=outside Ethiopia.',
    `  - Income Rules (7 sources incl. 10% across admin/women/youth/metasaseb/dev/children/IGA, gospel holiday 10%, Meskerem 1/Genna/Siklet 10%, monthly Lord's Supper, annual conference): ${INCOME_GUIDELINES.map((g) => g.title.en).join('; ')}`,
    `  - Expense Rules (4 areas): ${EXPENSE_GUIDELINES.map((g) => g.title.en).join('; ')}`,
    `  - Local Committee (5 seats, 3-signatory bank account; Mobilizer covers 1/Prayer, 2/Outreach, 3/Giving): ${LOCAL_COMMITTEE_STRUCTURE.map((c) => c.role.en).join('; ')}`,
    '',
    '--- Official Fellowship Deployments & 2016 E.C. Sent Summary ---',
    ...visibleOfficialStats,
    '',
    `--- Membership & Financial Summary (${data.fellowships.length} fellowships) ---`,
    `Total Members=${totalMembers}, GospelMinistryMembers=${gmMembers}, ActivePaying=${activePaying}, Discontinued=${discontinued}, NonParticipating=${nonParticipating}`,
    `Sent Missionaries=${data.missionaries.length} (International=${catCounts.international}, National=${catCounts.national}, Regional=${catCounts.regional}, Local=${catCounts.local})`,
    `Monthly Salary Summary: Required=${totalRequired} ETB/Birr, PaidByChurches=${totalPaid} ETB/Birr, ZoneSupplements=${totalSupplement} ETB/Birr`,
    `Underpaid Sending Churches (${underpaidLines.length}):`,
    ...(underpaidLines.length > 0 ? underpaidLines : ['  - None']),
    '',
    `--- Quarterly Evangelism Metrics for Year ${selectedYear} ---`,
    ...quarterLines,
    '',
    `--- Planting Stations & Year-over-Year Growth (${data.plantingStations.length} total, ${data.plantingStations.filter((s) => s.status === 'church').length} matured churches) ---`,
    ...stationLines,
    '',
    '--- Fellowships Directory ---',
    ...fellowshipLines,
    '',
    '--- Missionaries Directory ---',
    ...missionaryLines,
    '',
    `--- Plans & Execution Reports (${(data.plans || []).length} documents) ---`,
    ...((data.plans || []).length > 0
      ? (data.plans || []).map((p) => {
          const scopeName =
            p.scopeType === 'zone'
              ? 'Southwest Zone'
              : data.fellowships.find((f) => f.id === p.fellowshipId)?.name || p.fellowshipId || 'Fellowship';
          const planned = p.items.reduce((s, it) => s + (it.annualTarget || 0), 0);
          const actual = p.items.reduce(
            (s, it) =>
              s +
              (it.quarters.Q1.actual || 0) +
              (it.quarters.Q2.actual || 0) +
              (it.quarters.Q3.actual || 0) +
              (it.quarters.Q4.actual || 0),
            0
          );
          return `  - [${p.year}] ${p.title} (${scopeName}, items=${p.items.length}): AnnualPlanned=${planned}, AnnualExecuted=${actual}`;
        })
      : ['  - None recorded yet']),
  ]
    .filter((line) => line !== undefined && line !== '')
    .join('\n');
}

function buildSystemInstruction(
  rolePreset: ChatRolePreset,
  lang: 'am' | 'en',
  snapshot: string
): string {
  const roleHeader =
    rolePreset === 'finance'
      ? 'ROLE: Financial & Fellowship Support Analyst for the Southwest Zone Kale Heywet Church Mission Department. Prioritize missionary salary shortfalls, sending-church payment adequacy, zone supplement allocation, and fellowship active-paying member participation.'
      : rolePreset === 'quick'
        ? 'ROLE: Fast Field & Directory Assistant for the Southwest Zone Kale Heywet Church Mission Department. Give concise, direct answers for missionary/church lookups, contacts, locations, and quick summaries.'
        : 'ROLE: Senior Mission Strategy & Evangelism Advisor for the Southwest Zone Kale Heywet Church Mission Department (coordinated by Pastor Desta De\'e). Analyze quarterly evangelism trends, missionary category effectiveness, and continuous quarterly/year-over-year church planting station growth with clear, actionable recommendations.';

  const languageRule =
    lang === 'en'
      ? 'LANGUAGE: Respond in clear, natural English by default (or match Amharic if the user writes in Amharic). Use "ETB" or "Birr" for currency.'
      : 'LANGUAGE: Respond in clear, respectful, natural Amharic by default (or match English if the user writes in English). Use "ብር" for Ethiopian Birr currency.';

  return [
    roleHeader,
    languageRule,
    'STRICT GROUNDING RULES:',
    '1. Base all facts, counts, names, salaries, church lists, and quarterly numbers strictly on the LIVE MISSION DEPARTMENT CONTEXT SNAPSHOT below.',
    '2. If a user asks for a figure or record not present in the snapshot (or outside their fellowship scope), explicitly state that it is not recorded in the visible dataset rather than guessing.',
    '3. Keep responses well-structured, concise, and easy to scan inside a chat panel (use short paragraphs or clean bullet points).',
    '',
    snapshot,
  ].join('\n');
}

export class GeminiRouteError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /503|502|504|unavailable|timeout|ECONNRESET|ETIMEDOUT/i.test(msg)
  );
}

function mapGeminiError(err: unknown, lang: 'am' | 'en'): GeminiRouteError {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;

  if (status === 400 || /API_KEY_INVALID|INVALID_ARGUMENT/i.test(rawMsg)) {
    return new GeminiRouteError(
      400,
      lang === 'en'
        ? 'Gemini API request failed or the API key is invalid. Please verify GEMINI_API_KEY in Settings > Secrets.'
        : 'የGemini API ጥያቄ ወይም የAPI ቁልፍ ትክክል አይደለም። እባክዎ በ Settings > Secrets ውስጥ GEMINI_API_KEYን ያረጋግጡ።'
    );
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(rawMsg)) {
    return new GeminiRouteError(
      403,
      lang === 'en'
        ? 'Permission denied by Gemini API. Please check your GEMINI_API_KEY in Settings > Secrets.'
        : 'የGemini API ፈቃድ ተከልክሏል። እባክዎ በ Settings > Secrets ውስጥ የAPI ቁልፍዎን ያረጋግጡ።'
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)) {
    return new GeminiRouteError(
      429,
      lang === 'en'
        ? 'Gemini API rate limit or quota exceeded. Please wait briefly or check your quota in Settings > Secrets.'
        : 'የGemini API የአጠቃቀም ገደብ (Quota) አልቋል። እባክዎ ጥቂት ቆይተው እንደገና ይሞክሩ ወይም Settings > Secrets ይፈትሹ።'
    );
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMsg)) {
    return new GeminiRouteError(
      404,
      lang === 'en'
        ? 'Requested Gemini model was not found.'
        : 'የተጠየቀው የGemini ሞዴል አልተገኘም።'
    );
  }
  return new GeminiRouteError(
    502,
    lang === 'en'
      ? `Unable to reach Gemini right now (${rawMsg}).`
      : `በአሁኑ ጊዜ ከGemini ጋር መገናኘት አልተቻለም (${rawMsg})።`
  );
}

export async function runMissionGeminiChat(params: {
  message: string;
  history: ChatTurnInput[];
  rolePreset: ChatRolePreset;
  context: ChatContextInput;
  missionData: MissionStoreData;
  session: AuthSession;
}): Promise<ChatExecutionResult> {
  const lang = params.context.lang === 'en' ? 'en' : 'am';
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiRouteError(
      503,
      lang === 'en'
        ? 'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
        : 'GEMINI_API_KEY ገና አልተቀናበረም። እባክዎ በ Settings > Secrets ውስጥ የGemini API ቁልፍዎን ያስገቡ።'
    );
  }

  const { model, thinkingLevel } = resolveModelAndThinking(params.rolePreset);
  const snapshot = buildMissionContextSnapshot(params.missionData, params.session, params.context);
  const systemInstruction = buildSystemInstruction(params.rolePreset, lang, snapshot);

  const sanitizedHistory: Content[] = params.history
    .slice(-20)
    .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string' && h.text.trim())
    .map((h) => ({
      role: h.role,
      parts: [{ text: h.text.trim().slice(0, 4000) }],
    }));

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const chat = ai.chats.create({
        model,
        history: sanitizedHistory,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel,
          },
        },
      });
      const response = await chat.sendMessage({
        message: params.message.trim(),
      });
      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new Error('Empty response from model');
      }
      return {
        reply,
        model,
        rolePreset: params.rolePreset,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isTransientError(err)) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
      throw mapGeminiError(err, lang);
    }
  }

  throw mapGeminiError(lastError, lang);
}
