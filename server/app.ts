import crypto from 'crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_MISSION_DATA } from '../src/data/initialData.ts';
import {
  GeminiRouteError,
  runMissionGeminiChat,
  type ChatContextInput,
  type ChatRolePreset,
  type ChatTurnInput,
} from './geminiChat.ts';
import type {
  AccessCodeSummary,
  AuditLogEntry,
  AuthSession,
  LoginPortalType,
  MissionStoreData,
  NavSection,
  UserRole,
} from '../src/types/mission.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveBundledDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data'),
    path.resolve(__dirname, '..', 'data'),
    path.resolve(__dirname, 'data'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

const BUNDLED_DATA_DIR = resolveBundledDataDir();
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'mission-office-data')
  : BUNDLED_DATA_DIR;
const DB_FILE = path.join(DATA_DIR, 'mission-db.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth-db.json');
const SESSION_SECRET_FILE = path.join(DATA_DIR, '.session-secret');

export interface ApiAppOptions {
  bundledAuthDb?: AuthDb;
  bundledMissionDb?: MissionStoreData;
}

let bundledFallbacks: ApiAppOptions = {};

function seedFileFromBundle(fileName: string, targetPath: string, fallbackJson?: unknown) {
  if (DATA_DIR === BUNDLED_DATA_DIR || fs.existsSync(targetPath)) return;
  const bundledPath = path.join(BUNDLED_DATA_DIR, fileName);
  if (fs.existsSync(bundledPath)) {
    fs.copyFileSync(bundledPath, targetPath);
    return;
  }
  if (fallbackJson !== undefined) {
    fs.writeFileSync(targetPath, JSON.stringify(fallbackJson, null, 2), 'utf-8');
  }
}

function loadOrCreateSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;

  if (IS_VERCEL) {
    const authDb = readAuthDb();
    const deploymentSeed =
      process.env.VERCEL_DEPLOYMENT_ID ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      process.env.ADMIN_PASSCODE ||
      'vercel';
    if (authDb.superAdminHash || process.env.ADMIN_PASSCODE) {
      return crypto
        .createHash('sha256')
        .update(`${deploymentSeed}:${authDb.superAdminHash || process.env.ADMIN_PASSCODE}`)
        .digest('hex');
    }
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(SESSION_SECRET_FILE, 'utf-8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const ALL_SECTIONS: NavSection[] = [
  'overview',
  'zone',
  'fellowships',
  'gospel',
  'spiritual',
  'admin',
  'missionaries',
  'superadmin',
];

const ZONE_DEFAULT_SECTIONS: NavSection[] = [
  'zone',
  'overview',
  'fellowships',
  'gospel',
  'spiritual',
  'admin',
  'missionaries',
];

interface StoredAccessCode extends AccessCodeSummary {
  pinHash: string;
}

interface AuthDb {
  superAdminHash: string | null;
  accessCodes: StoredAccessCode[];
  auditLogs: AuditLogEntry[];
}

interface AuthenticatedRequest extends Request {
  authSession?: AuthSession;
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readDb(): MissionStoreData {
  ensureDirs();
  seedFileFromBundle('mission-db.json', DB_FILE, bundledFallbacks.bundledMissionDb);
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_MISSION_DATA, null, 2), 'utf-8');
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as MissionStoreData;
    return {
      ...parsed,
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      supportLogs: Array.isArray(parsed.supportLogs) ? parsed.supportLogs : [],
    };
  } catch {
    return INITIAL_MISSION_DATA;
  }
}

function writeDb(data: MissionStoreData) {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function readAuthDb(): AuthDb {
  ensureDirs();
  seedFileFromBundle('auth-db.json', AUTH_FILE, bundledFallbacks.bundledAuthDb);
  if (!fs.existsSync(AUTH_FILE)) {
    const initial: AuthDb = {
      superAdminHash: null,
      accessCodes: [],
      auditLogs: [],
    };
    fs.writeFileSync(AUTH_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AuthDb;
    return {
      superAdminHash: parsed.superAdminHash ?? null,
      accessCodes: Array.isArray(parsed.accessCodes) ? parsed.accessCodes : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return { superAdminHash: null, accessCodes: [], auditLogs: [] };
  }
}

function writeAuthDb(authDb: AuthDb) {
  ensureDirs();
  fs.writeFileSync(AUTH_FILE, JSON.stringify(authDb, null, 2), 'utf-8');
}

let SESSION_SECRET = '';
function getSessionSecret(): string {
  if (!SESSION_SECRET) {
    SESSION_SECRET = loadOrCreateSessionSecret();
  }
  return SESSION_SECRET;
}

function signSessionToken(session: AuthSession): string {
  const payload = Buffer.from(JSON.stringify(session), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): AuthSession | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as AuthSession;
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function appendAuditLog(
  authDb: AuthDb,
  actor: string,
  action: string,
  detail: string,
  status: 'info' | 'warning' | 'success' = 'info'
) {
  const entry: AuditLogEntry = {
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    detail,
    status,
  };
  authDb.auditLogs = [entry, ...authDb.auditLogs].slice(0, 100);
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return false;
  }
  return entry.count >= 25;
}

function recordFailedLogin(key: string) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + 3 * 60 * 1000 });
    return;
  }
  entry.count += 1;
}

