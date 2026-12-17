import { google } from "googleapis";
import { Readable } from "stream";
import { ensureShopTabsInitialized } from "@/lib/google-sheets-shop";
import {
  AssigneeOption,
  CHECK_MARK,
  CreateSafetyRecordInput,
  DEFAULT_DEPARTMENTS,
  DEFAULT_MONTHS,
  DEFAULT_STATUSES,
  MasterOptions,
  SafetyRecord,
  SafetyStatus,
  UpdateSafetyRecordInput,
  calculateSafetyScore,
  isCheckedCell,
  normalizeStatus,
} from "@/types/safety";

const RECORD_HEADERS = [
  "เดือน",
  "แผนก",
  "เจ้าของผลงาน",
  "รูปภาพเข้าร่วมกิจกรรม",
  "รายละเอียดรูปภาพ",
  "พฤติกรรมความปลอดภัย/พฤติกรรมเสี่ยง",
  "สภาพการณ์ที่ไม่ปลอดภัย",
  "เสนอแนะไอเดีย/กิจกรรม",
  "โบนัส",
  "คะแนนรวม",
  "ข้อเสนอแนะ/การแก้ไข",
  "สถานะ",
  "Record_ID",
  "รูปภาพหลังแก้ไข",
  "สร้างเมื่อ",
  "อัปเดตล่าสุด",
  "ตัวละคร",
  "ผู้รับผิดชอบ",
  "อีเมลผู้รับผิดชอบ",
];

export function getRecordsSheetName(): string {
  return process.env.GOOGLE_RECORDS_SHEET_NAME?.trim() || "Safety_Records";
}

export function getChoiceSheetName(): string {
  return process.env.GOOGLE_CHOICE_SHEET_NAME?.trim() || "choice";
}

export function getSpreadsheetId(): string {
  return process.env.GOOGLE_SPREADSHEET_ID?.trim() || "";
}

export function isGoogleSheetsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SPREADSHEET_ID?.trim() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_PRIVATE_KEY?.trim()
  );
}

export function getStorageProvider():
  | "vercel-blob"
  | "google-drive"
  | "inline-thumbnail" {
  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return "vercel-blob";
  }
  if (
    isGoogleSheetsConfigured() &&
    process.env.GOOGLE_DRIVE_FOLDER_ID?.trim()
  ) {
    return "google-drive";
  }
  return "inline-thumbnail";
}

function getNormalizedPrivateKey(): string {
  const raw = process.env.GOOGLE_PRIVATE_KEY ?? "";
  return raw.replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
}

function getGoogleAuth() {
  return new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim(),
    key: getNormalizedPrivateKey(),
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive.file",
    ],
  });
}

function getSheetsClient() {
  const auth = getGoogleAuth();
  return google.sheets({ version: "v4", auth });
}

function getDriveClient() {
  const auth = getGoogleAuth();
  return google.drive({ version: "v3", auth });
}

function escapeSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function extractImageCellValue(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  const formulaMatch = value.match(/^=IMAGE\(\s*"([^"]+)"/i);
  if (formulaMatch?.[1]) {
    return formulaMatch[1];
  }
  return value;
}

function buildScoreFormula(rowNumber: number): string {
  return `=IF(F${rowNumber}="${CHECK_MARK}",1,0)+IF(G${rowNumber}="${CHECK_MARK}",2,0)+IF(H${rowNumber}="${CHECK_MARK}",3,0)+IF(I${rowNumber}="${CHECK_MARK}",1,0)`;
}

function formatBangkokTimestamp(date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
    .format(date)
    .replace(" ", "T") + "+07:00";
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return { red: r, green: g, blue: b };
}

