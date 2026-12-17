import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import { updateRedemptionStatusInSheet } from "@/lib/google-sheets-shop";
import { updateDemoRedemptionStatus } from "@/lib/shop-store";
import { RedemptionStatus } from "@/types/safety";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถอนุมัติหรือปฏิเสธคำขอแลกของรางวัลได้" },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { status?: RedemptionStatus };
    const status = body.status;

    if (status !== "approved" && status !== "rejected") {
      return NextResponse.json(
        { error: "สถานะไม่ถูกต้อง (ต้องเป็น approved หรือ rejected)" },
        { status: 400 }
      );
    }

    const updated = isGoogleSheetsConfigured()
      ? await updateRedemptionStatusInSheet(id, status)
      : updateDemoRedemptionStatus(id, status);

    if (!updated) {
      return NextResponse.json(
        { error: "ไม่พบคำขอแลกของรางวัลนี้" },
        { status: 404 }
      );
    }

    metric("safety.redemptions.decided", 1, { status });
    return NextResponse.json({ order: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "ไม่สามารถอัปเดตสถานะได้",
      },
      { status: 500 }
    );
  }
}
