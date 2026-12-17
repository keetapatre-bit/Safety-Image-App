/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Mail,
  Rocket,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CreateSafetyRecordInput,
  EmailSendResult,
  MasterOptions,
  SafetyRecord,
  SafetyStatus,
  UserProfile,
  calculateSafetyScore,
  getCurrentThaiMonth,
} from "@/types/safety";
import { compressImageFile } from "@/lib/image-compress";
import {
  AvatarConfig,
  parseAvatar,
  serializeAvatar,
} from "@/lib/avatars";
import { AvatarCustomizer } from "./AvatarCustomizer";
import { ChibiAvatar } from "./ChibiAvatar";

interface RecordFormProps {
  records: SafetyRecord[];
  options: MasterOptions;
  existingOwners: string[];
  profiles: UserProfile[];
  currentUserName: string;
  onUserIdentified: (name: string) => void;
  storageProvider: "vercel-blob" | "google-drive" | "inline-thumbnail";
  emailProvider: "resend" | "smtp" | "none";
  isAdmin: boolean;
  onProfileSaved: (message: string) => Promise<void>;
  onSubmitSuccess: (message: string) => Promise<void>;
}

const AVATAR_STORAGE_KEY = "safety_hero_my_avatar_v1";

function normName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

export function RecordForm({
  records,
  options,
  existingOwners,
  profiles,
  currentUserName,
  onUserIdentified,
  storageProvider,
  emailProvider,
  isAdmin,
  onProfileSaved,
  onSubmitSuccess,
}: RecordFormProps) {
  const [month, setMonth] = useState<string>(getCurrentThaiMonth());
  const [department, setDepartment] = useState<string>(
    options.departments[0] ?? "Grower Service"
  );
  const [owner, setOwner] = useState<string>(currentUserName);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>({
    base: "strawberry",
    hat: "hardhat",
    face: "cute",
  });
  const [matchedNotice, setMatchedNotice] = useState<string | null>(null);
  const [savingProfileOnly, setSavingProfileOnly] = useState<boolean>(false);

  const [isNearMissText, setIsNearMissText] = useState<boolean>(false);
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [correctiveAction, setCorrectiveAction] = useState<string>("");
  const [selectedAssigneeKey, setSelectedAssigneeKey] = useState<string>("");
  const [customAssigneeName, setCustomAssigneeName] = useState<string>("");
  const [customAssigneeEmail, setCustomAssigneeEmail] = useState<string>("");

  // Admin-only scoring & status fields
  const [behaviorFlag, setBehaviorFlag] = useState<boolean>(false);
  const [unsafeConditionFlag, setUnsafeConditionFlag] = useState<boolean>(false);
  const [ideaFlag, setIdeaFlag] = useState<boolean>(false);
  const [bonusFlag, setBonusFlag] = useState<boolean>(false);
  const [status, setStatus] = useState<SafetyStatus>("Unfinish");

  const [uploadingMain, setUploadingMain] = useState<boolean>(false);
  const [uploadingAfter, setUploadingAfter] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);

  // Build unified user lookup from User_Profiles (priority) + Safety_Records (fallback)
  const userLookup = useMemo(() => {
    const map = new Map<
      string,
      { name: string; department: string; avatarId?: string }
    >();

    // Records are newest-first; populate fallback department & avatar
    for (const r of records) {
      const clean = r.owner.replace(/\s+/g, " ").trim();
      const k = normName(clean);
      if (!k) continue;
      const existing = map.get(k);
      if (!existing) {
        map.set(k, {
          name: clean,
          department: r.department,
          avatarId: r.avatarId,
        });
      } else {
        if (!existing.department && r.department) existing.department = r.department;
        if (!existing.avatarId && r.avatarId) existing.avatarId = r.avatarId;
      }
    }

    // Profiles override with the user's latest saved customization
    for (const p of profiles) {
      const clean = p.name.replace(/\s+/g, " ").trim();
      const k = normName(clean);
      if (!k) continue;
      const existing = map.get(k);
      map.set(k, {
        name: clean,
        department: p.department || existing?.department || "",
        avatarId: p.avatarId || existing?.avatarId,
      });
    }

    return map;
  }, [records, profiles]);

  const applyMatchedUser = useCallback(
    (rawName: string) => {
      const k = normName(rawName);
      if (!k) {
        setMatchedNotice(null);
        return;
      }
      const found = userLookup.get(k);
      if (found) {
        if (found.department && options.departments.includes(found.department)) {
          setDepartment(found.department);
        }
        // Uses saved profile/record avatar, OR the exact same deterministic avatar shown on the Race Arena
        const resolvedAvatar = parseAvatar(found.avatarId, found.name);
        setAvatarConfig(resolvedAvatar);
        try {
          window.localStorage.setItem(
            AVATAR_STORAGE_KEY,
            serializeAvatar(resolvedAvatar)
          );
        } catch {
          // Ignore storage errors
        }
        setMatchedNotice(
          `โหลดตัวละครและแผนกเดิมของ "${found.name}" ให้แล้ว (แต่งเพิ่มได้)`
        );
        onUserIdentified(found.name);
      } else {
        setMatchedNotice(null);
      }
    },
    [userLookup, options.departments, onUserIdentified]
  );

  // Sync on initial load when currentUserName & data are ready
  const didInitialHydrate = useRef(false);
  useEffect(() => {
    if (didInitialHydrate.current) return;
    if (currentUserName && userLookup.size > 0) {
      didInitialHydrate.current = true;
      setOwner(currentUserName);
      applyMatchedUser(currentUserName);
      return;
    }
    try {
      const saved = window.localStorage.getItem(AVATAR_STORAGE_KEY);
      if (saved) {
        setAvatarConfig(parseAvatar(saved));
      }
    } catch {
      // Ignore storage errors
    }
  }, [currentUserName, userLookup, applyMatchedUser]);

  function handleOwnerChange(nextName: string) {
    setOwner(nextName);
    applyMatchedUser(nextName);
  }

  function handleAvatarChange(next: AvatarConfig) {
    setAvatarConfig(next);
    try {
      window.localStorage.setItem(AVATAR_STORAGE_KEY, serializeAvatar(next));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleSaveCharacterOnly() {
    if (!owner.trim()) {
      setErrorMsg("กรุณาเลือกหรือพิมพ์ชื่อเจ้าของผลงานก่อนบันทึกตัวละคร");
      return;
    }
    setSavingProfileOnly(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: owner.trim(),
          department,
          avatarId: serializeAvatar(avatarConfig),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "บันทึกตัวละครไม่สำเร็จ");
      onUserIdentified(owner.trim());
      setMatchedNotice(`อัปเดตตัวละครใหม่ของ "${owner.trim()}" เรียบร้อยแล้ว!`);
      await onProfileSaved(
        `อัปเดตตัวละคร 3D ของ ${owner.trim()} บนสนามวิ่งแข่งและทุกหน้าแล้ว!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "บันทึกตัวละครไม่สำเร็จ");
    } finally {
      setSavingProfileOnly(false);
    }
  }

  const totalScore = useMemo(
    () =>
      calculateSafetyScore({
        behaviorFlag,
        unsafeConditionFlag,
        ideaFlag,
        bonusFlag,
      }),
    [behaviorFlag, unsafeConditionFlag, ideaFlag, bonusFlag]
  );

  async function handleFileUpload(
    file: File | undefined,
    target: "main" | "after"
  ) {
    if (!file) return;
    setErrorMsg(null);
    if (target === "main") setUploadingMain(true);
    else setUploadingAfter(true);

    try {
      const compressionOptions =
        storageProvider === "inline-thumbnail"
          ? { maxDimension: 360, quality: 0.55 }
          : { maxDimension: 1280, quality: 0.8 };

      const compressed = await compressImageFile(file, compressionOptions);
      const formData = new FormData();
      formData.append("file", compressed);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "อัปโหลดรูปภาพไม่สำเร็จ");
      }

      if (target === "main") {
        setPhotoUrl(data.url);
        setIsNearMissText(false);
      } else {
        setAfterPhotoUrl(data.url);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างอัปโหลดรูป"
      );
    } finally {
      if (target === "main") setUploadingMain(false);
      else setUploadingAfter(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!owner.trim()) {
      setErrorMsg("กรุณาระบุชื่อเจ้าของผลงาน");
      return;
    }
    if (!description.trim()) {
      setErrorMsg("กรุณาระบุรายละเอียดรูปภาพหรือเหตุการณ์");
      return;
    }

    let assigneeName = "";
    let assigneeEmail = "";
    if (selectedAssigneeKey === "__CUSTOM__") {
      assigneeName = customAssigneeName.trim() || customAssigneeEmail.trim();
      assigneeEmail = customAssigneeEmail.trim();
    } else if (selectedAssigneeKey) {
      const found = options.assignees.find(
        (a) => a.email === selectedAssigneeKey
      );
      if (found) {
        assigneeName = found.name;
        assigneeEmail = found.email;
      }
    }

    setSubmitting(true);
    try {
      const payload: CreateSafetyRecordInput = {
        month,
        department,
        owner: owner.trim(),
        photoUrl: isNearMissText ? "Near miss" : photoUrl,
        description: description.trim(),
        behaviorFlag: isAdmin ? behaviorFlag : false,
        unsafeConditionFlag: isAdmin ? unsafeConditionFlag : false,
        ideaFlag: isAdmin ? ideaFlag : false,
        bonusFlag: isAdmin ? bonusFlag : false,
        correctiveAction: correctiveAction.trim(),
        status: isAdmin ? status : "Unfinish",
        afterPhotoUrl: isAdmin ? afterPhotoUrl : "",
        avatarId: serializeAvatar(avatarConfig),
        assigneeName,
        assigneeEmail,
      };

      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        error?: string;
        emailResult?: EmailSendResult;
      };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถบันทึกข้อมูลได้");
      }

      setPhotoUrl("");
      setAfterPhotoUrl("");
      setIsNearMissText(false);
      setDescription("");
      setCorrectiveAction("");
      setSelectedAssigneeKey("");
      setCustomAssigneeName("");
      setCustomAssigneeEmail("");
      setBehaviorFlag(false);
      setUnsafeConditionFlag(false);
      setIdeaFlag(false);
      setBonusFlag(false);
      setStatus("Unfinish");

      let successText = isAdmin
        ? "บันทึกข้อมูลและปล่อยตัวเข้าสนามแข่งแล้ว!"
        : "ส่งภารกิจเรียบร้อยแล้ว! รอ Admin ตรวจให้คะแนนแล้ววิ่งขึ้นสนามแข่งเลย!";

      if (data.emailResult?.sent && data.emailResult.recipient) {
        successText += ` • ส่งอีเมลแจ้ง ${data.emailResult.recipient} แล้ว`;
      } else if (assigneeEmail && data.emailResult && !data.emailResult.sent) {
        successText += ` • บันทึกผู้รับผิดชอบแล้ว (ยังไม่ได้ส่งเมล: ${data.emailResult.error ?? "รอตั้งค่าอีเมล"})`;
      }

      onUserIdentified(owner.trim());

      await onSubmitSuccess(successText);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกข้อมูล"
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isPhotoImage =
    photoUrl.startsWith("http://") ||
    photoUrl.startsWith("https://") ||
    photoUrl.startsWith("data:image/");

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Playful 3D Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden shadow-xl border-2 border-white bg-gradient-to-br from-sky-400 via-blue-500 to-emerald-400 p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[200px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold text-amber-950 shadow">
              ⭐ SAFETY HERO QUEST
            </span>
            <h2 className="mt-1.5 text-lg sm:text-xl font-extrabold drop-shadow">
              {isAdmin
                ? "โหมด Admin — บันทึกและให้คะแนน"
                : "ส่งภาพความปลอดภัย เก็บคะแนนวิ่งแซงเพื่อน!"}
            </h2>
            <p className="text-xs text-sky-50 mt-1 leading-relaxed">
              {isAdmin
                ? "ตรวจสอบและให้คะแนนเพื่อขยับอันดับนักวิ่งบนสนามแบบ Realtime"
                : "เลือกชื่อของคุณ ระบบจะดึงแผนกและตัวละครเดิมขึ้นมาให้ทันที (หรือแต่งเพิ่มได้ตามใจชอบ!)"}
            </p>
          </div>
          <div className="flex items-end gap-1">
            <ChibiAvatar avatar={avatarConfig} size={86} running />
            {isAdmin && (
              <div className="rounded-2xl bg-amber-400 text-amber-950 px-3.5 py-2 text-center shadow-lg border-2 border-white">
                <div className="text-xl font-extrabold leading-none">
                  {totalScore}
                </div>
                <div className="text-[10px] font-bold">คะแนน</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-start gap-2 shadow-sm">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Reporter Info FIRST (so picking name immediately loads their saved avatar below!) */}
      <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-sky-100 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-sky-500 text-white font-extrabold text-sm shadow-sm">
            1
          </span>
          <h2 className="text-base font-extrabold text-slate-800">
            ข้อมูลนักวิ่ง (ผู้ส่งผลงาน)
          </h2>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">
            🧑‍🔧 ชื่อเจ้าของผลงาน <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            list="owner-suggestions"
            value={owner}
            onChange={(e) => handleOwnerChange(e.target.value)}
            placeholder="เลือกหรือพิมพ์ชื่อ-นามสกุลของคุณ (จำแผนกและตัวละครให้อัตโนมัติ)"
            required
            className="w-full rounded-2xl border-2 border-purple-200 bg-purple-50/30 px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:bg-white focus:outline-none"
          />
          <datalist id="owner-suggestions">
            {existingOwners.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {matchedNotice && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-bold text-emerald-700">
              <Sparkles className="h-3 w-3" />
              {matchedNotice}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              📅 เดือน <span className="text-rose-500">*</span>
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-2xl border-2 border-sky-200 bg-sky-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
            >
              {options.months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              🏭 แผนก <span className="text-rose-500">*</span>
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              {options.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Character Customizer (auto-loaded from user's saved character, plus Save button!) */}
      <div className="space-y-2">
        <AvatarCustomizer value={avatarConfig} onChange={handleAvatarChange} />
        {owner.trim() && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingProfileOnly}
              onClick={() => void handleSaveCharacterOnly()}
              className="btn-game inline-flex items-center gap-1.5 rounded-2xl bg-sky-500 hover:bg-sky-600 border-b-2 border-sky-700 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm disabled:opacity-50"
            >
              {savingProfileOnly ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              บันทึกตัวละครนี้ให้ &ldquo;{owner.trim()}&rdquo; ทันที
            </button>
          </div>
        )}
      </div>

      {/* 3. Photo & Description */}
      <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-amber-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 font-extrabold text-sm shadow-sm">
              2
            </span>
            <h2 className="text-base font-extrabold text-slate-800">
              รูปภาพและรายละเอียดภารกิจ
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !isNearMissText;
              setIsNearMissText(next);
              if (next) setPhotoUrl("");
            }}
            className={`text-xs font-bold px-3 py-1.5 rounded-full border-2 transition ${
              isNearMissText
                ? "bg-amber-400 border-amber-500 text-amber-950 shadow-sm"
                : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
            }`}
          >
            {isNearMissText
              ? "✓ บันทึกเป็น Near miss (ไม่มีรูป)"
              : "⚡ ไม่มีรูป (Near miss)"}
          </button>
        </div>

        {!isNearMissText && (
          <>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0], "main");
                e.target.value = "";
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0], "main");
                e.target.value = "";
              }}
            />

            {isPhotoImage ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-200 bg-slate-100 shadow-inner">
                <img
                  src={photoUrl}
                  alt="รูปภาพเข้าร่วมกิจกรรม"
                  className="w-full max-h-72 object-contain bg-slate-900/5"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl("")}
                  className="absolute top-2.5 right-2.5 rounded-full bg-rose-500 p-2 text-white shadow-lg hover:bg-rose-600"
                  aria-label="ลบรูปภาพ"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={uploadingMain}
                  onClick={() => cameraInputRef.current?.click()}
                  className="btn-game flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-500 border-b-4 border-emerald-700 py-5 px-3 text-white shadow-md hover:brightness-105 disabled:opacity-60"
                >
                  {uploadingMain ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : (
                    <Camera className="h-7 w-7 drop-shadow" />
                  )}
                  <span className="text-sm font-extrabold">ถ่ายรูปด้วยกล้อง</span>
                  <span className="text-[11px] text-emerald-50">
                    ย่อขนาดให้อัตโนมัติ
                  </span>
                </button>

                <button
                  type="button"
                  disabled={uploadingMain}
                  onClick={() => galleryInputRef.current?.click()}
                  className="btn-game flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-500 border-b-4 border-blue-700 py-5 px-3 text-white shadow-md hover:brightness-105 disabled:opacity-60"
                >
                  {uploadingMain ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : (
                    <ImagePlus className="h-7 w-7 drop-shadow" />
                  )}
                  <span className="text-sm font-extrabold">เลือกจากอัลบั้ม</span>
                  <span className="text-[11px] text-sky-50">
                    รองรับ JPG / PNG
                  </span>
                </button>
              </div>
            )}
          </>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">
            📝 รายละเอียดรูปภาพ / เหตุการณ์ <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            placeholder="เช่น สวมใส่อุปกรณ์ PPE ถูกต้อง หรือ พบสิ่งกีดขวางหน้าถังดับเพลิง..."
            className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">
            💡 ข้อเสนอแนะ / แนวทางแก้ไขเบื้องต้น (ไม่บังคับ)
          </label>
          <textarea
            rows={2}
            value={correctiveAction}
            onChange={(e) => setCorrectiveAction(e.target.value)}
            placeholder="หากมีไอเดียหรือวิธีแก้ไข พิมพ์เพิ่มเติมได้เลย..."
            className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* 4. Assignee & Company Email Notification */}
      <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-indigo-100 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-indigo-500 text-white shadow-sm">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-800">
                แจ้งผู้รับผิดชอบทางอีเมลบริษัท (ไม่บังคับ)
              </h2>
              <p className="text-[11px] text-slate-500">
                เลือกรายชื่อผู้รับผิดชอบเพื่อให้แอปส่งรายละเอียดเรื่องนี้เข้าอีเมลทันที
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              emailProvider !== "none"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {emailProvider === "resend"
              ? "● พร้อมส่งเมล (Resend)"
              : emailProvider === "smtp"
              ? "● พร้อมส่งเมล (SMTP บริษัท)"
              : "รอตั้งค่าเมลใน Vercel"}
          </span>
        </div>

        <select
          value={selectedAssigneeKey}
          onChange={(e) => setSelectedAssigneeKey(e.target.value)}
          className="w-full rounded-2xl border-2 border-indigo-200 bg-indigo-50/30 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="">— ไม่ระบุผู้รับผิดชอบ —</option>
          {options.assignees.map((a) => (
            <option key={a.email} value={a.email}>
              👤 {a.name} ({a.email})
            </option>
          ))}
          <option value="__CUSTOM__">✏️ พิมพ์ชื่อและอีเมลผู้รับผิดชอบเอง...</option>
        </select>

        {selectedAssigneeKey === "__CUSTOM__" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <input
              type="text"
              value={customAssigneeName}
              onChange={(e) => setCustomAssigneeName(e.target.value)}
              placeholder="ชื่อผู้รับผิดชอบ (เช่น คุณสมศักดิ์)"
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
            <input
              type="email"
              value={customAssigneeEmail}
              onChange={(e) => setCustomAssigneeEmail(e.target.value)}
              placeholder="อีเมลบริษัท (เช่น somsak@company.co.th)"
              required
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* 5. Admin-only Scoring & Status Section */}
      {isAdmin && (
        <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-emerald-300 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-emerald-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              3. ประเมินคะแนนและสถานะ (เฉพาะ Admin)
            </h2>
            <span className="rounded-full bg-amber-400 px-3 py-0.5 text-xs font-extrabold text-amber-950">
              ⭐ {totalScore} คะแนน
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3 cursor-pointer transition ${
                behaviorFlag
                  ? "border-emerald-500 bg-emerald-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={behaviorFlag}
                  onChange={(e) => setBehaviorFlag(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span className="text-xs font-bold text-slate-800">
                  พฤติกรรมความปลอดภัย / เสี่ยง
                </span>
              </div>
              <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                +1
              </span>
            </label>

            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3 cursor-pointer transition ${
                unsafeConditionFlag
                  ? "border-amber-500 bg-amber-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={unsafeConditionFlag}
                  onChange={(e) => setUnsafeConditionFlag(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-600"
                />
                <span className="text-xs font-bold text-slate-800">
                  สภาพการณ์ที่ไม่ปลอดภัย
                </span>
              </div>
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                +2
              </span>
            </label>

            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3 cursor-pointer transition ${
                ideaFlag
                  ? "border-sky-500 bg-sky-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={ideaFlag}
                  onChange={(e) => setIdeaFlag(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-600"
                />
                <span className="text-xs font-bold text-slate-800">
                  เสนอแนะไอเดีย / กิจกรรม
                </span>
              </div>
              <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                +3
              </span>
            </label>

            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3 cursor-pointer transition ${
                bonusFlag
                  ? "border-fuchsia-500 bg-fuchsia-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={bonusFlag}
                  onChange={(e) => setBonusFlag(e.target.checked)}
                  className="h-4 w-4 rounded accent-fuchsia-600"
                />
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-fuchsia-600" />
                  โบนัสพิเศษ
                </span>
              </div>
              <span className="rounded-full bg-fuchsia-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                +1
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                สถานะการดำเนินการ
              </label>
              <div className="grid grid-cols-3 gap-2">
                {options.statuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`rounded-xl border-2 px-2 py-2 text-xs font-bold transition ${
                      status === st
                        ? st === "Finish"
                          ? "border-emerald-600 bg-emerald-500 text-white"
                          : st === "In progress"
                          ? "border-amber-600 bg-amber-400 text-amber-950"
                          : "border-rose-600 bg-rose-500 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                รูปภาพหลังแก้ไข (ถ้ามี)
              </label>
              <input
                ref={afterInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleFileUpload(e.target.files?.[0], "after");
                  e.target.value = "";
                }}
              />
              {afterPhotoUrl ? (
                <div className="relative rounded-xl overflow-hidden border-2 border-slate-200 h-20 bg-slate-50 flex items-center justify-center">
                  <img
                    src={afterPhotoUrl}
                    alt="รูปหลังแก้ไข"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setAfterPhotoUrl("")}
                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-500 p-1 text-white shadow"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadingAfter}
                  onClick={() => afterInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  {uploadingAfter ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  แนบรูปหลังแก้ไข
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chunky 3D Game Submit Button */}
      <button
        type="submit"
        disabled={submitting || uploadingMain || uploadingAfter}
        className="btn-game w-full flex items-center justify-center gap-2 rounded-3xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 border-b-4 border-orange-600 px-6 py-4 text-base font-extrabold text-amber-950 shadow-lg hover:brightness-105 disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            กำลังส่งภารกิจ...
          </>
        ) : isAdmin ? (
          <>
            <CheckCircle2 className="h-5 w-5" />
            บันทึกข้อมูลและคะแนน ({totalScore} คะแนน)
          </>
        ) : (
          <>
            <Rocket className="h-5 w-5" />
            ส่งผลงานเข้าสนามแข่งเลย!
          </>
        )}
      </button>
    </form>
  );
}
