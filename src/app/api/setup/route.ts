import { NextResponse } from "next/server";
import {
  getChoiceSheetName,
  getRecordsSheetName,
  getSpreadsheetId,
  getStorageProvider,
  initializeSpreadsheet,
  isGoogleSheetsConfigured,
} from "@/lib/google-sheets";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isGoogleSheetsConfigured();
  return NextResponse.json({
    configured,
    mode: configured ? "google-sheets" : "demo",
    storageProvider: getStorageProvider(),
    recordsSheetName: getRecordsSheetName(),
    choiceSheetName: getChoiceSheetName(),
    spreadsheetUrl: configured
      ? `https://docs.google.com/spreadsheets/d/${getSpreadsheetId()}/edit`
      : null,
  });
}

export async function POST() {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบ Admin ก่อนตั้งค่าโครงสร้าง Google Sheet" },
      { status: 403 }
    );
  }

  if (!isGoogleSheetsConfigured()) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า Environment Variables ของ Google Sheets (GOOGLE_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY)",
      },
      { status: 400 }
    );
  }

  try {
    const result = await initializeSpreadsheet();
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to initialize Google Sheet";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
