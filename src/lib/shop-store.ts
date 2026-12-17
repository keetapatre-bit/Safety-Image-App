import {
  ChampionGrantStatus,
  MonthlyChampionGrant,
  RedemptionLineItem,
  RedemptionOrder,
  RedemptionStatus,
  RewardItem,
  RewardTier,
  UserProfile,
} from "@/types/safety";

export const DEFAULT_ADMIN_NOTIFY_EMAIL = "keetapat.ree@kp-sugargroup.com";

export const DEFAULT_STARTER_REWARDS: RewardItem[] = [
  {
    id: "rw-small-1",
    name: "แก้วน้ำเก็บความเย็น Safety",
    tier: "small",
    cost: 3,
    stock: 10,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-small-2",
    name: "กระเป๋าผ้าพับได้ลายน่ารัก",
    tier: "small",
    cost: 3,
    stock: 8,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-med-1",
    name: "ร่มกัน UV พกพาอย่างดี",
    tier: "medium",
    cost: 5,
    stock: 5,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-med-2",
    name: "คูปองเครื่องดื่ม / กาแฟ 150 บาท",
    tier: "medium",
    cost: 5,
    stock: 6,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-large-1",
    name: "หูฟังไร้สาย Bluetooth",
    tier: "large",
    cost: 10,
    stock: 3,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-large-2",
    name: "บัตรกำนัลช้อปปิ้ง 300 บาท",
    tier: "large",
    cost: 10,
    stock: 4,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-vip-1",
    name: "พัดลมตั้งโต๊ะมินิมอล (รางวัลใหญ่พิเศษ)",
    tier: "special",
    cost: 0,
    stock: 2,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
  {
    id: "rw-vip-2",
    name: "หม้อทอดไร้น้ำมัน (รางวัลใหญ่พิเศษ)",
    tier: "special",
    cost: 0,
    stock: 2,
    imageUrl: "",
    active: true,
    updatedAt: "2026-06-01T09:00:00+07:00",
  },
];

let demoRewards: RewardItem[] = [...DEFAULT_STARTER_REWARDS];
let demoRedemptions: RedemptionOrder[] = [];
let demoChampions: MonthlyChampionGrant[] = [
  {
    id: "champ-demo-1",
    month: "มิถุนายน",
    winnerName: "คณาศักดิ์ สายบุญลี",
    score: 15,
    status: "available",
    announcedAt: "2026-06-30T17:00:00+07:00",
  },
];
let demoProfiles: UserProfile[] = [];

export function listDemoRewards(): RewardItem[] {
  return [...demoRewards];
}

export function createDemoReward(input: {
  name: string;
  tier: RewardTier;
  cost: number;
  stock: number;
  imageUrl?: string;
}): RewardItem {
  const item: RewardItem = {
    id: `rw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    tier: input.tier,
    cost: input.tier === "special" ? 0 : Math.max(0, Number(input.cost) || 0),
    stock: Math.max(0, Number(input.stock) || 0),
    imageUrl: (input.imageUrl ?? "").trim(),
    active: true,
    updatedAt: new Date().toISOString(),
  };
  demoRewards = [item, ...demoRewards];
  return item;
}

export function updateDemoReward(
  id: string,
  patch: Partial<Omit<RewardItem, "id">>
): RewardItem | null {
  const idx = demoRewards.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const cur = demoRewards[idx];
  const nextTier = patch.tier ?? cur.tier;
  const updated: RewardItem = {
    ...cur,
    name: patch.name !== undefined ? patch.name.trim() : cur.name,
    tier: nextTier,
    cost:
      nextTier === "special"
        ? 0
        : patch.cost !== undefined
        ? Math.max(0, Number(patch.cost) || 0)
        : cur.cost,
    stock:
      patch.stock !== undefined
        ? Math.max(0, Number(patch.stock) || 0)
        : cur.stock,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : cur.imageUrl,
    active: patch.active !== undefined ? Boolean(patch.active) : cur.active,
    updatedAt: new Date().toISOString(),
  };
  demoRewards[idx] = updated;
  return updated;
}

export function deleteDemoReward(id: string): boolean {
  const before = demoRewards.length;
  demoRewards = demoRewards.filter((r) => r.id !== id);
  return demoRewards.length < before;
}

export function listDemoRedemptions(): RedemptionOrder[] {
  return [...demoRedemptions];
}

export function createDemoRedemption(input: {
  userName: string;
  department: string;
  items: RedemptionLineItem[];
  totalCost: number;
  championGrantId?: string;
}): RedemptionOrder {
  const now = new Date().toISOString();
  const summary = input.items
    .map((it) => `${it.name} x${it.qty}`)
    .join(", ");
  const order: RedemptionOrder = {
    id: `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    createdAt: now,
    userName: input.userName.trim(),
    department: input.department.trim(),
    items: input.items,
    summary,
    totalCost: input.totalCost,
    championGrantId: input.championGrantId,
    status: "pending",
    updatedAt: now,
  };
  demoRedemptions = [order, ...demoRedemptions];

  if (input.championGrantId) {
    updateDemoChampionStatus(input.championGrantId, "reserved");
  }
  return order;
}

export function updateDemoRedemptionStatus(
  id: string,
  status: RedemptionStatus
): RedemptionOrder | null {
  const idx = demoRedemptions.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  const order = demoRedemptions[idx];
  if (order.status !== "pending") return order;

  const updated: RedemptionOrder = {
    ...order,
    status,
    updatedAt: new Date().toISOString(),
  };
  demoRedemptions[idx] = updated;

  if (status === "approved") {
    for (const it of order.items) {
      const rw = demoRewards.find((r) => r.id === it.rewardId);
      if (rw) rw.stock = Math.max(0, rw.stock - it.qty);
    }
    if (order.championGrantId) {
      updateDemoChampionStatus(order.championGrantId, "claimed");
    }
  } else if (status === "rejected" && order.championGrantId) {
    updateDemoChampionStatus(order.championGrantId, "available");
  }

  return updated;
}

export function listDemoChampions(): MonthlyChampionGrant[] {
  return [...demoChampions];
}

export function createDemoChampions(
  month: string,
  winners: Array<{ name: string; score: number }>
): MonthlyChampionGrant[] {
  const now = new Date().toISOString();
  const created: MonthlyChampionGrant[] = winners.map((w, idx) => ({
    id: `CHAMP-${Date.now()}-${idx}`,
    month,
    winnerName: w.name.trim(),
    score: w.score,
    status: "available",
    announcedAt: now,
  }));
  demoChampions = [...created, ...demoChampions];
  return created;
}

export function updateDemoChampionStatus(
  id: string,
  status: ChampionGrantStatus
): MonthlyChampionGrant | null {
  const idx = demoChampions.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  demoChampions[idx] = { ...demoChampions[idx], status };
  return demoChampions[idx];
}

export function deleteDemoChampion(id: string): boolean {
  const before = demoChampions.length;
  demoChampions = demoChampions.filter((c) => c.id !== id);
  return demoChampions.length < before;
}

export function listDemoProfiles(): UserProfile[] {
  return [...demoProfiles];
}

export function upsertDemoProfile(input: {
  name: string;
  department: string;
  avatarId: string;
}): UserProfile {
  const cleanName = input.name.replace(/\s+/g, " ").trim();
  const now = new Date().toISOString();
  const idx = demoProfiles.findIndex(
    (p) => p.name.toLowerCase() === cleanName.toLowerCase()
  );
  const profile: UserProfile = {
    name: cleanName,
    department: input.department.trim(),
    avatarId: input.avatarId.trim(),
    updatedAt: now,
  };
  if (idx >= 0) {
    demoProfiles[idx] = profile;
  } else {
    demoProfiles = [profile, ...demoProfiles];
  }
  return profile;
}