function clearRateLimit(key: string) {
  loginAttempts.delete(key);
}

function normalizePinInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const ethiopicDigits: Record<string, string> = {
    '፩': '1',
    '፪': '2',
    '፫': '3',
    '፬': '4',
    '፭': '5',
    '፮': '6',
    '፯': '7',
    '፰': '8',
    '፱': '9',
  };
  return raw
    .trim()
    .replace(/[፩-፱]/g, (ch) => ethiopicDigits[ch] || ch)
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function sanitizeAccessCodes(codes: StoredAccessCode[]): AccessCodeSummary[] {
  return codes.map(({ pinHash: _omit, ...rest }) => rest);
}

type AppLang = 'am' | 'en';

function getReqLang(req: Request): AppLang {
  const headerVal = req.headers['x-lang'];
  const headerLang = Array.isArray(headerVal) ? headerVal[0] : headerVal;
  const bodyLang =
    req.body && typeof req.body === 'object' && 'lang' in req.body
      ? (req.body as { lang?: unknown }).lang
      : undefined;
  const raw = typeof headerLang === 'string' ? headerLang : typeof bodyLang === 'string' ? bodyLang : '';
  return raw.toLowerCase().startsWith('en') ? 'en' : 'am';
}

function msg(lang: AppLang, am: string, en: string): string {
  return lang === 'en' ? en : am;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const lang = getReqLang(req);
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: msg(lang, 'መግቢያ ሚስጢር ቁጥር ያስፈልጋል።', 'Authentication token is required.'),
    });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({
      error: msg(lang, 'የመግቢያ ጊዜው አብቅቷል ወይም ትክክል አይደለም።', 'Session expired or invalid.'),
    });
    return;
  }
  req.authSession = session;
  next();
}

function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const lang = getReqLang(req);
  if (!req.authSession || req.authSession.role !== 'super_admin') {
    res.status(403).json({
      error: msg(
        lang,
        'ይህ ክፍል ለሁሉ ተቆጣጣሪ አድሚን ብቻ የተፈቀደ ነው።',
        'This section is restricted to Super Admin only.'
      ),
    });
    return;
  }
  next();
}

function scopeMissionDataForSession(
  data: MissionStoreData,
  session: AuthSession
): MissionStoreData {
  const safePlans = Array.isArray(data.plans) ? data.plans : [];
  const safeLogs = Array.isArray(data.supportLogs) ? data.supportLogs : [];
  if (session.role === 'super_admin' || !session.fellowshipId) {
    return {
      ...data,
      plans: safePlans,
      supportLogs: safeLogs,
    };
  }

  const fId = session.fellowshipId;
  const fellowships = data.fellowships.filter((f) => f.id === fId);
  const missionaries = data.missionaries.filter((m) => m.sendingFellowshipId === fId);
  const misIds = new Set(missionaries.map((m) => m.id));
  const reports = data.reports.filter((r) => misIds.has(r.missionaryId));
  const plantingStations = data.plantingStations.filter((s) => s.fellowshipId === fId);
  const supportLogs = safeLogs.filter((l) => misIds.has(l.missionaryId));
  const plans = safePlans.filter(
    (p) => p.scopeType === 'fellowship' && p.fellowshipId === fId
  );

  return {
    ...data,
    fellowships,
    missionaries,
    reports,
    plantingStations,
    supportLogs,
    plans,
  };
}

