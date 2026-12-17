import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import {
  createChampionsInSheet,
  deleteChampionFromSheet,
} from "@/lib/google-sheets-shop";
import { createDemoChampions, deleteDemoChampion } from "@/lib/shop-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถประกาศผลแชมป์ประจำเดือนได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      month?: string;
      winners?: Array<{ name: string; score: number }>;
    };

    const month = (body.month ?? "").trim();
    const winners = (body.winners ?? []).filter((w) => w.name?.trim());

    if (!month || winners.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกเดือนและเลือกผู้ชนะอย่างน้อย 1 คน" },
        { status: 400 }
      );
    }

    const created = isGoogleSheetsConfigured()
      ? await createChampionsInSheet(month, winners)
      : createDemoChampions(month, winners);

    return NextResponse.json({ champions: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "ไม่สามารถประกาศผลแชมป์ได้",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถลบประกาศแชมป์ได้" },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const ok = isGoogleSheetsConfigured()
      ? await deleteChampionFromSheet(id)
      : deleteDemoChampion(id);

    if (!ok) {
      return NextResponse.json({ error: "ไม่พบรายการแชมป์นี้" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Delete failed" },
      { status: 500 }
    );
  }
}
