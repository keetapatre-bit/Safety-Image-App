import { google } from "googleapis";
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
import { DEFAULT_STARTER_REWARDS } from "@/lib/shop-store";

const REWARDS_SHEET = "Rewards_Catalog";
const REDEMPTIONS_SHEET = "Redemptions";
const CHAMPIONS_SHEET = "Monthly_Champions";
const PROFILES_SHEET = "User_Profiles";

const REWARDS_HEADERS = [
  "Reward_ID",
  "ชื่อของรางวัล",
  "หมวดหมู่",
  "คะแนนที่ใช้",
  "สต๊อกคงเหลือ",
  "รูปภาพ",
  "สถานะแสดง",
  "อัปเดตล่าสุด",
];

const REDEMPTIONS_HEADERS = [
  "Order_ID",
  "วันที่ขอแลก",
  "ชื่อพนักงาน",
  "แผนก",
  "รายการที่แลก_JSON",
  "สรุปรายการ",
  "คะแนนที่ใช้",
  "Champion_Grant_ID",
  "สถานะ",
  "อัปเดตล่าสุด",
];

const CHAMPIONS_HEADERS = [
  "Grant_ID",
  "เดือน",
  "ชื่อผู้ชนะ",
  "คะแนนเดือนนั้น",
  "สถานะสิทธิ์รางวัลพิเศษ",
  "ประกาศเมื่อ",
];

const PROFILES_HEADERS = [
  "ชื่อพนักงาน",
  "แผนก",
  "ตัวละคร",
  "อัปเดตล่าสุด",
];

function getSpreadsheetId(): string {
  return process.env.GOOGLE_SPREADSHEET_ID?.trim() || "";
}

function getNormalizedPrivateKey(): string {
  const raw = process.env.GOOGLE_PRIVATE_KEY ?? "";
  return raw.replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
}

function getSheetsClient() {
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim(),
    key: getNormalizedPrivateKey(),
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive.file",
    ],
  });
  return google.sheets({ version: "v4", auth });
}

function nowBangkok(): string {
  return (
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .format(new Date())
      .replace(" ", "T") + "+07:00"
  );
}

function normalizeTier(raw: string | undefined): RewardTier {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "small" || v === "medium" || v === "large" || v === "special") {
    return v;
  }
  return "small";
}

function normalizeRedemptionStatus(raw: string | undefined): RedemptionStatus {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "approved" || v === "rejected") return v;
  return "pending";
}

function normalizeChampionStatus(raw: string | undefined): ChampionGrantStatus {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "reserved" || v === "claimed") return v;
  return "available";
}

export async function ensureShopTabsInitialized(): Promise<string[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existing = new Set<string>();
  for (const s of meta.data.sheets ?? []) {
    if (s.properties?.title) existing.add(s.properties.title);
  }

  const requiredTabs = [
    REWARDS_SHEET,
    REDEMPTIONS_SHEET,
    CHAMPIONS_SHEET,
    PROFILES_SHEET,
  ];
  const createdTabs: string[] = [];
  const addRequests: Array<{ addSheet: { properties: { title: string } } }> = [];

  for (const tab of requiredTabs) {
    if (!existing.has(tab)) {
      addRequests.push({ addSheet: { properties: { title: tab } } });
      createdTabs.push(tab);
    }
  }

  if (addRequests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: addRequests },
    });
  }

  // Ensure headers (and seed starter rewards if Rewards_Catalog is empty)
  const checkHeaders = async (tab: string, headers: string[], seedRows?: (string | number)[][]) => {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${tab}'!A1:J2`,
    });
    if (!res.data.values || res.data.values.length === 0) {
      const values = seedRows ? [headers, ...seedRows] : [headers];
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `'${tab}'!A1`,
        valueInputOption: "RAW",
        requestBody: { values },
      });
    }
  };

  const starterRewardRows = DEFAULT_STARTER_REWARDS.map((r) => [
    r.id,
    r.name,
    r.tier,
    r.cost,
    r.stock,
    r.imageUrl,
    r.active ? "active" : "hidden",
    r.updatedAt,
  ]);

  await Promise.all([
    checkHeaders(REWARDS_SHEET, REWARDS_HEADERS, starterRewardRows),
    checkHeaders(REDEMPTIONS_SHEET, REDEMPTIONS_HEADERS),
    checkHeaders(CHAMPIONS_SHEET, CHAMPIONS_HEADERS),
    checkHeaders(PROFILES_SHEET, PROFILES_HEADERS),
  ]);

  return createdTabs;
}

