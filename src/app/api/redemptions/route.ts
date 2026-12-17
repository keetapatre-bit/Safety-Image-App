import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  isGoogleSheetsConfigured,
  listRecordsFromSheet,
} from "@/lib/google-sheets";
import {
  createRedemptionInSheet,
  listChampionsFromSheet,
  listRedemptionsFromSheet,
  listRewardsFromSheet,
} from "@/lib/google-sheets-shop";
import { listDemoRecords } from "@/lib/demo-store";
import {
  createDemoRedemption,
  listDemoChampions,
  listDemoRedemptions,
  listDemoRewards,
} from "@/lib/shop-store";
import { sendAdminRedemptionEmail } from "@/lib/mailer";
import { RedemptionLineItem } from "@/types/safety";

export const dynamic = "force-dynamic";

function normalizeName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      userName?: string;
      department?: string;
      items?: Array<{ rewardId: string; qty: number }>;
    };

    const userName = (body.userName ?? "").replace(/\s+/g, " ").trim();
    const department = (body.department ?? "").trim();
    const requested = body.items ?? [];

    if (!userName) {
      return NextResponse.json(
        { error: "กรุณาเลือกหรือระบุชื่อพนักงานก่อนขอแลกของรางวัล" },
        { status: 400 }
      );
    }

    if (!Array.isArray(requested) || requested.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกของรางวัลอย่างน้อย 1 รายการ" },
        { status: 400 }
      );
    }

    const configured = isGoogleSheetsConfigured();
    const [records, rewards, redemptions, champions] = configured
      ? await Promise.all([
          listRecordsFromSheet(),
          listRewardsFromSheet(),
          listRedemptionsFromSheet(),
          listChampionsFromSheet(),
        ])
      : [
          listDemoRecords(),
          listDemoRewards(),
          listDemoRedemptions(),
          listDemoChampions(),
        ];

    // Calculate user's current available spendable points (Race Score - Approved - Pending Reserved)
    const userKey = normalizeName(userName);
    const totalEarned = records
      .filter((r) => normalizeName(r.owner) === userKey)
      .reduce((sum, r) => sum + r.totalScore, 0);

    const usedOrReservedPoints = redemptions
      .filter(
        (o) =>
          normalizeName(o.userName) === userKey &&
          (o.status === "approved" || o.status === "pending")
      )
      .reduce((sum, o) => sum + o.totalCost, 0);

    const availablePoints = Math.max(0, totalEarned - usedOrReservedPoints);

    // Check available stock (catalog stock - pending reservations)
    const reservedStockByReward = new Map<string, number>();
    for (const o of redemptions) {
      if (o.status !== "pending") continue;
      for (const it of o.items) {
        reservedStockByReward.set(
          it.rewardId,
          (reservedStockByReward.get(it.rewardId) ?? 0) + it.qty
        );
      }
    }

    const lineItems: RedemptionLineItem[] = [];
    let totalCost = 0;
    let specialQty = 0;

    for (const reqItem of requested) {
      const qty = Math.floor(Number(reqItem.qty) || 0);
      if (qty <= 0) continue;

      const reward = rewards.find((r) => r.id === reqItem.rewardId && r.active);
      if (!reward) {
        return NextResponse.json(
          { error: "ไม่พบของรางวัลที่เลือก หรือของรางวัลถูกปิดใช้งานแล้ว" },
          { status: 400 }
        );
      }

      const reserved = reservedStockByReward.get(reward.id) ?? 0;
      const effectiveStock = Math.max(0, reward.stock - reserved);
      if (qty > effectiveStock) {
        return NextResponse.json(
          {
            error: `"${reward.name}" คงเหลือพร้อมแลก ${effectiveStock} ชิ้น (ไม่พอสำหรับ ${qty} ชิ้น)`,
          },
          { status: 400 }
        );
      }

      if (reward.tier === "special") {
        specialQty += qty;
      } else {
        totalCost += reward.cost * qty;
      }

      lineItems.push({
        rewardId: reward.id,
        name: reward.name,
        tier: reward.tier,
        qty,
        cost: reward.tier === "special" ? 0 : reward.cost,
      });
    }

    if (lineItems.length === 0) {
      return NextResponse.json(
        { error: "ไม่มีรายการของรางวัลที่ถูกต้อง" },
        { status: 400 }
      );
    }

    // Validate special champion prize privilege
    let championGrantId: string | undefined;
    if (specialQty > 0) {
      if (specialQty > 1) {
        return NextResponse.json(
          { error: "สามารถเลือกรางวัลใหญ่พิเศษได้ 1 ชิ้นต่อสิทธิ์แชมป์ประจำเดือนเท่านั้น" },
          { status: 400 }
        );
      }
      const grant = champions.find(
        (c) =>
          normalizeName(c.winnerName) === userKey && c.status === "available"
      );
      if (!grant) {
        return NextResponse.json(
          {
            error:
              "คุณยังไม่มีสิทธิ์เลือกรางวัลใหญ่พิเศษ (เฉพาะผู้ชนะอันดับ 1 ประจำเดือนที่ Admin ประกาศผลเท่านั้น)",
          },
          { status: 403 }
        );
      }
      championGrantId = grant.id;
    }

    // Validate regular points
    if (totalCost > availablePoints) {
      return NextResponse.json(
        {
          error: `คะแนนแลกของคงเหลือไม่พอ (มี ${availablePoints} คะแนน แต่ต้องใช้ ${totalCost} คะแนน)`,
        },
        { status: 400 }
      );
    }

    const order = configured
      ? await createRedemptionInSheet({
          userName,
          department,
          items: lineItems,
          totalCost,
          championGrantId,
        })
      : createDemoRedemption({
          userName,
          department,
          items: lineItems,
          totalCost,
          championGrantId,
        });

    metric("safety.redemptions.created", 1, {
      outcome: "success",
      vip: championGrantId ? "true" : "false",
    });

    const emailResult = await sendAdminRedemptionEmail(order);

    return NextResponse.json({ order, emailResult }, { status: 201 });
  } catch (error) {
    metric("safety.redemptions.created", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "ส่งคำขอแลกของรางวัลไม่สำเร็จ",
      },
      { status: 500 }
    );
  }
}