function mergeScopedFellowshipData(
  current: MissionStoreData,
  incoming: MissionStoreData,
  fellowshipId: string
): MissionStoreData {
  const updatedFellowship = incoming.fellowships.find((f) => f.id === fellowshipId);
  const fellowships = updatedFellowship
    ? current.fellowships.map((f) =>
        f.id === fellowshipId ? { ...updatedFellowship, id: fellowshipId } : f
      )
    : current.fellowships;

  const otherMissionaries = current.missionaries.filter(
    (m) => m.sendingFellowshipId !== fellowshipId
  );
  const scopedMissionaries = (incoming.missionaries || [])
    .filter((m) => m.sendingFellowshipId === fellowshipId)
    .map((m) => ({ ...m, sendingFellowshipId: fellowshipId }));
  const missionaries = [...otherMissionaries, ...scopedMissionaries];
  const scopedMissionaryIds = new Set(scopedMissionaries.map((m) => m.id));

  const otherReports = current.reports.filter(
    (r) => !scopedMissionaryIds.has(r.missionaryId)
  );
  const scopedReports = (incoming.reports || []).filter((r) =>
    scopedMissionaryIds.has(r.missionaryId)
  );
  const reports = [...otherReports, ...scopedReports];

  const otherStations = current.plantingStations.filter(
    (s) => s.fellowshipId !== fellowshipId
  );
  const scopedStations = (incoming.plantingStations || [])
    .filter((s) => s.fellowshipId === fellowshipId)
    .map((s) => ({ ...s, fellowshipId }));
  const plantingStations = [...otherStations, ...scopedStations];

  const currentLogs = Array.isArray(current.supportLogs) ? current.supportLogs : [];
  const otherLogs = currentLogs.filter((l) => !scopedMissionaryIds.has(l.missionaryId));
  const scopedLogs = (Array.isArray(incoming.supportLogs) ? incoming.supportLogs : []).filter(
    (l) => scopedMissionaryIds.has(l.missionaryId)
  );
  const supportLogs = [...otherLogs, ...scopedLogs];

  const currentPlans = Array.isArray(current.plans) ? current.plans : [];
  const otherPlans = currentPlans.filter(
    (p) => !(p.scopeType === 'fellowship' && p.fellowshipId === fellowshipId)
  );
  const scopedPlans = (Array.isArray(incoming.plans) ? incoming.plans : [])
    .filter((p) => p.scopeType === 'fellowship' && p.fellowshipId === fellowshipId)
    .map((p) => ({
      ...p,
      scopeType: 'fellowship' as const,
      fellowshipId,
    }));
  const plans = [...otherPlans, ...scopedPlans];

  const availableYears = Array.from(
    new Set([...current.availableYears, ...(incoming.availableYears || [])])
  );

  return {
    ...current,
    availableYears,
    fellowships,
    missionaries,
    reports,
    plantingStations,
    supportLogs,
    plans,
    lastUpdated: new Date().toISOString(),
  };
}

