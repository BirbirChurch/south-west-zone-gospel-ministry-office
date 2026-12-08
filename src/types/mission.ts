export interface GenderCount {
  male: number;
  female: number;
}

export type MissionaryCategory =
  | 'international' // ዓለም አቀፋዊ ሚሽነሪ
  | 'national'      // አገር አቀፋዊ ሚሽነሪ
  | 'regional'      // ክልላዊ ሚሽነሪ
  | 'local';        // አከባቢያዊ ሚሽነሪ

export type QuarterKey = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export type NavSection =
  | 'overview'
  | 'zone'
  | 'fellowships'
  | 'gospel'
  | 'spiritual'
  | 'admin'
  | 'missionaries'
  | 'superadmin';

export type UserRole = 'super_admin' | 'coordinator' | 'reporter';

export type LoginPortalType = 'super_admin' | 'zone' | 'fellowship';

export interface AuthSession {
  userId: string;
  label: string;
  role: UserRole;
  portalType?: LoginPortalType;
  allowedSections: NavSection[];
  fellowshipId?: string;
  expiresAt: number;
}

export interface AccessCodeSummary {
  id: string;
  label: string;
  role: UserRole;
  portalType?: LoginPortalType;
  allowedSections: NavSection[];
  fellowshipId?: string;
  active: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  status: 'info' | 'warning' | 'success';
}

export interface Fellowship {
  id: string;
  name: string;
  zoneArea: string;
  coordinatorName: string;
  localChurches: string[];
  totalMembers: GenderCount;            // ከሕብረቶች አጠቃላይ አባላት
  gospelMinistryMembers: GenderCount;   // የወንጌል አገልግሎት አባል የሆኑ
  activePayingMembers: GenderCount;     // አሁን በአገልግሎቱ አባል ሆኖ እየከፈሉ ያሉ
  discontinuedMembers: GenderCount;     // አገልግሎቱን ሙሉ በሙሉ ያቋረጡ
  nonParticipatingMembers: GenderCount; // በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ
}

export interface Missionary {
  id: string;
  fullName: string;
  gender: 'male' | 'female';
  category: MissionaryCategory;
  sendingFellowshipId: string;
  sendingChurchName: string; // ከሕብረቱ ውስጥ ላኪ አጥቢያ
  fieldLocation: string;
  startYear: string;
  phone: string;
  educationLevel?: string; // የትምህርት ደረጃ
  serviceStatus?: string;  // ሁኔታ (ለምሳሌ፡ በአገልግሎት ላይ)
  requiredMonthlySalary: number; // እንደ አካባቢ ሁኔታ የሚያስፈልግ ወርሃዊ ደመወዝ
  actualMonthlySalary: number;   // ላኪ አጥቢያ እየከፈለ ያለው ወርሃዊ ደመወዝ
  zoneMonthlySupplement: number; // ከቀጠና ሚሽን ክፍል የሚጨመር ድጋፍ
  notes: string;
}

export interface EvangelismMetrics {
  witnessed: GenderCount;    // ወንጌል የተመሰከረላቸው
  saved: GenderCount;        // የዳኑ ሰዎች
  restored: GenderCount;     // በንስሐ የተመለሱ
  baptized: GenderCount;     // የተጠመቁ ሰዎች
  discipleship: GenderCount; // የደቀመዝሙርነት ትምህርት የተማሩ ሰዎች
}

export interface MissionaryYearReport {
  id: string;
  missionaryId: string;
  year: string;
  quarters: Record<QuarterKey, EvangelismMetrics>;
  updatedAt: string;
}

export interface PlantingStation {
  id: string;
  name: string;
  location: string;
  fellowshipId: string;
  missionaryId: string;
  startedYear: string;
  startedQuarter?: QuarterKey;
  status: 'station' | 'church';
  becameChurchYear?: string;
  believersCount: number;
  notes: string;
}

export interface SupportPaymentRecord {
  id: string;
  missionaryId: string;
  monthLabel: string;
  year: string;
  paidByChurch: number;
  zoneSupplement: number;
  status: 'paid' | 'partial';
  recordedAt: string;
}

export interface PlanQuarterValues {
  planned: number;
  actual: number;
  notes?: string;
}

export interface PlanLineItem {
  id: string;
  code?: string;
  activityTitle: string;
  category?: string;
  unit?: string;
  annualTarget: number;
  quarters: Record<QuarterKey, PlanQuarterValues>;
  notes?: string;
  responsible?: string;
  budget?: number;
}

export interface MissionPlanDocument {
  id: string;
  scopeType: 'zone' | 'fellowship';
  fellowshipId?: string;
  year: string;
  title: string;
  preparedBy?: string;
  sourceFormat: 'manual' | 'excel' | 'word' | 'pdf';
  sourceFileName?: string;
  items: PlanLineItem[];
  updatedAt: string;
}

export interface MissionStoreData {
  departmentName: string;
  coordinatorName: string;
  availableYears: string[];
  fellowships: Fellowship[];
  missionaries: Missionary[];
  reports: MissionaryYearReport[];
  plantingStations: PlantingStation[];
  supportLogs: SupportPaymentRecord[];
  plans: MissionPlanDocument[];
  lastUpdated: string;
}