export async function initializeSpreadsheet(): Promise<{
  spreadsheetTitle: string;
  createdTabs: string[];
  spreadsheetUrl: string;
}> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const recordsSheetName = getRecordsSheetName();
  const choiceSheetName = getChoiceSheetName();

  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existingTitles = new Map<string, number>();
  for (const s of meta.data.sheets ?? []) {
    if (s.properties?.title && s.properties.sheetId !== undefined && s.properties.sheetId !== null) {
      existingTitles.set(s.properties.title, s.properties.sheetId);
    }
  }

  const createdTabs: string[] = [];
  const addSheetRequests: Array<{ addSheet: { properties: { title: string } } }> = [];

  if (!existingTitles.has(recordsSheetName)) {
    addSheetRequests.push({ addSheet: { properties: { title: recordsSheetName } } });
    createdTabs.push(recordsSheetName);
  }
  if (!existingTitles.has(choiceSheetName)) {
    addSheetRequests.push({ addSheet: { properties: { title: choiceSheetName } } });
    createdTabs.push(choiceSheetName);
  }

  if (addSheetRequests.length > 0) {
    const batchRes = await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: addSheetRequests },
    });
    for (const reply of batchRes.data.replies ?? []) {
      const props = reply.addSheet?.properties;
      if (props?.title && props.sheetId !== undefined && props.sheetId !== null) {
        existingTitles.set(props.title, props.sheetId);
      }
    }
  }

  // Ensure header row on records sheet (A1:S1)
  const existingHeaders = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${escapeSheetName(recordsSheetName)}!A1:S1`,
  });

  const headerRow = existingHeaders.data.values?.[0] ?? [];
  if (headerRow.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${escapeSheetName(recordsSheetName)}!A1:S1`,
      valueInputOption: "RAW",
      requestBody: { values: [RECORD_HEADERS] },
    });

    const recordsSheetId = existingTitles.get(recordsSheetName);
    if (recordsSheetId !== undefined) {
      // Apply header styling matching the uploaded Excel workbook
      const colorByCol: Record<number, { bg: string; fg?: string }> = {
        0: { bg: "#B4C7E7" }, // เดือน
        1: { bg: "#F4B183" }, // แผนก
        2: { bg: "#FFE699" }, // เจ้าของผลงาน
        3: { bg: "#C5E0B4" }, // รูปภาพ
        4: { bg: "#C5E0B4" }, // รายละเอียด
        5: { bg: "#C5E0B4" }, // พฤติกรรม
        6: { bg: "#FFE699" }, // สภาพการณ์
        7: { bg: "#BDD7EE" }, // ไอเดีย
        8: { bg: "#FF99FF" }, // โบนัส
        9: { bg: "#008000", fg: "#FFFFFF" }, // คะแนนรวม
        10: { bg: "#E2E8F0" }, // ข้อเสนอแนะ
        11: { bg: "#E2E8F0" }, // สถานะ
        12: { bg: "#F1F5F9" },
        13: { bg: "#F1F5F9" },
        14: { bg: "#F1F5F9" },
        15: { bg: "#F1F5F9" },
      };

      const styleRequests = [
        {
          updateSheetProperties: {
            properties: {
              sheetId: recordsSheetId,
              gridProperties: { frozenRowCount: 1 },
            },
            fields: "gridProperties.frozenRowCount",
          },
        },
        ...Object.entries(colorByCol).map(([colIdx, palette]) => ({
          repeatCell: {
            range: {
              sheetId: recordsSheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: Number(colIdx),
              endColumnIndex: Number(colIdx) + 1,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: hexToRgb(palette.bg),
                horizontalAlignment: "CENTER",
                wrapStrategy: "WRAP",
                textFormat: {
                  bold: true,
                  foregroundColor: hexToRgb(palette.fg ?? "#0F172A"),
                },
              },
            },
            fields:
              "userEnteredFormat(backgroundColor,horizontalAlignment,wrapStrategy,textFormat)",
          },
        })),
      ];

      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests: styleRequests },
      });
    }
  } else if (headerRow.length < RECORD_HEADERS.length) {
    // Upgrade existing sheets seamlessly by adding new columns (Q: ตัวละคร, R: ผู้รับผิดชอบ, S: อีเมลผู้รับผิดชอบ)
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${escapeSheetName(recordsSheetName)}!A1:S1`,
      valueInputOption: "RAW",
      requestBody: { values: [RECORD_HEADERS] },
    });
  }

  // Ensure choice tab has default departments, months, statuses, and assignee headers
  const existingChoice = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${escapeSheetName(choiceSheetName)}!A1:H30`,
  });

  if (!existingChoice.data.values || existingChoice.data.values.length === 0) {
    const maxLen = Math.max(
      DEFAULT_DEPARTMENTS.length,
      DEFAULT_MONTHS.length,
      DEFAULT_STATUSES.length
    );
    const choiceRows: string[][] = [];
    for (let i = 0; i < maxLen; i++) {
      choiceRows.push([
        DEFAULT_DEPARTMENTS[i] ?? "",
        "",
        DEFAULT_MONTHS[i] ?? "",
        "",
        DEFAULT_STATUSES[i] ?? "",
        "",
        i === 0 ? "ชื่อผู้รับผิดชอบ" : "",
        i === 0 ? "อีเมลผู้รับผิดชอบ" : "",
      ]);
    }
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${escapeSheetName(choiceSheetName)}!A1:H${maxLen}`,
      valueInputOption: "RAW",
      requestBody: { values: choiceRows },
    });
  } else {
    const firstRow = existingChoice.data.values[0] ?? [];
    if (!firstRow[6] && !firstRow[7]) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${escapeSheetName(choiceSheetName)}!G1:H1`,
        valueInputOption: "RAW",
        requestBody: { values: [["ชื่อผู้รับผิดชอบ", "อีเมลผู้รับผิดชอบ"]] },
      });
    }
  }

  const shopTabsCreated = await ensureShopTabsInitialized();

  return {
    spreadsheetTitle: meta.data.properties?.title || "Safety Image Database",
    createdTabs: [...createdTabs, ...shopTabsCreated],
    spreadsheetUrl:
      meta.data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function getMasterOptionsFromSheet(): Promise<MasterOptions> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const choiceSheetName = getChoiceSheetName();

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${escapeSheetName(choiceSheetName)}!A1:H100`,
    });
    const rows = res.data.values ?? [];

    const departments = Array.from(
      new Set(
        rows
          .map((r) => (r[0] ?? "").toString().trim())
          .filter(Boolean)
      )
    );
    const months = Array.from(
      new Set(
        rows
          .map((r) => (r[2] ?? "").toString().trim())
          .filter(Boolean)
      )
    );
    const statuses = Array.from(
      new Set(
        rows
          .map((r) => (r[4] ?? "").toString().trim())
          .filter((v): v is SafetyStatus =>
            v === "Finish" || v === "Unfinish" || v === "In progress"
          )
      )
    );

    const seenEmails = new Set<string>();
    const assignees: AssigneeOption[] = [];
    for (const r of rows) {
      const name = (r[6] ?? "").toString().trim();
      const email = (r[7] ?? "").toString().trim();
      if (!email || !email.includes("@")) continue;
      const lower = email.toLowerCase();
      if (seenEmails.has(lower)) continue;
      seenEmails.add(lower);
      assignees.push({
        name: name || email,
        email,
      });
    }

    return {
      departments: departments.length > 0 ? departments : DEFAULT_DEPARTMENTS,
      months: months.length > 0 ? months : DEFAULT_MONTHS,
      statuses: statuses.length > 0 ? statuses : DEFAULT_STATUSES,
      assignees,
    };
  } catch {
    return {
      departments: DEFAULT_DEPARTMENTS,
      months: DEFAULT_MONTHS,
      statuses: DEFAULT_STATUSES,
      assignees: [],
    };
  }
}

export async function listRecordsFromSheet(): Promise<SafetyRecord[]> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const sheetName = getRecordsSheetName();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${escapeSheetName(sheetName)}!A2:S5000`,
    valueRenderOption: "FORMATTED_VALUE",
  });

  const rows = res.data.values ?? [];
  const records: SafetyRecord[] = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    const rowNumber = idx + 2;

    const month = (r[0] ?? "").toString().trim();
    const department = (r[1] ?? "").toString().trim();
    const owner = (r[2] ?? "").toString().trim();
    const photoUrl = extractImageCellValue(r[3]?.toString());
    const description = (r[4] ?? "").toString().trim();

    // Skip completely empty rows
    if (!month && !department && !owner && !description && !photoUrl) {
      continue;
    }

    const behaviorFlag = isCheckedCell(r[5]?.toString());
    const unsafeConditionFlag = isCheckedCell(r[6]?.toString());
    const ideaFlag = isCheckedCell(r[7]?.toString());
    const bonusFlag = isCheckedCell(r[8]?.toString());
    const computedScore = calculateSafetyScore({
      behaviorFlag,
      unsafeConditionFlag,
      ideaFlag,
      bonusFlag,
    });
    const parsedScore = Number(r[9]);
    const totalScore = Number.isFinite(parsedScore) && parsedScore > 0 ? parsedScore : computedScore;
    const correctiveAction = (r[10] ?? "").toString().trim();
    const status = normalizeStatus(r[11]?.toString());
    const id = (r[12] ?? "").toString().trim() || `row-${rowNumber}`;
    const afterPhotoUrl = extractImageCellValue(r[13]?.toString());
    const createdAt = (r[14] ?? "").toString().trim() || "";
    const updatedAt = (r[15] ?? "").toString().trim() || "";
    const avatarId = (r[16] ?? "").toString().trim() || undefined;
    const assigneeName = (r[17] ?? "").toString().trim() || undefined;
    const assigneeEmail = (r[18] ?? "").toString().trim() || undefined;

    records.push({
      id,
      rowNumber,
      month,
      department,
      owner,
      photoUrl,
      description,
      behaviorFlag,
      unsafeConditionFlag,
      ideaFlag,
      bonusFlag,
      totalScore,
      correctiveAction,
      status,
      afterPhotoUrl,
      createdAt,
      updatedAt,
      avatarId,
      assigneeName,
      assigneeEmail,
    });
  }

  return records.reverse();
}