export function createApiApp(options?: ApiAppOptions): Express {
  if (options) {
    bundledFallbacks = options;
  }
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/auth/status', (_req, res) => {
    const envPin = getEnvPasscode();
    const authDb = readAuthDb();
    const hasConfiguredAdmin = Boolean(envPin) || Boolean(authDb.superAdminHash);
    res.json({
      needsInitialSetup: !hasConfiguredAdmin,
      usingEnvPasscode: Boolean(envPin) && !authDb.superAdminHash,
    });
  });

  app.get('/api/auth/fellowships', (_req, res) => {
    const data = readDb();
    res.json({
      fellowships: data.fellowships.map((f) => ({
        id: f.id,
        name: f.name,
        zoneArea: f.zoneArea,
      })),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const lang = getReqLang(req);
    const envPin = getEnvPasscode();
    const authDb = readAuthDb();
    if (envPin || authDb.superAdminHash) {
      res.status(409).json({
        error: msg(lang, 'የአድሚን ሚስጢር ቁጥር አስቀድሞ ተዘጋጅቷል።', 'Admin PIN has already been configured.'),
      });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4 || pin.length > 32) {
      res.status(400).json({
        error: msg(
          lang,
          'ሚስጢር ቁጥሩ ከ4 እስከ 32 ቁምፊ መሆን አለበት።',
          'PIN must be between 4 and 32 characters.'
        ),
      });
      return;
    }

    authDb.superAdminHash = hashPin(pin);
    appendAuditLog(
      authDb,
      'መጋቢ ደስታ ደኤ',
      'የመጀመሪያ አድሚን ሚስጢር ቁጥር ተዘጋጀ',
      'የዋና አድሚን ሚስጢር ቁጥር በደህንነት ተመዝግቧል።',
      'success'
    );
    writeAuthDb(authDb);

    const session: AuthSession = {
      userId: 'super-admin',
      label: 'መጋቢ ደስታ ደኤ (የዋና አድሚን)',
      role: 'super_admin',
      portalType: 'super_admin',
      allowedSections: ALL_SECTIONS,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    const token = signSessionToken(session);
    res.json({ token, session });
  });

  app.post('/api/auth/login', (req, res) => {
    const lang = getReqLang(req);
    const rawPortal = req.body?.portal;
    const portal: LoginPortalType =
      rawPortal === 'zone' || rawPortal === 'fellowship' || rawPortal === 'super_admin'
        ? rawPortal
        : 'super_admin';
    const requestedFellowshipId =
      typeof req.body?.fellowshipId === 'string' && req.body.fellowshipId.trim()
        ? req.body.fellowshipId.trim()
        : undefined;

    const rateKey = `${req.ip || 'client'}:${portal}:${requestedFellowshipId || ''}`;
    if (isRateLimited(rateKey)) {
      res.status(429).json({
        error: msg(
          lang,
          'ብዙ የተሳሳቱ ሙከራዎች ተደርገዋል። እባክዎ ከ3 ደቂቃ በኋላ እንደገና ይሞክሩ።',
          'Too many failed attempts. Please try again in 3 minutes.'
        ),
      });
      return;
    }

    const pin = normalizePinInput(req.body?.pin);
    if (!pin) {
      res.status(400).json({
        error: msg(lang, 'እባክዎ የሚስጢር ቁጥር ያስገቡ።', 'Please enter a PIN.'),
      });
      return;
    }

    const envPin = getEnvPasscode();
    const authDb = readAuthDb();

    if (portal === 'super_admin') {
      const isMasterAdmin = authDb.superAdminHash
        ? verifyPinHash(pin, authDb.superAdminHash)
        : envPin
          ? constantTimeStringMatch(pin, envPin)
          : false;

      if (isMasterAdmin) {
        clearRateLimit(rateKey);
        const session: AuthSession = {
          userId: 'super-admin',
          label: 'መጋቢ ደስታ ደኤ (የዋና አድሚን)',
          role: 'super_admin',
          portalType: 'super_admin',
          allowedSections: ALL_SECTIONS,
          expiresAt: Date.now() + SESSION_TTL_MS,
        };
        appendAuditLog(
          authDb,
          session.label,
          'ወደ ስርዓቱ ገብተዋል (የዋና አድሚን)',
          'በዋና አድሚን ሚስጢር ቁጥር ተረጋግጧል።',
          'success'
        );
        writeAuthDb(authDb);
        res.json({ token: signSessionToken(session), session });
        return;
      }

      for (const code of authDb.accessCodes) {
        const isSuperAdminCode =
          code.portalType === 'super_admin' || code.role === 'super_admin';
        if (code.active && isSuperAdminCode && verifyPinHash(pin, code.pinHash)) {
          clearRateLimit(rateKey);
          code.lastUsedAt = new Date().toISOString();
          const session: AuthSession = {
            userId: code.id,
            label: code.label,
            role: 'super_admin',
            portalType: 'super_admin',
            allowedSections: ALL_SECTIONS,
            expiresAt: Date.now() + SESSION_TTL_MS,
          };
          appendAuditLog(
            authDb,
            code.label,
            'ወደ ስርዓቱ ገብተዋል (የዋና አድሚን)',
            'በአድሚን ተጨማሪ ሚስጢር ቁጥር ተረጋግጧል።',
            'success'
          );
          writeAuthDb(authDb);
          res.json({ token: signSessionToken(session), session });
          return;
        }
      }

      recordFailedLogin(rateKey);
      appendAuditLog(
        authDb,
        'ያልተረጋገጠ ሙከራ (የዋና አድሚን)',
        'የተሳሳተ ሚስጢር ቁጥር ሙከራ',
        'ለዋና አድሚን መግቢያ ትክክል ያልሆነ ሚስጢር ቁጥር ገብቷል።',
        'warning'
      );
      writeAuthDb(authDb);
      res.status(401).json({
        error: msg(
          lang,
          'ያስገቡት የሚስጢር ቁጥር ለዋና አድሚን መግቢያ ትክክል አይደለም።',
          'The PIN entered is incorrect for Super Admin.'
        ),
      });
      return;
    }

    if (portal === 'zone') {
      const zoneCodes = authDb.accessCodes.filter(
        (c) =>
          c.active &&
          (c.portalType === 'zone' ||
            (!c.portalType && !c.fellowshipId && c.role !== 'super_admin'))
      );

      for (const code of zoneCodes) {
        if (verifyPinHash(pin, code.pinHash)) {
          clearRateLimit(rateKey);
          code.lastUsedAt = new Date().toISOString();
          const safeSections = code.allowedSections.filter((s) => s !== 'superadmin');
          const session: AuthSession = {
            userId: code.id,
            label: code.label,
            role: code.role === 'super_admin' ? 'coordinator' : code.role,
            portalType: 'zone',
            allowedSections:
              safeSections.length > 0 ? safeSections : ZONE_DEFAULT_SECTIONS,
            expiresAt: Date.now() + SESSION_TTL_MS,
          };
          appendAuditLog(
            authDb,
            code.label,
            'ወደ ስርዓቱ ገብተዋል (ደቡብ ምዕራብ ቀጠና)',
            `የቀጠና መግቢያ (${code.label})`,
            'info'
          );
          writeAuthDb(authDb);
          res.json({ token: signSessionToken(session), session });
          return;
        }
      }

      recordFailedLogin(rateKey);
      appendAuditLog(
        authDb,
        'ያልተረጋገጠ ሙከራ (ደቡብ ምዕራብ ቀጠና)',
        'የቀጠና መግቢያ ሙከራ አልተሳካም',
        'የተሳሳተ ወይም ያልተፈጠረ የቀጠና ሚስጢር ቁጥር።',
        'warning'
      );
      writeAuthDb(authDb);
      res.status(401).json({
        error:
          zoneCodes.length === 0
            ? msg(
                lang,
                'ለደቡብ ምዕራብ ቀጠና መግቢያ ገና ሚስጢር ቁጥር አልተፈጠረም። እባክዎ በዋና አድሚን ገብተው የቀጠና ሚስጢር ቁጥር ይፍጠሩ።',
                'No Southwest Zone PIN has been created yet. Please sign in as Super Admin to create a Zone PIN.'
              )
            : msg(
                lang,
                'ያስገቡት የሚስጢር ቁጥር ለደቡብ ምዕራብ ቀጠና መግቢያ ትክክል አይደለም።',
                'The PIN entered is incorrect for Southwest Zone.'
              ),
      });
      return;
    }

    if (!requestedFellowshipId) {
      res.status(400).json({
        error: msg(lang, 'እባክዎ መጀመሪያ ሕብረትዎን ይምረጡ።', 'Please select your fellowship first.'),
      });
      return;
    }

    const candidateCodes = authDb.accessCodes.filter(
      (c) =>
        c.active &&
        (c.portalType === 'fellowship' || Boolean(c.fellowshipId)) &&
        c.fellowshipId === requestedFellowshipId
    );

    for (const code of candidateCodes) {
      if (verifyPinHash(pin, code.pinHash)) {
        clearRateLimit(rateKey);
        code.lastUsedAt = new Date().toISOString();
        const session: AuthSession = {
          userId: code.id,
          label: code.label,
          role: 'coordinator',
          portalType: 'fellowship',
          allowedSections: ['fellowships'],
          fellowshipId: code.fellowshipId || requestedFellowshipId,
          expiresAt: Date.now() + SESSION_TTL_MS,
        };
        appendAuditLog(
          authDb,
          code.label,
          'ወደ ስርዓቱ ገብተዋል (ሕብረቶች)',
          `የሕብረት መግቢያ (${code.fellowshipId || requestedFellowshipId || ''})`,
          'info'
        );
        writeAuthDb(authDb);
        res.json({ token: signSessionToken(session), session });
        return;
      }
    }

    recordFailedLogin(rateKey);
    appendAuditLog(
      authDb,
      'ያልተረጋገጠ ሙከራ (ሕብረቶች)',
      'የሕብረት መግቢያ ሙከራ አልተሳካም',
      requestedFellowshipId
        ? `ሕብረት: ${requestedFellowshipId}`
        : 'የተሳሳተ የሕብረት ሚስጢር ቁጥር።',
      'warning'
    );
    writeAuthDb(authDb);
    res.status(401).json({
      error:
        candidateCodes.length === 0
          ? msg(
              lang,
              'ለዚህ ሕብረት መግቢያ ሚስጢር ቁጥር ገና አልተፈጠረም። እባክዎ ዋና አድሚን እንዲፈጥርልዎ ይጠይቁ።',
              'No PIN has been created for this fellowship yet. Please ask Super Admin to create one.'
            )
          : msg(
              lang,
              'ያስገቡት የሚስጢር ቁጥር ለተመረጠው ሕብረት ትክክል አይደለም።',
              'The PIN entered is incorrect for the selected fellowship.'
            ),
    });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ session: req.authSession });
  });

  app.post('/api/auth/change-my-pin', requireAuth, (req: AuthenticatedRequest, res) => {
    const lang = getReqLang(req);
    const session = req.authSession!;
    const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';

    if (!currentPin || newPin.length < 4 || newPin.length > 32) {
      res.status(400).json({
        error: msg(
          lang,
          'የአሁኑን ሚስጢር ቁጥር እና ከ4 እስከ 32 ቁምፊ ያለው አዲስ ሚስጢር ቁጥር ያስገቡ።',
          'Enter your current PIN and a new PIN between 4 and 32 characters.'
        ),
      });
      return;
    }

    const authDb = readAuthDb();
    if (session.userId === 'super-admin') {
      const envPin = getEnvPasscode();
      if (envPin && !authDb.superAdminHash) {
        res.status(400).json({
          error: msg(
            lang,
            'ዋናው ሚስጢር ቁጥር በ ADMIN_PASSCODE የአካባቢ ቅንብር ስለተቆለፈ ከዚያ መቀየር አለበት።',
            'Master PIN is locked by the ADMIN_PASSCODE environment secret.'
          ),
        });
        return;
      }
      if (!authDb.superAdminHash || !verifyPinHash(currentPin, authDb.superAdminHash)) {
        res.status(403).json({
          error: msg(lang, 'የአሁኑ ሚስጢር ቁጥር ትክክል አይደለም።', 'Current PIN is incorrect.'),
        });
        return;
      }
      authDb.superAdminHash = hashPin(newPin);
      appendAuditLog(
        authDb,
        session.label,
        'የመግቢያ ሚስጢር ቁጥር ተቀይሯል',
        'ዋናው አድሚን የራሱን ሚስጢር ቁጥር ከቅንብሮች ገጽ ቀይሯል።',
        'success'
      );
      writeAuthDb(authDb);
      res.json({ ok: true });
      return;
    }

    const targetCode = authDb.accessCodes.find((c) => c.id === session.userId && c.active);
    if (!targetCode) {
      res.status(404).json({
        error: msg(lang, 'የተጠቃሚ መግቢያ መዝገብ አልተገኘም።', 'Active user access code not found.'),
      });
      return;
    }
    if (!verifyPinHash(currentPin, targetCode.pinHash)) {
      res.status(403).json({
        error: msg(lang, 'የአሁኑ ሚስጢር ቁጥር ትክክል አይደለም።', 'Current PIN is incorrect.'),
      });
      return;
    }

    targetCode.pinHash = hashPin(newPin);
    appendAuditLog(
      authDb,
      session.label,
      'የመግቢያ ሚስጢር ቁጥር ተቀይሯል',
      `${session.label} የራሱን ሚስጢር ቁጥር ከቅንብሮች ቀይሯል።`,
      'success'
    );
    writeAuthDb(authDb);
    res.json({ ok: true });
  });

  app.get('/api/mission-data', requireAuth, (req: AuthenticatedRequest, res) => {
    const data = readDb();
    res.json(scopeMissionDataForSession(data, req.authSession!));
  });

  app.post('/api/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    const lang = getReqLang(req);
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({
        error: msg(lang, 'እባክዎ መልዕክት ይጻፉ።', 'Please enter a message.'),
      });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({
        error: msg(
          lang,
          'መልዕክቱ በጣም ረጅም ነው (ከ4000 ቁምፊ መብለጥ የለበትም)።',
          'Message is too long (maximum 4000 characters).'
        ),
      });
      return;
    }

    const rawRole = req.body?.rolePreset;
    const rolePreset: ChatRolePreset =
      rawRole === 'finance' || rawRole === 'quick' || rawRole === 'strategy'
        ? rawRole
        : 'strategy';

    const history: ChatTurnInput[] = Array.isArray(req.body?.history)
      ? req.body.history
      : [];

    const rawCtx = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
    const context: ChatContextInput = {
      activeSection: typeof rawCtx.activeSection === 'string' ? rawCtx.activeSection : 'overview',
      selectedYear: typeof rawCtx.selectedYear === 'string' ? rawCtx.selectedYear : undefined,
      focusedFellowshipId:
        typeof rawCtx.focusedFellowshipId === 'string' ? rawCtx.focusedFellowshipId : null,
      focusedMissionaryId:
        typeof rawCtx.focusedMissionaryId === 'string' ? rawCtx.focusedMissionaryId : null,
      lang: rawCtx.lang === 'en' ? 'en' : lang,
    };

    try {
      const missionData = readDb();
      const result = await runMissionGeminiChat({
        message,
        history,
        rolePreset,
        context,
        missionData,
        session: req.authSession!,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiRouteError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: msg(
          lang,
          'ያልተጠበቀ የAI ውይይት ስህተት ተከስቷል።',
          'An unexpected error occurred in the AI chat service.'
        ),
      });
    }
  });

  app.put('/api/mission-data', requireAuth, (req: AuthenticatedRequest, res) => {
    const lang = getReqLang(req);
    const payload = req.body as MissionStoreData;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.fellowships)) {
      res.status(400).json({
        error: msg(lang, 'ትክክለኛ ያልሆነ የሚሽን መረጃ ቀርቧል።', 'Invalid mission store payload.'),
      });
      return;
    }

    const session = req.authSession!;
    let updated: MissionStoreData;
    if (session.role !== 'super_admin' && session.fellowshipId) {
      const current = readDb();
      updated = mergeScopedFellowshipData(current, payload, session.fellowshipId);
    } else {
      updated = {
        ...payload,
        plans: Array.isArray(payload.plans) ? payload.plans : [],
        supportLogs: Array.isArray(payload.supportLogs) ? payload.supportLogs : [],
        lastUpdated: new Date().toISOString(),
      };
    }

    writeDb(updated);
    const authDb = readAuthDb();
    appendAuditLog(
      authDb,
      session.label || 'ተጠቃሚ',
      'የሚሽን መረጃ ተዘምኗል',
      session.fellowshipId
        ? `የሕብረት መረጃ (${session.fellowshipId}) ተቀምጧል።`
        : 'የሕብረቶች፣ የሚሽነሪዎች፣ የዕቅድ/ክንውን ወይም የሪፖርት መረጃ ተቀምጧል።',
      'info'
    );
    writeAuthDb(authDb);
    res.json(scopeMissionDataForSession(updated, session));
  });

  app.post(
    '/api/mission-data/reset',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const fresh = {
        ...INITIAL_MISSION_DATA,
        lastUpdated: new Date().toISOString(),
      };
      writeDb(fresh);
      const authDb = readAuthDb();
      appendAuditLog(
        authDb,
        req.authSession?.label || 'አድሚን',
        'መረጃ ወደ መነሻ ተመልሷል',
        'ሙሉ ዳታቤዝ ወደ መጀመሪያው መነሻ መረጃ ተመልሷል።',
        'warning'
      );
      writeAuthDb(authDb);
      res.json(fresh);
    }
  );

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireSuperAdmin,
    (_req, res) => {
      const authDb = readAuthDb();
      const envPin = getEnvPasscode();
      res.json({
        usingEnvPasscode: Boolean(envPin) && !authDb.superAdminHash,
        accessCodes: sanitizeAccessCodes(authDb.accessCodes),
        auditLogs: authDb.auditLogs,
      });
    }
  );

  app.post(
    '/api/admin/change-master-pin',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const lang = getReqLang(req);
      const envPin = getEnvPasscode();
      const authDb = readAuthDb();
      if (envPin && !authDb.superAdminHash) {
        res.status(400).json({
          error: msg(
            lang,
            'ዋናው ሚስጢር ቁጥር በ ADMIN_PASSCODE የአካባቢ ቅንብር (Secrets) ስለተቆለፈ ከዚያ መቀየር አለበት።',
            'Master PIN is locked by the ADMIN_PASSCODE environment secret and must be changed there.'
          ),
        });
        return;
      }
      const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
      const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';

      if (newPin.length < 4 || newPin.length > 32) {
        res.status(400).json({
          error: msg(
            lang,
            'አዲሱ ሚስጢር ቁጥር ከ4 እስከ 32 ቁምፊ መሆን አለበት።',
            'New PIN must be between 4 and 32 characters.'
          ),
        });
        return;
      }

      if (!authDb.superAdminHash || !verifyPinHash(currentPin, authDb.superAdminHash)) {
        res.status(403).json({
          error: msg(lang, 'የአሁኑ ሚስጢር ቁጥር ትክክል አይደለም።', 'Current PIN is incorrect.'),
        });
        return;
      }

      authDb.superAdminHash = hashPin(newPin);
      appendAuditLog(
        authDb,
        req.authSession?.label || 'አድሚን',
        'ዋናው የአድሚን ሚስጢር ቁጥር ተቀይሯል',
        'የሁሉ ተቆጣጣሪ አድሚን መግቢያ ሚስጢር ቁጥር በደህንነት ታድሷል።',
        'success'
      );
      writeAuthDb(authDb);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/admin/access-codes',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const lang = getReqLang(req);
      const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
      const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      const fellowshipId =
        typeof req.body?.fellowshipId === 'string' && req.body.fellowshipId.trim()
          ? req.body.fellowshipId.trim()
          : undefined;
      const requestedPortal = req.body?.portalType;
      const portalType: LoginPortalType =
        requestedPortal === 'super_admin' ||
        requestedPortal === 'zone' ||
        requestedPortal === 'fellowship'
          ? requestedPortal
          : fellowshipId
            ? 'fellowship'
            : req.body?.role === 'super_admin'
              ? 'super_admin'
              : 'zone';
      const role: UserRole =
        portalType === 'super_admin'
          ? 'super_admin'
          : req.body?.role === 'reporter'
            ? 'reporter'
            : 'coordinator';
      const rawSections = Array.isArray(req.body?.allowedSections)
        ? req.body.allowedSections
        : portalType === 'fellowship'
          ? ['fellowships']
          : portalType === 'super_admin'
            ? ALL_SECTIONS
            : ZONE_DEFAULT_SECTIONS;
      const allowedSections = rawSections.filter(
        (s: unknown): s is NavSection =>
          typeof s === 'string' &&
          ALL_SECTIONS.includes(s as NavSection) &&
          (portalType === 'super_admin' || s !== 'superadmin')
      );

      if (!label) {
        res.status(400).json({
          error: msg(
            lang,
            'የተጠቃሚ ወይም የሕብረት ስም ያስገቡ።',
            'Please enter a user or fellowship label.'
          ),
        });
        return;
      }
      if (portalType === 'fellowship' && !fellowshipId) {
        res.status(400).json({
          error: msg(lang, 'እባክዎ ሕብረት ይምረጡ።', 'Please select a fellowship.'),
        });
        return;
      }
      if (pin.length < 4 || pin.length > 32) {
        res.status(400).json({
          error: msg(
            lang,
            'ሚስጢር ቁጥሩ ከ4 እስከ 32 ቁምፊ መሆን አለበት።',
            'PIN must be between 4 and 32 characters.'
          ),
        });
        return;
      }

      const authDb = readAuthDb();
      const created: StoredAccessCode = {
        id: `code-${Date.now()}`,
        label,
        role,
        portalType,
        fellowshipId: portalType === 'fellowship' ? fellowshipId : undefined,
        allowedSections:
          portalType === 'super_admin'
            ? ALL_SECTIONS
            : portalType === 'fellowship'
              ? ['fellowships']
              : allowedSections.length > 0
                ? allowedSections
                : ZONE_DEFAULT_SECTIONS,
        active: true,
        createdAt: new Date().toISOString(),
        pinHash: hashPin(pin),
      };
      authDb.accessCodes.unshift(created);
      appendAuditLog(
        authDb,
        req.authSession?.label || 'አድሚን',
        'አዲስ መግቢያ ሚስጢር ቁጥር ተፈጠረ',
        portalType === 'fellowship'
          ? `${label} (የሕብረቶች መግቢያ)`
          : portalType === 'zone'
            ? `${label} (ደቡብ ምዕራብ ቀጠና መግቢያ)`
            : `${label} (የዋና አድሚን መግቢያ)`,
        'success'
      );
      writeAuthDb(authDb);
      res.json({
        accessCodes: sanitizeAccessCodes(authDb.accessCodes),
        auditLogs: authDb.auditLogs,
      });
    }
  );

  app.put(
    '/api/admin/access-codes/:id',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const lang = getReqLang(req);
      const id = String(req.params.id || '');
      const authDb = readAuthDb();
      const target = authDb.accessCodes.find((c) => c.id === id);
      if (!target) {
        res.status(404).json({
          error: msg(lang, 'የተጠየቀው ሚስጢር ቁጥር አልተገኘም።', 'Requested access code was not found.'),
        });
        return;
      }

      if (typeof req.body?.active === 'boolean') {
        target.active = req.body.active;
      }
      if (typeof req.body?.label === 'string' && req.body.label.trim()) {
        target.label = req.body.label.trim();
      }
      if (
        req.body?.portalType === 'super_admin' ||
        req.body?.portalType === 'zone' ||
        req.body?.portalType === 'fellowship'
      ) {
        target.portalType = req.body.portalType;
      }
      if ('fellowshipId' in (req.body || {})) {
        target.fellowshipId =
          typeof req.body.fellowshipId === 'string' && req.body.fellowshipId.trim()
            ? req.body.fellowshipId.trim()
            : undefined;
      }
      if (
        req.body?.role === 'super_admin' ||
        req.body?.role === 'coordinator' ||
        req.body?.role === 'reporter'
      ) {
        target.role = req.body.role;
      }
      if (Array.isArray(req.body?.allowedSections)) {
        const filtered: NavSection[] = req.body.allowedSections.filter(
          (s: unknown): s is NavSection =>
            typeof s === 'string' && ALL_SECTIONS.includes(s as NavSection)
        );
        if (filtered.length > 0) {
          target.allowedSections =
            target.role === 'super_admin'
              ? ALL_SECTIONS
              : filtered.filter((s) => s !== 'superadmin');
        }
      }
      if (typeof req.body?.newPin === 'string' && req.body.newPin.trim()) {
        const newPin = req.body.newPin.trim();
        if (newPin.length < 4 || newPin.length > 32) {
          res.status(400).json({
            error: msg(
              lang,
              'ሚስጢር ቁጥሩ ከ4 እስከ 32 ቁምፊ መሆን አለበት።',
              'PIN must be between 4 and 32 characters.'
            ),
          });
          return;
        }
        target.pinHash = hashPin(newPin);
      }

      appendAuditLog(
        authDb,
        req.authSession?.label || 'አድሚን',
        'የተጠቃሚ ሚስጢር ቁጥር ተሻሽሏል',
        `${target.label} (${target.active ? 'ንቁ' : 'ታግዷል'})`,
        'info'
      );
      writeAuthDb(authDb);
      res.json({
        accessCodes: sanitizeAccessCodes(authDb.accessCodes),
        auditLogs: authDb.auditLogs,
      });
    }
  );

  app.delete(
    '/api/admin/access-codes/:id',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const lang = getReqLang(req);
      const id = String(req.params.id || '');
      const authDb = readAuthDb();
      const target = authDb.accessCodes.find((c) => c.id === id);
      if (!target) {
        res.status(404).json({ error: msg(lang, 'አልተገኘም።', 'Access code not found.') });
        return;
      }
      authDb.accessCodes = authDb.accessCodes.filter((c) => c.id !== id);
      appendAuditLog(
        authDb,
        req.authSession?.label || 'አድሚን',
        'መግቢያ ሚስጢር ቁጥር ተሰርዟል',
        target.label,
        'warning'
      );
      writeAuthDb(authDb);
      res.json({
        accessCodes: sanitizeAccessCodes(authDb.accessCodes),
        auditLogs: authDb.auditLogs,
      });
    }
  );

  app.use('/api', (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const lang = getReqLang(req);
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    res.status(status).json({
      error: msg(
        lang,
        'የአገልጋይ ጥያቄ ስህተት ተከስቷል። እባክዎ እንደገና ይሞክሩ።',
        'A server request error occurred. Please try again.'
      ),
    });
  });

  return app;
}