// ============================================================================
// Rewards Catalog CRUD
// ============================================================================
export async function listRewardsFromSheet(): Promise<RewardItem[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${REWARDS_SHEET}'!A2:H500`,
    });
    const rows = res.data.values ?? [];
    const items: RewardItem[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const name = (r[1] ?? "").toString().trim();
      if (!name) continue;
      const tier = normalizeTier(r[2]?.toString());
      items.push({
        id: (r[0] ?? "").toString().trim() || `rw-row-${i + 2}`,
        rowNumber: i + 2,
        name,
        tier,
        cost: tier === "special" ? 0 : Math.max(0, Number(r[3]) || 0),
        stock: Math.max(0, Number(r[4]) || 0),
        imageUrl: (r[5] ?? "").toString().trim(),
        active: (r[6] ?? "active").toString().trim().toLowerCase() !== "hidden",
        updatedAt: (r[7] ?? "").toString().trim(),
      });
    }
    return items;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unable to parse range")) {
      await ensureShopTabsInitialized();
      return listRewardsFromSheet();
    }
    throw err;
  }
}

export async function createRewardInSheet(input: {
  name: string;
  tier: RewardTier;
  cost: number;
  stock: number;
  imageUrl?: string;
}): Promise<RewardItem> {
  await ensureShopTabsInitialized();
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const id = `RW-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const now = nowBangkok();
  const cost = input.tier === "special" ? 0 : Math.max(0, Number(input.cost) || 0);
  const stock = Math.max(0, Number(input.stock) || 0);

  const row = [
    id,
    input.name.trim(),
    input.tier,
    cost,
    stock,
    (input.imageUrl ?? "").trim(),
    "active",
    now,
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `'${REWARDS_SHEET}'!A:H`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });

  return {
    id,
    name: input.name.trim(),
    tier: input.tier,
    cost,
    stock,
    imageUrl: (input.imageUrl ?? "").trim(),
    active: true,
    updatedAt: now,
  };
}

export async function updateRewardInSheet(
  id: string,
  patch: Partial<Omit<RewardItem, "id">>
): Promise<RewardItem | null> {
  const rewards = await listRewardsFromSheet();
  const target = rewards.find((r) => r.id === id);
  if (!target || !target.rowNumber) return null;

  const nextTier = patch.tier ?? target.tier;
  const updated: RewardItem = {
    ...target,
    name: patch.name !== undefined ? patch.name.trim() : target.name,
    tier: nextTier,
    cost:
      nextTier === "special"
        ? 0
        : patch.cost !== undefined
        ? Math.max(0, Number(patch.cost) || 0)
        : target.cost,
    stock:
      patch.stock !== undefined
        ? Math.max(0, Number(patch.stock) || 0)
        : target.stock,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : target.imageUrl,
    active: patch.active !== undefined ? Boolean(patch.active) : target.active,
    updatedAt: nowBangkok(),
  };

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${REWARDS_SHEET}'!A${target.rowNumber}:H${target.rowNumber}`,
    valueInputOption: "RAW",
    requestBody: {
      values: [
        [
          updated.id,
          updated.name,
          updated.tier,
          updated.cost,
          updated.stock,
          updated.imageUrl,
          updated.active ? "active" : "hidden",
          updated.updatedAt,
        ],
      ],
    },
  });

  return updated;
}

export async function deleteRewardFromSheet(id: string): Promise<boolean> {
  const rewards = await listRewardsFromSheet();
  const target = rewards.find((r) => r.id === id);
  if (!target || !target.rowNumber) return false;

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const sheetId = meta.data.sheets?.find(
    (s) => s.properties?.title === REWARDS_SHEET
  )?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) return false;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: target.rowNumber - 1,
              endIndex: target.rowNumber,
            },
          },
        },
      ],
    },
  });
  return true;
}