export async function createRecordInSheet(
  input: CreateSafetyRecordInput
): Promise<SafetyRecord> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const sheetName = getRecordsSheetName();

  // Ensure tabs exist on first write
  await initializeSpreadsheet();

  const id = `SAF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const now = formatBangkokTimestamp();
  const status = normalizeStatus(input.status ?? "Unfinish");
  const totalScore = calculateSafetyScore(input);

  const rowValues = [
    input.month.trim(),
    input.department.trim(),
    input.owner.trim(),
    input.photoUrl.trim(),
    input.description.trim(),
    input.behaviorFlag ? CHECK_MARK : "",
    input.unsafeConditionFlag ? CHECK_MARK : "",
    input.ideaFlag ? CHECK_MARK : "",
    input.bonusFlag ? CHECK_MARK : "",
    totalScore,
    (input.correctiveAction ?? "").trim(),
    status,
    id,
    (input.afterPhotoUrl ?? "").trim(),
    now,
    now,
    (input.avatarId ?? "").trim(),
    (input.assigneeName ?? "").trim(),
    (input.assigneeEmail ?? "").trim(),
  ];

  const appendRes = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${escapeSheetName(sheetName)}!A:S`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [rowValues] },
  });

  // Replace column J with the exact spreadsheet formula so manual edits in Sheets auto-recalculate
  const updatedRange = appendRes.data.updates?.updatedRange ?? "";
  const rowMatch = updatedRange.match(/![A-Z]+(\d+):/);
  const rowNumber = rowMatch ? Number(rowMatch[1]) : undefined;

  if (rowNumber && Number.isFinite(rowNumber)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${escapeSheetName(sheetName)}!J${rowNumber}`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[buildScoreFormula(rowNumber)]] },
    });
  }

  return {
    id,
    rowNumber,
    month: input.month.trim(),
    department: input.department.trim(),
    owner: input.owner.trim(),
    photoUrl: input.photoUrl.trim(),
    description: input.description.trim(),
    behaviorFlag: Boolean(input.behaviorFlag),
    unsafeConditionFlag: Boolean(input.unsafeConditionFlag),
    ideaFlag: Boolean(input.ideaFlag),
    bonusFlag: Boolean(input.bonusFlag),
    totalScore,
    correctiveAction: (input.correctiveAction ?? "").trim(),
    status,
    afterPhotoUrl: (input.afterPhotoUrl ?? "").trim(),
    createdAt: now,
    updatedAt: now,
    avatarId: input.avatarId?.trim() || undefined,
    assigneeName: input.assigneeName?.trim() || undefined,
    assigneeEmail: input.assigneeEmail?.trim() || undefined,
  };
}

export async function updateRecordInSheet(
  id: string,
  input: UpdateSafetyRecordInput
): Promise<SafetyRecord | null> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const sheetName = getRecordsSheetName();

  const existingRecords = await listRecordsFromSheet();
  const target = existingRecords.find((r) => r.id === id);
  if (!target || !target.rowNumber) {
    return null;
  }

  const now = formatBangkokTimestamp();
  const updated: SafetyRecord = {
    ...target,
    month: input.month !== undefined ? input.month.trim() : target.month,
    department:
      input.department !== undefined ? input.department.trim() : target.department,
    owner: input.owner !== undefined ? input.owner.trim() : target.owner,
    photoUrl: input.photoUrl !== undefined ? input.photoUrl.trim() : target.photoUrl,
    description:
      input.description !== undefined
        ? input.description.trim()
        : target.description,
    behaviorFlag:
      input.behaviorFlag !== undefined ? input.behaviorFlag : target.behaviorFlag,
    unsafeConditionFlag:
      input.unsafeConditionFlag !== undefined
        ? input.unsafeConditionFlag
        : target.unsafeConditionFlag,
    ideaFlag: input.ideaFlag !== undefined ? input.ideaFlag : target.ideaFlag,
    bonusFlag: input.bonusFlag !== undefined ? input.bonusFlag : target.bonusFlag,
    correctiveAction:
      input.correctiveAction !== undefined
        ? input.correctiveAction.trim()
        : target.correctiveAction,
    status:
      input.status !== undefined ? normalizeStatus(input.status) : target.status,
    afterPhotoUrl:
      input.afterPhotoUrl !== undefined
        ? input.afterPhotoUrl.trim()
        : target.afterPhotoUrl,
    assigneeName:
      input.assigneeName !== undefined
        ? input.assigneeName.trim() || undefined
        : target.assigneeName,
    assigneeEmail:
      input.assigneeEmail !== undefined
        ? input.assigneeEmail.trim() || undefined
        : target.assigneeEmail,
    updatedAt: now,
  };

  updated.totalScore = calculateSafetyScore(updated);

  const rowValues = [
    updated.month,
    updated.department,
    updated.owner,
    updated.photoUrl,
    updated.description,
    updated.behaviorFlag ? CHECK_MARK : "",
    updated.unsafeConditionFlag ? CHECK_MARK : "",
    updated.ideaFlag ? CHECK_MARK : "",
    updated.bonusFlag ? CHECK_MARK : "",
    buildScoreFormula(target.rowNumber),
    updated.correctiveAction,
    updated.status,
    updated.id,
    updated.afterPhotoUrl,
    updated.createdAt || now,
    updated.updatedAt,
    updated.avatarId ?? "",
    updated.assigneeName ?? "",
    updated.assigneeEmail ?? "",
  ];

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${escapeSheetName(sheetName)}!A${target.rowNumber}:S${target.rowNumber}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [rowValues] },
  });

  return updated;
}

export async function deleteRecordFromSheet(id: string): Promise<boolean> {
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();
  const sheetName = getRecordsSheetName();

  const existingRecords = await listRecordsFromSheet();
  const target = existingRecords.find((r) => r.id === id);
  if (!target || !target.rowNumber) {
    return false;
  }

  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const sheet = meta.data.sheets?.find((s) => s.properties?.title === sheetName);
  const sheetId = sheet?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) {
    return false;
  }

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

export async function uploadImageToGoogleDrive(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}): Promise<string> {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!folderId) {
    throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured");
  }

  const drive = getDriveClient();
  const createRes = await drive.files.create({
    requestBody: {
      name: params.filename,
      parents: [folderId],
    },
    media: {
      mimeType: params.mimeType,
      body: Readable.from(params.buffer),
    },
    fields: "id",
  });

  const fileId = createRes.data.id;
  if (!fileId) {
    throw new Error("Google Drive did not return a file ID");
  }

  await drive.permissions.create({
    fileId,
    requestBody: {
      role: "reader",
      type: "anyone",
    },
  });

  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;
}
