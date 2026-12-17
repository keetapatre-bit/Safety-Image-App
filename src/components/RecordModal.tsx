/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef, useState } from "react";
import { Loader2, Lock, Mail, Save, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import {
  EmailSendResult,
  MasterOptions,
  SafetyRecord,
  SafetyStatus,
  calculateSafetyScore,
} from "@/types/safety";
import { compressImageFile } from "@/lib/image-compress";
import { StatusBadge } from "./RecordList";

interface RecordModalProps {
  record: SafetyRecord;
  options: MasterOptions;
  storageProvider: "vercel-blob" | "google-drive" | "inline-thumbnail";
  emailProvider: "resend" | "smtp" | "none";
  isAdmin: boolean;
  onRequestAdminLogin: () => void;
  onClose: () => void;
  onUpdated: (message: string) => Promise<void>;
}

function isRenderableImage(url: string): boolean {
  return (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:image/")
  );
}

export function RecordModal({
  record,
  options,
  storageProvider,
  emailProvider,
  isAdmin,
  onRequestAdminLogin,
  onClose,
  onUpdated,
}: RecordModalProps) {
  const [status, setStatus] = useState<SafetyStatus>(record.status);
  const [correctiveAction, setCorrectiveAction] = useState<string>(
    record.correctiveAction
  );
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string>(
    record.afterPhotoUrl
  );
  const [behaviorFlag, setBehaviorFlag] = useState<boolean>(record.behaviorFlag);
  const [unsafeConditionFlag, setUnsafeConditionFlag] = useState<boolean>(
    record.unsafeConditionFlag
  );
  const [ideaFlag, setIdeaFlag] = useState<boolean>(record.ideaFlag);
  const [bonusFlag, setBonusFlag] = useState<boolean>(record.bonusFlag);

  const initialInList = options.assignees.some(
    (a) => a.email === record.assigneeEmail
  );
  const [assigneeKey, setAssigneeKey] = useState<string>(
    record.assigneeEmail
      ? initialInList
        ? record.assigneeEmail
        : "__CUSTOM__"
      : ""
  );
  const [customAssigneeName, setCustomAssigneeName] = useState<string>(
    initialInList ? "" : record.assigneeName ?? ""
  );
  const [customAssigneeEmail, setCustomAssigneeEmail] = useState<string>(
    initialInList ? "" : record.assigneeEmail ?? ""
  );
  const [notifyAssignee, setNotifyAssignee] = useState<boolean>(false);

  const [uploading, setUploading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const liveScore = calculateSafetyScore({
    behaviorFlag,
    unsafeConditionFlag,
    ideaFlag,
    bonusFlag,
  });

  async function handleAfterPhotoUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const compressionOptions =
        storageProvider === "inline-thumbnail"
          ? { maxDimension: 360, quality: 0.55 }
          : { maxDimension: 1280, quality: 0.8 };
      const compressed = await compressImageFile(file, compressionOptions);
      const fd = new FormData();
      fd.append("file", compressed);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "อัปโหลดรูปหลังแก้ไขไม่สำเร็จ");
      }
      setAfterPhotoUrl(data.url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างอัปโหลด"
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setErrorMsg(null);

    let assigneeName = "";
    let assigneeEmail = "";
    if (assigneeKey === "__CUSTOM__") {
      assigneeName = customAssigneeName.trim() || customAssigneeEmail.trim();
      assigneeEmail = customAssigneeEmail.trim();
    } else if (assigneeKey) {
      const found = options.assignees.find((a) => a.email === assigneeKey);
      if (found) {
        assigneeName = found.name;
        assigneeEmail = found.email;
      }
    }

    try {
      const res = await fetch(`/api/records/${encodeURIComponent(record.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          correctiveAction,
          afterPhotoUrl,
          behaviorFlag,
          unsafeConditionFlag,
          ideaFlag,
          bonusFlag,
          assigneeName,
          assigneeEmail,
          notifyAssignee: Boolean(notifyAssignee && assigneeEmail),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        emailResult?: EmailSendResult;
      };
      if (!res.ok) {
        throw new Error(data.error || "บันทึกการแก้ไขไม่สำเร็จ");
      }
      let msg = `บันทึกคะแนน (${liveScore} คะแนน) และสถานะเรียบร้อยแล้ว`;
      if (data.emailResult?.sent && data.emailResult.recipient) {
        msg += ` • ส่งอีเมลแจ้ง ${data.emailResult.recipient} แล้ว`;
      } else if (notifyAssignee && data.emailResult && !data.emailResult.sent) {
        msg += ` • (ส่งเมลไม่สำเร็จ: ${data.emailResult.error ?? "ตรวจสอบการตั้งค่าเมล"})`;
      }
      await onUpdated(msg);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "อัปเดตไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const ok = window.confirm(
      `ยืนยันลบรายการของ "${record.owner}" ออกจากฐานข้อมูล?`
    );
    if (!ok) return;

    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/records/${encodeURIComponent(record.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ลบรายการไม่สำเร็จ");
      }
      await onUpdated("ลบรายการเรียบร้อยแล้ว");
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur px-5 py-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              {record.department} • {record.month}
            </p>
            <h3 className="text-base font-bold text-slate-900">
              {record.owner || "ไม่ระบุเจ้าของผลงาน"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Before Photo */}
          {isRenderableImage(record.photoUrl) ? (
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={record.photoUrl}
                alt="รูปภาพกิจกรรม"
                className="w-full max-h-72 object-contain"
              />
            </div>
          ) : record.photoUrl ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-semibold text-amber-800">
              ประเภทหลักฐาน: {record.photoUrl}
            </div>
          ) : null}

          {/* Description */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1">
              รายละเอียดรูปภาพ / เหตุการณ์
            </p>
            <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {record.description}
            </p>
          </div>

          {!isAdmin ? (
            /* Read-only view for employees */
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    ผลการประเมินคะแนนจาก Admin
                  </span>
                  {record.totalScore === 0 ? (
                    <span className="rounded-full bg-violet-100 px-3 py-0.5 text-xs font-bold text-violet-800">
                      รอ Admin ตรวจให้คะแนน
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-bold text-white">
                      {record.totalScore} คะแนน
                    </span>
                  )}
                </div>

                {record.totalScore > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {record.behaviorFlag && (
                      <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                        ✓ พฤติกรรมความปลอดภัย/เสี่ยง (+1)
                      </span>
                    )}
                    {record.unsafeConditionFlag && (
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                        ✓ สภาพการณ์ที่ไม่ปลอดภัย (+2)
                      </span>
                    )}
                    {record.ideaFlag && (
                      <span className="rounded-lg bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-800">
                        ✓ เสนอแนะไอเดีย/กิจกรรม (+3)
                      </span>
                    )}
                    {record.bonusFlag && (
                      <span className="rounded-lg bg-fuchsia-100 px-2.5 py-1 text-xs font-medium text-fuchsia-800">
                        ✓ โบนัส (+1)
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                  <span className="text-xs font-semibold text-slate-600">
                    สถานะการแก้ไข
                  </span>
                  <StatusBadge status={record.status} />
                </div>

                {(record.assigneeName || record.assigneeEmail) && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                    <span className="text-xs font-semibold text-slate-600">
                      ผู้รับผิดชอบ
                    </span>
                    <span className="text-xs font-bold text-indigo-700">
                      📧 {record.assigneeName || record.assigneeEmail}
                    </span>
                  </div>
                )}
              </div>

              {record.correctiveAction && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    ข้อเสนอแนะ / การแก้ไข
                  </p>
                  <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800 whitespace-pre-line">
                    {record.correctiveAction}
                  </p>
                </div>
              )}

              {isRenderableImage(record.afterPhotoUrl) && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">
                    รูปภาพหลังแก้ไข
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200">
                    <img
                      src={record.afterPhotoUrl}
                      alt="รูปหลังแก้ไข"
                      className="w-full max-h-56 object-contain bg-slate-50"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onRequestAdminLogin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
              >
                <Lock className="h-4 w-4" />
                สำหรับ Admin: เข้าสู่ระบบเพื่อตรวจให้คะแนนและแก้ไขสถานะ
              </button>
            </div>
          ) : (
            /* Admin review & scoring controls */
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    ตรวจและให้คะแนน (Admin)
                  </p>
                  <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-bold text-white">
                    รวม {liveScore} คะแนน
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={behaviorFlag}
                      onChange={(e) => setBehaviorFlag(e.target.checked)}
                      className="accent-emerald-600 h-4 w-4"
                    />
                    พฤติกรรม (+1)
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unsafeConditionFlag}
                      onChange={(e) => setUnsafeConditionFlag(e.target.checked)}
                      className="accent-amber-600 h-4 w-4"
                    />
                    สภาพการณ์ (+2)
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ideaFlag}
                      onChange={(e) => setIdeaFlag(e.target.checked)}
                      className="accent-sky-600 h-4 w-4"
                    />
                    ไอเดีย/กิจกรรม (+3)
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bonusFlag}
                      onChange={(e) => setBonusFlag(e.target.checked)}
                      className="accent-fuchsia-600 h-4 w-4"
                    />
                    โบนัส (+1)
                  </label>
                </div>
              </div>

              {/* Status */}
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  อัปเดตสถานะการแก้ไข
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {options.statuses.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                        status === st
                          ? st === "Finish"
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : st === "In progress"
                            ? "border-amber-500 bg-amber-500 text-white"
                            : "border-rose-600 bg-rose-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Assignee & Email Notification (Admin) */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <Mail className="h-4 w-4 text-indigo-600" />
                    ผู้รับผิดชอบ / ส่งอีเมลแจ้งเตือน
                  </label>
                  <span className="text-[11px] font-semibold text-indigo-600">
                    {emailProvider !== "none" ? `พร้อมส่ง (${emailProvider})` : "รอตั้งค่าเมล"}
                  </span>
                </div>

                <select
                  value={assigneeKey}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setAssigneeKey(nextVal);
                    if (nextVal && nextVal !== (record.assigneeEmail ?? "")) {
                      setNotifyAssignee(true);
                    }
                  }}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="">— ไม่ระบุผู้รับผิดชอบ —</option>
                  {options.assignees.map((a) => (
                    <option key={a.email} value={a.email}>
                      👤 {a.name} ({a.email})
                    </option>
                  ))}
                  <option value="__CUSTOM__">✏️ พิมพ์ชื่อและอีเมลเอง...</option>
                </select>

                {assigneeKey === "__CUSTOM__" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customAssigneeName}
                      onChange={(e) => setCustomAssigneeName(e.target.value)}
                      placeholder="ชื่อผู้รับผิดชอบ"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="email"
                      value={customAssigneeEmail}
                      onChange={(e) => setCustomAssigneeEmail(e.target.value)}
                      placeholder="อีเมลบริษัท"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                )}

                {assigneeKey && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-indigo-900 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={notifyAssignee}
                      onChange={(e) => setNotifyAssignee(e.target.checked)}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    ส่งอีเมลแจ้งผู้รับผิดชอบเมื่อกดบันทึก
                  </label>
                )}
              </div>

              {/* Corrective Action */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  ข้อเสนอแนะ / การแก้ไข
                </label>
                <textarea
                  rows={3}
                  value={correctiveAction}
                  onChange={(e) => setCorrectiveAction(e.target.value)}
                  placeholder="ระบุผลการแก้ไขหรือข้อเสนอแนะเพิ่มเติม..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* After Photo */}
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1.5">
                  รูปภาพหลังแก้ไข
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleAfterPhotoUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {isRenderableImage(afterPhotoUrl) ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200">
                    <img
                      src={afterPhotoUrl}
                      alt="รูปหลังแก้ไข"
                      className="w-full max-h-56 object-contain bg-slate-50"
                    />
                    <button
                      type="button"
                      onClick={() => setAfterPhotoUrl("")}
                      className="absolute top-2 right-2 rounded-full bg-red-600 p-1.5 text-white shadow"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    อัปโหลดรูปภาพหลังแก้ไข
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={deleting || saving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  {deleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  ลบรายการ
                </button>

                <button
                  type="button"
                  disabled={saving || uploading}
                  onClick={handleSave}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  บันทึกคะแนน ({liveScore} คะแนน)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
