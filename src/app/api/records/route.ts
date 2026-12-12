import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_MONTHS,
  DEFAULT_STATUSES,
  CreateSafetyRecordInput,
  RecordsApiResponse,
} from "@/types/safety";
import {
  createRecordInSheet,
  getMasterOptionsFromSheet,
  getRecordsSheetName,
  getSpreadsheetId,
  getStorageProvider,
  isGoogleSheetsConfigured,
  listRecordsFromSheet,
} from "@/lib/google-sheets";
import { createDemoRecord, listDemoRecords } from "@/lib/demo-store";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  const configured = isGoogleSheetsConfigured();

  try {
    if (!configured) {
      const payload: RecordsApiResponse = {
        records: listDemoRecords(),
        options: {
          departments: DEFAULT_DEPARTMENTS,
          months: DEFAULT_MONTHS,
          statuses: DEFAULT_STATUSES,
        },
        mode: "demo",
        storageProvider: getStorageProvider(),
        sheetName: getRecordsSheetName(),
      };
      return NextResponse.json(payload);
    }

    const [records, options] = await Promise.all([
      listRecordsFromSheet(),
      getMasterOptionsFromSheet(),
    ]);

    metric("safety.records.fetched", 1, { outcome: "success", mode: "google-sheets" });
    metric("safety.sheets.duration_ms", performance.now() - startedAt, {
      operation: "list",
    });

    const payload: RecordsApiResponse = {
      records,
      options,
      mode: "google-sheets",
      storageProvider: getStorageProvider(),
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

    // Only authenticated Admin can assign scores or custom statuses during submission.
    // Employee submissions always start with 0 score (pending Admin review) and "Unfinish" status.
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
    };

    if (!isGoogleSheetsConfigured()) {
      const created = createDemoRecord(input);
      return NextResponse.json({ record: created, mode: "demo" }, { status: 201 });
    }

    const created = await createRecordInSheet(input);
    metric("safety.records.created", 1, {
      outcome: "success",
      department: input.department.slice(0, 40),
    });
    metric("safety.sheets.duration_ms", performance.now() - startedAt, {
      operation: "create",
    });

    return NextResponse.json(
      { record: created, mode: "google-sheets" },
      { status: 201 }
    );
  } catch (error) {
    metric("safety.records.created", 1, { outcome: "error" });
    const message =
      error instanceof Error ? error.message : "Failed to create safety record";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
