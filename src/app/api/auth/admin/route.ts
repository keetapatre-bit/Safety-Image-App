import { NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  isAdminAuthenticated,
  isUsingDefaultAdminPassword,
  setAdminSessionCookie,
  verifyAdminPassword,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const isAdmin = await isAdminAuthenticated();
  return NextResponse.json({
    isAdmin,
    usingDefaultPassword: isUsingDefaultAdminPassword(),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = body.password ?? "";

    if (!password.trim()) {
      return NextResponse.json(
        { error: "กรุณากรอกรหัสผ่าน Admin" },
        { status: 400 }
      );
    }

    if (!verifyAdminPassword(password)) {
      return NextResponse.json(
        { error: "รหัสผ่าน Admin ไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    await setAdminSessionCookie();
    return NextResponse.json({ ok: true, isAdmin: true });
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถเข้าสู่ระบบ Admin ได้" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true, isAdmin: false });
}
