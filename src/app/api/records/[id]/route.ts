import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { UpdateSafetyRecordInput } from "@/types/safety";
import {
  deleteRecordFromSheet,
  isGoogleSheetsConfigured,
  updateRecordInSheet,
} from "@/lib/google-sheets";
import { deleteDemoRecord, updateDemoRecord } from "@/lib/demo-store";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { sendAssigneeNotificationEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = performance.now();

  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json(
        { error: "เฉพาะ Admin เท่านั้นที่สามารถให้คะแนนหรือแก้ไขสถานะได้" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = (await request.json()) as UpdateSafetyRecordInput;

    if (!isGoogleSheetsConfigured()) {
      const updated = updateDemoRecord(id, body);
      if (!updated) {
        return NextResponse.json({ error: "ไม่พบรายการที่ต้องการแก้ไข" }, { status: 404 });
      }
      const emailResult = body.notifyAssignee
        ? await sendAssigneeNotificationEmail(updated, "reassigned")
        : undefined;
      return NextResponse.json({ record: updated, emailResult, mode: "demo" });
    }

    const updated = await updateRecordInSheet(id, body);
    if (!updated) {
      return NextResponse.json({ error: "ไม่พบรายการใน Google Sheets" }, { status: 404 });
    }

    metric("safety.records.updated", 1, { outcome: "success" });
    metric("safety.sheets.duration_ms", performance.now() - startedAt, {
      operation: "update",
    });

    const emailResult = body.notifyAssignee
      ? await sendAssigneeNotificationEmail(updated, "reassigned")
      : undefined;

    return NextResponse.json({
      record: updated,
      emailResult,
      mode: "google-sheets",
    });
  } catch (error) {
    metric("safety.records.updated", 1, { outcome: "error" });
    const message =
      error instanceof Error ? error.message : "Failed to update record";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json(
        { error: "เฉพาะ Admin เท่านั้นที่สามารถลบรายการได้" },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    if (!isGoogleSheetsConfigured()) {
      const deleted = deleteDemoRecord(id);
      if (!deleted) {
        return NextResponse.json({ error: "ไม่พบรายการที่ต้องการลบ" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, mode: "demo" });
    }

    const deleted = await deleteRecordFromSheet(id);
    if (!deleted) {
      return NextResponse.json({ error: "ไม่พบรายการใน Google Sheets" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, mode: "google-sheets" });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete record";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
