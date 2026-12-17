import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import { createRewardInSheet } from "@/lib/google-sheets-shop";
import { createDemoReward } from "@/lib/shop-store";
import { RewardTier } from "@/types/safety";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "เฉพาะ Admin เท่านั้นที่สามารถเพิ่มของรางวัลได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      tier?: RewardTier;
      cost?: number;
      stock?: number;
      imageUrl?: string;
    };

    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อของรางวัล" },
        { status: 400 }
      );
    }

    const tier: RewardTier =
      body.tier === "small" ||
      body.tier === "medium" ||
      body.tier === "large" ||
      body.tier === "special"
        ? body.tier
        : "small";

    const defaultCost =
      tier === "small" ? 3 : tier === "medium" ? 5 : tier === "large" ? 10 : 0;
    const cost =
      tier === "special"
        ? 0
        : body.cost !== undefined
        ? Math.max(0, Number(body.cost))
        : defaultCost;
    const stock = Math.max(0, Number(body.stock ?? 1));

    const input = {
      name: body.name,
      tier,
      cost,
      stock,
      imageUrl: body.imageUrl ?? "",
    };

    const reward = isGoogleSheetsConfigured()
      ? await createRewardInSheet(input)
      : createDemoReward(input);

    return NextResponse.json({ reward }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create reward" },
      { status: 500 }
    );
  }
}