// ============================================================================
// Redemptions CRUD
// ============================================================================
export async function listRedemptionsFromSheet(): Promise<RedemptionOrder[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${REDEMPTIONS_SHEET}'!A2:J2000`,
    });
    const rows = res.data.values ?? [];
    const orders: RedemptionOrder[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const userName = (r[2] ?? "").toString().trim();
      if (!userName) continue;

      let items: RedemptionLineItem[] = [];
      try {
        items = JSON.parse((r[4] ?? "[]").toString()) as RedemptionLineItem[];
      } catch {
        items = [];
      }

      orders.push({
        id: (r[0] ?? "").toString().trim() || `ord-row-${i + 2}`,
        rowNumber: i + 2,
        createdAt: (r[1] ?? "").toString().trim(),
        userName,
        department: (r[3] ?? "").toString().trim(),
        items,
        summary: (r[5] ?? "").toString().trim(),
        totalCost: Math.max(0, Number(r[6]) || 0),
        championGrantId: (r[7] ?? "").toString().trim() || undefined,
        status: normalizeRedemptionStatus(r[8]?.toString()),
        updatedAt: (r[9] ?? "").toString().trim(),
      });
    }
    return orders.reverse();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unable to parse range")) {
      await ensureShopTabsInitialized();
      return [];
    }
    throw err;
  }
}

export async function createRedemptionInSheet(input: {
  userName: string;
  department: string;
  items: RedemptionLineItem[];
  totalCost: number;
  championGrantId?: string;
}): Promise<RedemptionOrder> {
  await ensureShopTabsInitialized();
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const id = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const now = nowBangkok();
  const summary = input.items
    .map((it) => `${it.name} x${it.qty}`)
    .join(", ");

  const row = [
    id,
    now,
    input.userName.trim(),
    input.department.trim(),
    JSON.stringify(input.items),
    summary,
    input.totalCost,
    input.championGrantId ?? "",
    "pending",
    now,
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `'${REDEMPTIONS_SHEET}'!A:J`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });

  if (input.championGrantId) {
    await updateChampionStatusInSheet(input.championGrantId, "reserved");
  }

  return {
    id,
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
}

export async function updateRedemptionStatusInSheet(
  id: string,
  status: RedemptionStatus
): Promise<RedemptionOrder | null> {
  const orders = await listRedemptionsFromSheet();
  const target = orders.find((o) => o.id === id);
  if (!target || !target.rowNumber) return null;
  if (target.status !== "pending") return target;

  const updated: RedemptionOrder = {
    ...target,
    status,
    updatedAt: nowBangkok(),
  };

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${REDEMPTIONS_SHEET}'!I${target.rowNumber}:J${target.rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [[updated.status, updated.updatedAt]] },
  });

  if (status === "approved") {
    const rewards = await listRewardsFromSheet();
    for (const item of target.items) {
      const rw = rewards.find((r) => r.id === item.rewardId);
      if (rw) {
        await updateRewardInSheet(rw.id, {
          stock: Math.max(0, rw.stock - item.qty),
        });
      }
    }
    if (target.championGrantId) {
      await updateChampionStatusInSheet(target.championGrantId, "claimed");
    }
  } else if (status === "rejected" && target.championGrantId) {
    await updateChampionStatusInSheet(target.championGrantId, "available");
  }

  return updated;
}

// ============================================================================
// Monthly Champions CRUD
// ============================================================================
export async function listChampionsFromSheet(): Promise<MonthlyChampionGrant[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${CHAMPIONS_SHEET}'!A2:F500`,
    });
    const rows = res.data.values ?? [];
    const list: MonthlyChampionGrant[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const winnerName = (r[2] ?? "").toString().trim();
      if (!winnerName) continue;
      list.push({
        id: (r[0] ?? "").toString().trim() || `champ-row-${i + 2}`,
        rowNumber: i + 2,
        month: (r[1] ?? "").toString().trim(),
        winnerName,
        score: Math.max(0, Number(r[3]) || 0),
        status: normalizeChampionStatus(r[4]?.toString()),
        announcedAt: (r[5] ?? "").toString().trim(),
      });
    }
    return list.reverse();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unable to parse range")) {
      await ensureShopTabsInitialized();
      return [];
    }
    throw err;
  }
}

