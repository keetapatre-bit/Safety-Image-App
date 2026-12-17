/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Image as ImageIcon,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  MasterOptions,
  SafetyRecord,
  SafetyStatus,
  UserProfile,
} from "@/types/safety";
import { parseAvatar } from "@/lib/avatars";
import { ChibiAvatar } from "./ChibiAvatar";

interface RecordListProps {
  records: SafetyRecord[];
  options: MasterOptions;
  profiles?: UserProfile[];
  isAdmin: boolean;
  onSelectRecord: (record: SafetyRecord) => void;
}

function isRenderableImage(url: string): boolean {
  return (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:image/")
  );
}

export function StatusBadge({ status }: { status: SafetyStatus }) {
  if (status === "Finish") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
        <CheckCircle2 className="h-3 w-3" />
        Finish
      </span>
    );
  }
  if (status === "In progress") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950 shadow-sm">
        <Clock className="h-3 w-3" />
        In progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
      <AlertTriangle className="h-3 w-3" />
      Unfinish
    </span>
  );
}

export function RecordList({
  records,
  options,
  profiles = [],
  isAdmin,
  onSelectRecord,
}: RecordListProps) {
  const [query, setQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | SafetyStatus>("ALL");
  const [onlyPendingReview, setOnlyPendingReview] = useState(false);

  const profileAvatarMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of profiles) {
      if (p.avatarId) {
        m.set(p.name.replace(/\s+/g, " ").trim().toLowerCase(), p.avatarId);
      }
    }
    return m;
  }, [profiles]);

  const pendingReviewCount = useMemo(
    () => records.filter((r) => r.totalScore === 0).length,
    [records]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (onlyPendingReview && r.totalScore > 0) return false;
      if (monthFilter !== "ALL" && r.month !== monthFilter) return false;
      if (deptFilter !== "ALL" && r.department !== deptFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.owner.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.correctiveAction.toLowerCase().includes(q)
      );
    });
  }, [records, query, monthFilter, deptFilter, statusFilter, onlyPendingReview]);

  function handleExportCsv() {
    const headers = [
      "เดือน",
      "แผนก",
      "เจ้าของผลงาน",
      "รูปภาพเข้าร่วมกิจกรรม",
      "รายละเอียดรูปภาพ",
      "พฤติกรรมความปลอดภัย/เสี่ยง",
      "สภาพการณ์ที่ไม่ปลอดภัย",
      "เสนอแนะไอเดีย/กิจกรรม",
      "โบนัส",
      "คะแนนรวม",
      "ข้อเสนอแนะ/การแก้ไข",
      "สถานะ",
      "ผู้รับผิดชอบ",
      "อีเมลผู้รับผิดชอบ",
    ];
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filtered.map((r) =>
      [
        r.month,
        r.department,
        r.owner,
        r.photoUrl.startsWith("data:") ? "[Inline Image]" : r.photoUrl,
        r.description,
        r.behaviorFlag ? "ü" : "",
        r.unsafeConditionFlag ? "ü" : "",
        r.ideaFlag ? "ü" : "",
        r.bonusFlag ? "ü" : "",
        r.totalScore,
        r.correctiveAction,
        r.status,
        r.assigneeName ?? "",
        r.assigneeEmail ?? "",
      ]
        .map(escapeCsv)
        .join(",")
    );

    const csv = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `safety-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Pending Review Queue Banner */}
      {pendingReviewCount > 0 && (
        <div className="rounded-3xl bg-gradient-to-r from-violet-500 to-fuchsia-500 p-4 text-white shadow-md border-b-4 border-purple-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
            <ClipboardCheck className="h-5 w-5 shrink-0" />
            <span>
              มี {pendingReviewCount} ภารกิจใหม่ที่รอ Admin ตรวจให้คะแนน!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyPendingReview((prev) => !prev)}
            className="btn-game rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 border-b-2 border-amber-600 px-3.5 py-1.5 text-xs font-extrabold shadow"
          >
            {onlyPendingReview ? "แสดงทั้งหมด" : "กรองเฉพาะรอให้คะแนน"}
          </button>
        </div>
      )}

      {/* Colorful Search & Filters */}
      <div className="rounded-3xl bg-white p-4 shadow-md border-2 border-sky-100 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อนักวิ่ง, แผนก, รายละเอียด..."
              className="w-full rounded-2xl border-2 border-sky-200 bg-sky-50/40 pl-10 pr-3.5 py-2.5 text-sm font-medium focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-game inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow shrink-0"
          >
            <Download className="h-4 w-4" />
            ส่งออก CSV
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="ALL">📅 ทุกเดือน</option>
            {options.months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="ALL">🏭 ทุกแผนก</option>
            {options.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | SafetyStatus)
            }
            className="col-span-2 sm:col-span-1 rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="ALL">🎯 ทุกสถานะ</option>
            {options.statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1 font-semibold">
            <SlidersHorizontal className="h-3.5 w-3.5 text-sky-500" />
            แสดง {filtered.length} จาก {records.length} รายการ
          </span>
          <span className="rounded-full bg-amber-100 px-3 py-0.5 font-extrabold text-amber-800">
            ⭐ รวม {filtered.reduce((sum, item) => sum + item.totalScore, 0)} คะแนน
          </span>
        </div>
      </div>

      {/* Records Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center border-2 border-slate-100 text-slate-500 font-semibold">
          ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((record) => {
            const hasImage = isRenderableImage(record.photoUrl);
            const isPendingScore = record.totalScore === 0;
            const latestAvatarId =
              profileAvatarMap.get(
                record.owner.replace(/\s+/g, " ").trim().toLowerCase()
              ) || record.avatarId;
            const avatarCfg = parseAvatar(latestAvatarId, record.owner);

            return (
              <button
                key={record.id}
                type="button"
                onClick={() => onSelectRecord(record)}
                className={`text-left rounded-3xl bg-white p-4 shadow-md border-2 transition flex flex-col gap-3 hover:-translate-y-0.5 hover:shadow-lg ${
                  isPendingScore
                    ? "border-violet-300 bg-gradient-to-br from-white to-violet-50/40"
                    : "border-sky-100 hover:border-sky-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Photo Thumbnail */}
                  <div className="h-20 w-20 shrink-0 rounded-2xl overflow-hidden bg-sky-50 border-2 border-sky-100 flex items-center justify-center shadow-inner">
                    {hasImage ? (
                      <img
                        src={record.photoUrl}
                        alt={record.description}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : record.photoUrl ? (
                      <span className="px-1.5 text-center text-[11px] font-extrabold text-amber-800 bg-amber-100 h-full w-full flex items-center justify-center">
                        ⚡ {record.photoUrl}
                      </span>
                    ) : (
                      <ImageIcon className="h-6 w-6 text-sky-300" />
                    )}
                  </div>

                  {/* Header Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-extrabold text-sky-700 bg-sky-100 px-2.5 py-0.5 rounded-full">
                        {record.department || "ไม่ระบุแผนก"}
                      </span>
                      <StatusBadge status={record.status} />
                    </div>

                    <div className="flex items-center gap-1.5 mt-1.5">
                      <div className="shrink-0">
                        <ChibiAvatar avatar={avatarCfg} name={record.owner} size={30} />
                      </div>
                      <span className="truncate text-sm font-extrabold text-slate-900">
                        {record.owner || "ไม่ระบุผู้ส่ง"}
                      </span>
                      <span className="text-xs font-medium text-slate-400 shrink-0">
                        • {record.month || "-"}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {record.description}
                    </p>
                    {(record.assigneeName || record.assigneeEmail) && (
                      <p className="mt-1 text-[11px] font-bold text-indigo-700 truncate">
                        📧 ผู้รับผิดชอบ: {record.assigneeName || record.assigneeEmail}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tags & Score Footer */}
                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div className="flex flex-wrap gap-1">
                    {isPendingScore ? (
                      <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-700">
                        {isAdmin ? "✨ กดเพื่อตรวจให้คะแนน" : "⏳ รอ Admin ตรวจให้คะแนน"}
                      </span>
                    ) : (
                      <>
                        {record.behaviorFlag && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            พฤติกรรม +1
                          </span>
                        )}
                        {record.unsafeConditionFlag && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            สภาพการณ์ +2
                          </span>
                        )}
                        {record.ideaFlag && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                            ไอเดีย +3
                          </span>
                        )}
                        {record.bonusFlag && (
                          <span className="rounded-full bg-fuchsia-100 px-2 py-0.5 text-[11px] font-bold text-fuchsia-800">
                            โบนัส +1
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {isPendingScore ? (
                    <span className="shrink-0 rounded-full bg-violet-600 px-3 py-0.5 text-xs font-extrabold text-white shadow-sm">
                      รอตรวจ
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-0.5 text-xs font-extrabold text-amber-950 shadow-sm">
                      ⭐ {record.totalScore} คะแนน
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
