"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Database,
  ExternalLink,
  HardDrive,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";

interface SettingsViewProps {
  mode: "google-sheets" | "demo";
  storageProvider: "vercel-blob" | "google-drive" | "inline-thumbnail";
  emailProvider: "resend" | "smtp" | "none";
  sheetName: string;
  spreadsheetUrl?: string;
  isAdmin: boolean;
  onRequestAdminLogin: () => void;
  onAdminLogout: () => Promise<void>;
  onSetupSuccess: (message: string) => Promise<void>;
}

export function SettingsView({
  mode,
  storageProvider,
  emailProvider,
  sheetName,
  spreadsheetUrl,
  isAdmin,
  onRequestAdminLogin,
  onAdminLogout,
  onSetupSuccess,
}: SettingsViewProps) {
  const [initializing, setInitializing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleInitSheet() {
    setInitializing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        spreadsheetTitle?: string;
        createdTabs?: string[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถสร้างโครงสร้าง Google Sheet ได้");
      }

      const tabsText =
        data.createdTabs && data.createdTabs.length > 0
          ? `สร้างแท็บใหม่: ${data.createdTabs.join(", ")}`
          : "ตรวจสอบโครงสร้างแท็บครบถ้วนแล้ว";

      setStatusMsg({
        type: "success",
        text: `เชื่อมต่อไฟล์ "${data.spreadsheetTitle}" สำเร็จ (${tabsText})`,
      });
      await onSetupSuccess("เตรียมโครงสร้าง Google Sheet เรียบร้อยแล้ว");
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "เกิดข้อผิดพลาด",
      });
    } finally {
      setInitializing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Admin Access Card */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              isAdmin
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isAdmin ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {isAdmin ? "เข้าสู่ระบบในฐานะ Admin แล้ว" : "สิทธิ์ผู้ใช้งานทั่วไป (พนักงาน)"}
            </h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? "สามารถตรวจให้คะแนน อัปเดตสถานะ ลบรายการ และตั้งค่า Google Sheet ได้"
                : "เข้าสู่ระบบ Admin เพื่อตรวจให้คะแนนผลงานที่พนักงานส่งเข้ามา"}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => void onAdminLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            ออกจากระบบ Admin
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Lock className="h-4 w-4" />
            เข้าสู่ระบบ Admin
          </button>
        )}
      </div>

      {/* Live Status Card */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Database className="h-5 w-5 text-emerald-600" />
          สถานะการเชื่อมต่อฐานข้อมูล (Google Sheets)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">โหมดฐานข้อมูล</p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  mode === "google-sheets" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span className="text-sm font-bold text-slate-900">
                {mode === "google-sheets"
                  ? "Google Sheets (Live)"
                  : "Demo Mode"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              แท็บหลัก: <code className="font-mono">{sheetName}</code>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">ที่เก็บรูปภาพ</p>
            <div className="mt-1 flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-bold text-slate-900">
                {storageProvider === "vercel-blob"
                  ? "Vercel Blob"
                  : storageProvider === "google-drive"
                  ? "Google Drive"
                  : "Inline Thumbnail"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {storageProvider === "inline-thumbnail"
                ? "แนะนำเปิด Vercel Blob"
                : "พร้อมอัปโหลดรูปความละเอียดสูง"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">ระบบแจ้งเตือนอีเมล</p>
            <div className="mt-1 flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-600" />
              <span className="text-sm font-bold text-slate-900">
                {emailProvider === "resend"
                  ? "Resend API (พร้อมส่ง)"
                  : emailProvider === "smtp"
                  ? "SMTP บริษัท (พร้อมส่ง)"
                  : "ยังไม่ตั้งค่า"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              เพิ่มรายชื่อผู้รับผิดชอบในแท็บ <code className="font-mono">choice</code> (คอลัมน์ G–H)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={initializing || mode !== "google-sheets" || !isAdmin}
            onClick={handleInitSheet}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {initializing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            สร้าง/ตรวจสอบหัวตารางใน Google Sheet อัตโนมัติ
          </button>

          {spreadsheetUrl && (
            <a
              href={spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              เปิดไฟล์ Google Sheet
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm ${
              statusMsg.type === "success"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* Vercel Env Vars Checklist */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-emerald-600" />
          ตัวแปร Environment Variables ที่ต้องตั้งค่าบน Vercel
        </h3>
        <ul className="space-y-2 text-xs text-slate-600">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                ADMIN_PASSWORD
              </code>{" "}
              — รหัสผ่านสำหรับ Admin ล็อกอินเข้ามาตรวจให้คะแนนและอัปเดตสถานะ
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                GOOGLE_SPREADSHEET_ID
              </code>{" "}
              — รหัสไฟล์จาก URL ของ Google Sheets (และกด Share ให้ Service Account เป็น Editor)
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                GOOGLE_SERVICE_ACCOUNT_EMAIL
              </code>{" "}
              — อีเมลของ Google Service Account
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                GOOGLE_PRIVATE_KEY
              </code>{" "}
              — Private Key จากไฟล์ JSON ของ Service Account
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                BLOB_READ_WRITE_TOKEN
              </code>{" "}
              — (แนะนำ) เปิดใช้ที่ Vercel Dashboard &rarr; Storage &rarr; Blob เพื่อเก็บรูปภาพ
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <span>
              <code className="font-mono font-semibold text-slate-900">
                RESEND_API_KEY
              </code>{" "}
              (หรือ{" "}
              <code className="font-mono font-semibold text-slate-900">
                SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS
              </code>
              ) — สำหรับส่งอีเมลแจ้งเตือนผู้รับผิดชอบอัตโนมัติ
            </span>
          </li>
        </ul>
      </div>

      {/* Mobile PWA Guide */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-emerald-600" />
          วิธีติดตั้งเป็นแอปบนหน้าจอมือถือ (Mobile App / PWA)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
          <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/70">
            <p className="font-bold text-slate-900 mb-1">Android (Chrome)</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>เปิดลิงก์เว็บแอปนี้ด้วย Google Chrome</li>
              <li>แตะเมนูจุด 3 จุดมุมขวาบน (⋮)</li>
              <li>
                เลือก <strong>Add to Home screen / ติดตั้งแอป</strong>
              </li>
            </ol>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/70">
            <p className="font-bold text-slate-900 mb-1">iPhone / iPad (Safari)</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>เปิดลิงก์เว็บแอปนี้ด้วย Safari</li>
              <li>แตะปุ่ม Share (กล่องสี่เหลี่ยมมีลูกศรชี้ขึ้น)</li>
              <li>
                เลื่อนลงแล้วเลือก <strong>Add to Home Screen</strong>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