export async function createChampionsInSheet(
  month: string,
  winners: Array<{ name: string; score: number }>
): Promise<MonthlyChampionGrant[]> {
  await ensureShopTabsInitialized();
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const now = nowBangkok();

  const created: MonthlyChampionGrant[] = winners.map((w, idx) => ({
    id: `CHAMP-${Date.now()}-${idx}`,
    month: month.trim(),
    winnerName: w.name.replace(/\s+/g, " ").trim(),
    score: Math.max(0, Number(w.score) || 0),
    status: "available",
    announcedAt: now,
  }));

  const rows = created.map((c) => [
    c.id,
    c.month,
    c.winnerName,
    c.score,
    c.status,
    c.announcedAt,
  ]);

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `'${CHAMPIONS_SHEET}'!A:F`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: rows },
  });

  return created;
}

export async function updateChampionStatusInSheet(
  id: string,
  status: ChampionGrantStatus
): Promise<MonthlyChampionGrant | null> {
  const list = await listChampionsFromSheet();
  const target = list.find((c) => c.id === id);
  if (!target || !target.rowNumber) return null;

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${CHAMPIONS_SHEET}'!E${target.rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [[status]] },
  });
  return { ...target, status };
}

export async function deleteChampionFromSheet(id: string): Promise<boolean> {
  const list = await listChampionsFromSheet();
  const target = list.find((c) => c.id === id);
  if (!target || !target.rowNumber) return false;

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const sheetId = meta.data.sheets?.find(
    (s) => s.properties?.title === CHAMPIONS_SHEET
  )?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) return false;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: target.rowNumber - 1,
              endIndex: target.rowNumber,
            },
          },
        },
      ],
    },
  });
  return true;
}

// ============================================================================
// User Profiles (Remember Name -> Department + Custom 3D Avatar)
// ============================================================================
export async function listProfilesFromSheet(): Promise<UserProfile[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${PROFILES_SHEET}'!A2:D1000`,
    });
    const rows = res.data.values ?? [];
    const profiles: UserProfile[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const name = (r[0] ?? "").toString().trim();
      if (!name) continue;
      profiles.push({
        name,
        rowNumber: i + 2,
        department: (r[1] ?? "").toString().trim(),
        avatarId: (r[2] ?? "").toString().trim(),
        updatedAt: (r[3] ?? "").toString().trim(),
      });
    }
    return profiles;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unable to parse range")) {
      await ensureShopTabsInitialized();
      return [];
    }
    throw err;
  }
}

export async function upsertProfileInSheet(input: {
  name: string;
  department: string;
  avatarId: string;
}): Promise<UserProfile> {
  await ensureShopTabsInitialized();
  const cleanName = input.name.replace(/\s+/g, " ").trim();
  const now = nowBangkok();
  const profiles = await listProfilesFromSheet();
  const existing = profiles.find(
    (p) => p.name.toLowerCase() === cleanName.toLowerCase()
  );

  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();

  if (existing && existing.rowNumber) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${PROFILES_SHEET}'!A${existing.rowNumber}:D${existing.rowNumber}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [[cleanName, input.department.trim(), input.avatarId.trim(), now]],
      },
    });
    return {
      name: cleanName,
      rowNumber: existing.rowNumber,
      department: input.department.trim(),
      avatarId: input.avatarId.trim(),
      updatedAt: now,
    };
  }

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `'${PROFILES_SHEET}'!A:D`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [[cleanName, input.department.trim(), input.avatarId.trim(), now]],
    },
  });

  return {
    name: cleanName,
    department: input.department.trim(),
    avatarId: input.avatarId.trim(),
    updatedAt: now,
  };
}
