import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_MONTHS,
  DEFAULT_STATUSES,
  CreateSafetyRecordInput,
  RecordsApiResponse,
  SafetyRecord,
} from "@/types/safety";
import {
  createRecordInSheet,
  getMasterOptionsFromSheet,
  getRecordsSheetName,
  getSpreadsheetId,
  getStorageProvider,
  initializeSpreadsheet,
  isGoogleSheetsConfigured,
  listRecordsFromSheet,
} from "@/lib/google-sheets";
import { createDemoRecord, listDemoRecords } from "@/lib/demo-store";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  getEmailProvider,
  sendAdminPendingScoreEmail,
  sendAssigneeNotificationEmail,
} from "@/lib/mailer";
import { upsertProfileInSheet } from "@/lib/google-sheets-shop";
import { upsertDemoProfile } from "@/lib/shop-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  const configured = isGoogleSheetsConfigured();
  const emailProvider = getEmailProvider();

  try {
    if (!configured) {
      const payload: RecordsApiResponse = {
        records: listDemoRecords(),
        options: {
          departments: DEFAULT_DEPARTMENTS,
          months: DEFAULT_MONTHS,
          statuses: DEFAULT_STATUSES,
          assignees: [
            { name: "จป. วิชาชีพ (ตัวอย่าง)", email: "safety@company.co.th" },
            { name: "หัวหน้าแผนกซ่อมบำรุง (ตัวอย่าง)", email: "maintenance@company.co.th" },
          ],
        },
        mode: "demo",
        storageProvider: getStorageProvider(),
        emailProvider,
        sheetName: getRecordsSheetName(),
      };
      return NextResponse.json(payload);
    }

    let records: SafetyRecord[];
    try {
      records = await listRecordsFromSheet();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Unable to parse range")) {
        await initializeSpreadsheet();
        records = await listRecordsFromSheet();
      } else {
        throw err;
      }
    }

    const options = await getMasterOptionsFromSheet();

    metric("safety.records.fetched", 1, { outcome: "success", mode: "google-sheets" });
    metric("safety.sheets.duration_ms", performance.now() - startedAt, {
      operation: "list",
    });

    const payload: RecordsApiResponse = {
      records,
      options,
      mode: "google-sheets",
      storageProvider: getStorageProvider(),
      emailProvider,
      sheetName: getRecordsSheetName(),
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${getSpreadsheetId()}/edit`,
    };

    return NextResponse.json(payload);
  } catch (error) {
    metric("safety.records.fetched", 1, { outcome: "error", mode: "google-sheets" });
    const message =
      error instanceof Error ? error.message : "Failed to load safety records";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const body = (await request.json()) as Partial<CreateSafetyRecordInput>;

    if (!body.month?.trim() || !body.department?.trim() || !body.owner?.trim()) {
      return NextResponse.json(
        { error: "กรุณากรอก เดือน, แผนก และ เจ้าของผลงาน ให้ครบถ้วน" },
        { status: 400 }
      );
    }

    if (!body.description?.trim()) {
      return NextResponse.json(
        { error: "กรุณากรอกรายละเอียดรูปภาพ/เหตุการณ์" },
        { status: 400 }
      );
    }

    const isAdmin = await isAdminAuthenticated();

    const input: CreateSafetyRecordInput = {
      month: body.month,
      department: body.department,
      owner: body.owner,
      photoUrl: body.photoUrl ?? "",
      description: body.description,
      behaviorFlag: isAdmin ? Boolean(body.behaviorFlag) : false,
      unsafeConditionFlag: isAdmin ? Boolean(body.unsafeConditionFlag) : false,
      ideaFlag: isAdmin ? Boolean(body.ideaFlag) : false,
      bonusFlag: isAdmin ? Boolean(body.bonusFlag) : false,
      correctiveAction: body.correctiveAction ?? "",
      status: isAdmin ? (body.status ?? "Unfinish") : "Unfinish",
      afterPhotoUrl: isAdmin ? (body.afterPhotoUrl ?? "") : "",
      avatarId: body.avatarId ?? "",
      assigneeName: body.assigneeName ?? "",
      assigneeEmail: body.assigneeEmail ?? "",
    };

    if (!isGoogleSheetsConfigured()) {
      const created = createDemoRecord(input);
      if (input.avatarId) {
        upsertDemoProfile({
          name: input.owner,
          department: input.department,
          avatarId: input.avatarId,
        });
      }
      const [emailResult, adminEmailResult] = await Promise.all([
        sendAssigneeNotificationEmail(created, "submitted"),
        !isAdmin ? sendAdminPendingScoreEmail(created) : Promise.resolve(undefined),
      ]);
      return NextResponse.json(
        { record: created, emailResult, adminEmailResult, mode: "demo" },
        { status: 201 }
      );
    }

    const created = await createRecordInSheet(input);
    if (input.avatarId) {
      await upsertProfileInSheet({
        name: input.owner,
        department: input.department,
        avatarId: input.avatarId,
      }).catch(() => {});
    }
    metric("safety.records.created", 1, {
      outcome: "success",
      department: input.department.slice(0, 40),
    });
    metric("safety.sheets.duration_ms", performance.now() - startedAt, {
      operation: "create",
    });

    const [emailResult, adminEmailResult] = await Promise.all([
      sendAssigneeNotificationEmail(created, "submitted"),
      !isAdmin ? sendAdminPendingScoreEmail(created) : Promise.resolve(undefined),
    ]);

    return NextResponse.json(
      { record: created, emailResult, adminEmailResult, mode: "google-sheets" },
      { status: 201 }
    );
  } catch (error) {
    metric("safety.records.created", 1, { outcome: "error" });
    const message =
      error instanceof Error ? error.message : "Failed to create safety record";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
