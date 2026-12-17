import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import {
  deleteRewardFromSheet,
  updateRewardInSheet,
} from "@/lib/google-sheets-shop";
import { deleteDemoReward, updateDemoReward } from "@/lib/shop-store";
import { RewardItem } from "@/types/safety";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถแก้ไขของรางวัลได้" },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<Omit<RewardItem, "id">>;

    const updated = isGoogleSheetsConfigured()
      ? await updateRewardInSheet(id, body)
      : updateDemoReward(id, body);

    if (!updated) {
      return NextResponse.json({ error: "ไม่พบของรางวัลนี้" }, { status: 404 });
    }
    return NextResponse.json({ reward: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update reward" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถลบของรางวัลได้" },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const ok = isGoogleSheetsConfigured()
      ? await deleteRewardFromSheet(id)
      : deleteDemoReward(id);

    if (!ok) {
      return NextResponse.json({ error: "ไม่พบของรางวัลนี้" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete reward" },
      { status: 500 }
    );
  }
}
