export type SafetyStatus = "Finish" | "Unfinish" | "In progress";

export interface AssigneeOption {
  name: string;
  email: string;
}

export interface SafetyRecord {
  id: string;
  rowNumber?: number;
  month: string;
  department: string;
  owner: string;
  photoUrl: string;
  description: string;
  behaviorFlag: boolean; // พฤติกรรมความปลอดภัย/พฤติกรรมเสี่ยง (1 คะแนน)
  unsafeConditionFlag: boolean; // สภาพการณ์ที่ไม่ปลอดภัย (2 คะแนน)
  ideaFlag: boolean; // เสนอแนะไอเดีย/กิจกรรม (3 คะแนน)
  bonusFlag: boolean; // โบนัส (+1 คะแนน)
  totalScore: number;
  correctiveAction: string;
  status: SafetyStatus;
  afterPhotoUrl: string;
  createdAt: string;
  updatedAt: string;
  avatarId?: string;
  assigneeName?: string;
  assigneeEmail?: string;
}

export interface CreateSafetyRecordInput {
  month: string;
  department: string;
  owner: string;
  photoUrl: string;
  description: string;
  behaviorFlag: boolean;
  unsafeConditionFlag: boolean;
  ideaFlag: boolean;
  bonusFlag: boolean;
  correctiveAction?: string;
  status?: SafetyStatus;
  afterPhotoUrl?: string;
  avatarId?: string;
  assigneeName?: string;
  assigneeEmail?: string;
}

export interface UpdateSafetyRecordInput {
  month?: string;
  department?: string;
  owner?: string;
  photoUrl?: string;
  description?: string;
  behaviorFlag?: boolean;
  unsafeConditionFlag?: boolean;
  ideaFlag?: boolean;
  bonusFlag?: boolean;
  correctiveAction?: string;
  status?: SafetyStatus;
  afterPhotoUrl?: string;
  avatarId?: string;
  assigneeName?: string;
  assigneeEmail?: string;
  notifyAssignee?: boolean;
}

export interface MasterOptions {
  departments: string[];
  months: string[];
  statuses: SafetyStatus[];
  assignees: AssigneeOption[];
}

export interface EmailSendResult {
  attempted: boolean;
  sent: boolean;
  provider: "resend" | "smtp" | "none";
  recipient?: string;
  error?: string;
}

export interface RecordsApiResponse {
  records: SafetyRecord[];
  options: MasterOptions;
  mode: "google-sheets" | "demo";
  storageProvider: "vercel-blob" | "google-drive" | "inline-thumbnail";
  emailProvider: "resend" | "smtp" | "none";
  sheetName: string;
  spreadsheetUrl?: string;
}

// ============================================================================
// Reward Shop, Shopping Cart, Monthly Champions & User Profiles
// ============================================================================
export type RewardTier = "small" | "medium" | "large" | "special";

export interface RewardItem {
  id: string;
  rowNumber?: number;
  name: string;
  tier: RewardTier;
  cost: number; // 3, 5, 10, or 0 for special champion prize
  stock: number;
  imageUrl: string;
  active: boolean;
  updatedAt: string;
}

export interface RedemptionLineItem {
  rewardId: string;
  name: string;
  tier: RewardTier;
  qty: number;
  cost: number;
}

export type RedemptionStatus = "pending" | "approved" | "rejected";

export interface RedemptionOrder {
  id: string;
  rowNumber?: number;
  createdAt: string;
  userName: string;
  department: string;
  items: RedemptionLineItem[];
  summary: string;
  totalCost: number;
  championGrantId?: string;
  status: RedemptionStatus;
  updatedAt: string;
}

export type ChampionGrantStatus = "available" | "reserved" | "claimed";

export interface MonthlyChampionGrant {
  id: string;
  rowNumber?: number;
  month: string;
  winnerName: string;
  score: number;
  status: ChampionGrantStatus;
  announcedAt: string;
}

export interface UserProfile {
  name: string;
  rowNumber?: number;
  department: string;
  avatarId: string;
  updatedAt: string;
}

export interface ShopApiResponse {
  rewards: RewardItem[];
  redemptions: RedemptionOrder[];
  champions: MonthlyChampionGrant[];
  profiles: UserProfile[];
  mode: "google-sheets" | "demo";
  adminNotifyEmail: string;
}

export const CHECK_MARK = "ü";

export const DEFAULT_DEPARTMENTS: string[] = [
  "Mill 2",
  "Mill 3",
  "Evaporator 2",
  "Evaporator 3",
  "Crystallization - Centrifugal 3",
  "Crystallization - Centrifugal 2",
  "Refine Production",
  "Refine Packing",
  "Boiler 2",
  "Boiler 3",
  "Generator 2",
  "Turbine Generator",
  "Water Plant",
  "Elec.Maintenance KPPP",
  "Maintenance",
  "Elec.Maintenance",
  "Vehicle / Civil",
  "Instrument",
  "Lathe",
  "Cane Station",
  "Grower Service",
  "QC -QA",
  "Warehouse",
  "Product Weight",
  "Store & Purchase",
  "Admin",
  "Environment",
  "Safety",
];

export const DEFAULT_MONTHS: string[] = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export const DEFAULT_STATUSES: SafetyStatus[] = [
  "Finish",
  "In progress",
  "Unfinish",
];

export function calculateSafetyScore(flags: {
  behaviorFlag: boolean;
  unsafeConditionFlag: boolean;
  ideaFlag: boolean;
  bonusFlag: boolean;
}): number {
  return (
    (flags.behaviorFlag ? 1 : 0) +
    (flags.unsafeConditionFlag ? 2 : 0) +
    (flags.ideaFlag ? 3 : 0) +
    (flags.bonusFlag ? 1 : 0)
  );
}

export function getCurrentThaiMonth(): string {
  const monthIdx = new Date().getMonth();
  return DEFAULT_MONTHS[monthIdx] ?? DEFAULT_MONTHS[0];
}

export function normalizeStatus(value: string | undefined): SafetyStatus {
  const cleaned = (value ?? "").trim().toLowerCase();
  if (cleaned === "finish" || cleaned === "finished") return "Finish";
  if (cleaned === "in progress" || cleaned === "inprogress") return "In progress";
  return "Unfinish";
}

export function isCheckedCell(value: string | undefined): boolean {
  const v = (value ?? "").trim().toLowerCase();
  return v === "ü" || v === "✓" || v === "✔" || v === "true" || v === "1" || v === "x" || v === "yes";
}
