import { NextResponse } from "next/server";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import {
  listChampionsFromSheet,
  listProfilesFromSheet,
  listRedemptionsFromSheet,
  listRewardsFromSheet,
} from "@/lib/google-sheets-shop";
import {
  listDemoChampions,
  listDemoProfiles,
  listDemoRedemptions,
  listDemoRewards,
} from "@/lib/shop-store";
import { getAdminNotifyEmail } from "@/lib/mailer";
import { ShopApiResponse } from "@/types/safety";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isGoogleSheetsConfigured();
  const adminNotifyEmail = getAdminNotifyEmail();

  try {
    if (!configured) {
      const payload: ShopApiResponse = {
        rewards: listDemoRewards(),
        redemptions: listDemoRedemptions(),
        champions: listDemoChampions(),
        profiles: listDemoProfiles(),
        mode: "demo",
        adminNotifyEmail,
      };
      return NextResponse.json(payload);
    }

    const [rewards, redemptions, champions, profiles] = await Promise.all([
      listRewardsFromSheet(),
      listRedemptionsFromSheet(),
      listChampionsFromSheet(),
      listProfilesFromSheet(),
    ]);

    const payload: ShopApiResponse = {
      rewards,
      redemptions,
      champions,
      profiles,
      mode: "google-sheets",
      adminNotifyEmail,
    };
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load shop data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
