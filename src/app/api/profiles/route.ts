import { NextResponse } from "next/server";
import { isGoogleSheetsConfigured } from "@/lib/google-sheets";
import { upsertProfileInSheet } from "@/lib/google-sheets-shop";
import { upsertDemoProfile } from "@/lib/shop-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      department?: string;
      avatarId?: string;
    };

    const name = (body.name ?? "").replace(/\s+/g, " ").trim();
    if (!name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อพนักงาน" },
        { status: 400 }
      );
    }

    const input = {
      name,
      department: (body.department ?? "").trim(),
      avatarId: (body.avatarId ?? "").trim(),
    };

    const profile = isGoogleSheetsConfigured()
      ? await upsertProfileInSheet(input)
      : upsertDemoProfile(input);

    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save profile" },
      { status: 500 }
    );
  }
}
