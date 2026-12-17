"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Crown,
  Flame,
  Play,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { MasterOptions, SafetyRecord, UserProfile } from "@/types/safety";
import { getCharacterMeta, parseAvatar } from "@/lib/avatars";
import { ChibiAvatar } from "./ChibiAvatar";

interface DashboardViewProps {
  records: SafetyRecord[];
  options: MasterOptions;
  profiles?: UserProfile[];
}

interface RacerEntry {
  id: string;
  name: string;
  subtitle: string;
  score: number;
  count: number;
  finished: number;
  avatarId?: string;
}

export function DashboardView({
  records,
  options,
  profiles = [],
}: DashboardViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [raceMode, setRaceMode] = useState<"people" | "departments">("people");
  const [selectedRacerId, setSelectedRacerId] = useState<string | null>(null);
  const [replaying, setReplaying] = useState<boolean>(false);

  const profileAvatarMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of profiles) {
      if (p.avatarId) {
        m.set(p.name.replace(/\s+/g, " ").trim().toLowerCase(), p.avatarId);
      }
    }
    return m;
  }, [profiles]);

  const scoped = useMemo(() => {
    if (selectedMonth === "ALL") return records;
    return records.filter((r) => r.month === selectedMonth);
  }, [records, selectedMonth]);

  const stats = useMemo(() => {
    let totalScore = 0;
    let finishCount = 0;
    let pendingReviewCount = 0;

    const ownerMap = new Map<string, RacerEntry>();
    const deptMap = new Map<string, RacerEntry>();

    for (const r of scoped) {
      totalScore += r.totalScore;
      if (r.status === "Finish") finishCount++;
      if (r.totalScore === 0) pendingReviewCount++;

      if (r.totalScore > 0) {
        const normalizedOwner =
          r.owner.replace(/\s+/g, " ").trim() || "ไม่ระบุชื่อ";
        const latestAvatar =
          profileAvatarMap.get(normalizedOwner.toLowerCase()) || r.avatarId;
        const prevOwner = ownerMap.get(normalizedOwner);
        if (prevOwner) {
          prevOwner.score += r.totalScore;
          prevOwner.count += 1;
          if (r.status === "Finish") prevOwner.finished += 1;
          if (latestAvatar) prevOwner.avatarId = latestAvatar;
        } else {
          ownerMap.set(normalizedOwner, {
            id: `owner-${normalizedOwner}`,
            name: normalizedOwner,
            subtitle: r.department || "ทั่วไป",
            score: r.totalScore,
            count: 1,
            finished: r.status === "Finish" ? 1 : 0,
            avatarId: latestAvatar,
          });
        }

        const deptName = r.department.trim() || "ไม่ระบุแผนก";
        const prevDept = deptMap.get(deptName);
        if (prevDept) {
          prevDept.score += r.totalScore;
          prevDept.count += 1;
          if (r.status === "Finish") prevDept.finished += 1;
        } else {
          deptMap.set(deptName, {
            id: `dept-${deptName}`,
            name: deptName,
            subtitle: "แผนก",
            score: r.totalScore,
            count: 1,
            finished: r.status === "Finish" ? 1 : 0,
          });
        }
      }
    }

    const people = Array.from(ownerMap.values()).sort(
      (a, b) => b.score - a.score || b.count - a.count
    );
    const departments = Array.from(deptMap.values()).sort(
      (a, b) => b.score - a.score || b.count - a.count
    );

    const completionRate =
      scoped.length > 0 ? Math.round((finishCount / scoped.length) * 100) : 0;

    return {
      totalCount: scoped.length,
      totalScore,
      finishCount,
      pendingReviewCount,
      completionRate,
      people,
      departments,
    };
  }, [scoped, profileAvatarMap]);

  const racers = raceMode === "people" ? stats.people : stats.departments;
  const maxScore = racers[0]?.score || 1;
  const trackRacers = racers.slice(0, 8);
  const topThree = racers.slice(0, 3);

  const selectedRacer = useMemo(() => {
    if (!racers.length) return null;
    if (!selectedRacerId) return racers[0];
    return racers.find((r) => r.id === selectedRacerId) ?? racers[0];
  }, [racers, selectedRacerId]);

  const selectedRank = selectedRacer
    ? racers.findIndex((r) => r.id === selectedRacer.id) + 1
    : 1;

  function triggerReplay() {
    setReplaying(true);
    setTimeout(() => setReplaying(false), 120);
  }

  useEffect(() => {
    setSelectedRacerId(null);
  }, [raceMode, selectedMonth]);

  return (
    <div className="space-y-5">
      {/* Gamified Top Control Bar */}
      <div className="rounded-3xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 p-4 text-white shadow-lg border-b-4 border-blue-700 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-amber-400 border-b-4 border-amber-600 flex items-center justify-center shadow text-amber-950">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight drop-shadow-sm">
                สนามวิ่งแข่งความปลอดภัย
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/95 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-950 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-800 animate-ping" />
                REALTIME
              </span>
            </div>
            <p className="text-xs text-sky-100">
              ใครส่งเรื่องและสะสมคะแนนเยอะ ตัวละครจะวิ่งนำเข้าเส้นชัยก่อนเพื่อน!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-2xl bg-white/20 p-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setRaceMode("people")}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                raceMode === "people"
                  ? "bg-white text-blue-700 shadow"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              รายบุคคล
            </button>
            <button
              type="button"
              onClick={() => setRaceMode("departments")}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                raceMode === "departments"
                  ? "bg-white text-blue-700 shadow"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              รายแผนก
            </button>
          </div>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-2xl border-2 border-white/40 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm focus:outline-none"
          >
            <option value="ALL">ทุกเดือน (ทั้งปี)</option>
            {options.months.map((m) => (
              <option key={m} value={m}>
                เดือน {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Gamified KPI Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 p-4 text-white shadow-md border-b-4 border-orange-600">
          <div className="flex items-center justify-between text-xs font-bold text-amber-50">
            <span>คะแนนรวมทั้งทีม</span>
            <Zap className="h-4 w-4 fill-yellow-200 text-yellow-200" />
          </div>
          <p className="mt-1.5 text-3xl font-extrabold drop-shadow-sm">
            {stats.totalScore}
          </p>
          <p className="text-[11px] font-medium text-amber-100">
            คะแนนสะสมทั้งหมด
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-sky-400 to-blue-600 p-4 text-white shadow-md border-b-4 border-blue-700">
          <div className="flex items-center justify-between text-xs font-bold text-sky-50">
            <span>ภารกิจที่ส่งเข้ามา</span>
            <Sparkles className="h-4 w-4 text-yellow-200" />
          </div>
          <p className="mt-1.5 text-3xl font-extrabold drop-shadow-sm">
            {stats.totalCount}
          </p>
          <p className="text-[11px] font-medium text-sky-100">
            ผู้แข่งขัน {stats.people.length} คน
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-emerald-400 to-green-600 p-4 text-white shadow-md border-b-4 border-green-700">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-50">
            <span>แก้ไขสำเร็จ (Finish)</span>
            <Trophy className="h-4 w-4 text-yellow-200" />
          </div>
          <p className="mt-1.5 text-3xl font-extrabold drop-shadow-sm">
            {stats.completionRate}%
          </p>
          <p className="text-[11px] font-medium text-emerald-100">
            ปิดงานแล้ว {stats.finishCount} เรื่อง
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-fuchsia-500 to-purple-600 p-4 text-white shadow-md border-b-4 border-purple-800">
          <div className="flex items-center justify-between text-xs font-bold text-fuchsia-100">
            <span>รอ Admin ให้คะแนน</span>
            <Flame className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-1.5 text-3xl font-extrabold drop-shadow-sm">
            {stats.pendingReviewCount}
          </p>
          <p className="text-[11px] font-medium text-fuchsia-100">
            รอตรวจสอบเข้าสนามแข่ง
          </p>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* LIVE 3D WIGGLING RACE TRACK ARENA                                     */}
      {/* ===================================================================== */}
      <div className="rounded-3xl bg-white shadow-xl border-2 border-sky-200 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-gradient-to-r from-sky-50 via-white to-emerald-50 border-b border-sky-100">
          <div className="flex items-center gap-2">
            <span className="text-lg">🏁</span>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                ลู่วิ่งแข่งขันความปลอดภัย (Top {trackRacers.length} นำขบวน)
              </h3>
              <p className="text-xs text-slate-500">
                ตัวละครวิ่งดุ๊กดิ๊กตามคะแนนจริง แตะที่ตัวละครเพื่อดูอันดับและคะแนน
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={triggerReplay}
            className="btn-game inline-flex items-center gap-1.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-extrabold px-4 py-2 text-xs border-b-4 border-amber-600 shadow"
          >
            <Play className="h-3.5 w-3.5 fill-amber-950" />
            รีเพลย์การวิ่ง!
          </button>
        </div>

        {/* Vibrant 3D Meadow & Stadium Track Scenery */}
        <div className="relative overflow-hidden">
          <div className="relative min-h-[360px] w-full bg-gradient-to-b from-sky-300 via-sky-200 to-emerald-400">
            {/* Scenic Sky, Clouds, Rolling 3D Hills & Finish Arch SVG */}
            <svg
              viewBox="0 0 1000 420"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              <defs>
                <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#bae6fd" />
                </linearGradient>
                <linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4ade80" />
                  <stop offset="100%" stopColor="#16a34a" />
                </linearGradient>
                <linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#86efac" />
                  <stop offset="100%" stopColor="#22c55e" />
                </linearGradient>
                <linearGradient id="trackRoad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fed7aa" />
                  <stop offset="50%" stopColor="#fdba74" />
                  <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
              </defs>
              <rect width="1000" height="420" fill="url(#skyGrad)" />
              {/* Fluffy Clouds */}
              <g fill="#ffffff" fillOpacity="0.9">
                <ellipse cx="150" cy="52" rx="45" ry="18" />
                <circle cx="135" cy="44" r="18" />
                <circle cx="165" cy="44" r="15" />
                <ellipse cx="520" cy="42" rx="52" ry="18" />
                <circle cx="500" cy="34" r="20" />
                <circle cx="536" cy="36" r="16" />
                <ellipse cx="830" cy="56" rx="42" ry="16" />
                <circle cx="818" cy="48" r="17" />
              </g>
              {/* Rolling Green Hills */}
              <path d="M0 140 Q220 75 480 128 T1000 118 L1000 420 L0 420 Z" fill="url(#hill2)" />
              <path d="M0 165 Q300 110 620 155 T1000 145 L1000 420 L0 420 Z" fill="url(#hill1)" />
              {/* Cute Trees */}
              <g>
                <rect x="85" y="102" width="12" height="32" rx="4" fill="#92400e" />
                <circle cx="91" cy="94" r="24" fill="#22c55e" />
                <circle cx="84" cy="86" r="11" fill="#86efac" fillOpacity="0.6" />
                <rect x="740" y="96" width="10" height="28" rx="4" fill="#92400e" />
                <circle cx="745" cy="88" r="20" fill="#16a34a" />
              </g>
              {/* Warm Running Track Surface */}
              <rect x="0" y="120" width="1000" height="260" fill="url(#trackRoad)" fillOpacity="0.88" />
              <rect x="0" y="120" width="1000" height="8" fill="#ffffff" fillOpacity="0.85" />
              <rect x="0" y="372" width="1000" height="8" fill="#ffffff" fillOpacity="0.85" />
              {/* Checkered Finish Line on Right */}
              <g transform="translate(880, 128)">
                <rect x="0" y="0" width="14" height="244" fill="#ffffff" />
                <rect x="0" y="0" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="20" width="7" height="20" fill="#0f172a" />
                <rect x="0" y="40" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="60" width="7" height="20" fill="#0f172a" />
                <rect x="0" y="80" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="100" width="7" height="20" fill="#0f172a" />
                <rect x="0" y="120" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="140" width="7" height="20" fill="#0f172a" />
                <rect x="0" y="160" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="180" width="7" height="20" fill="#0f172a" />
                <rect x="0" y="200" width="7" height="20" fill="#0f172a" />
                <rect x="7" y="220" width="7" height="24" fill="#0f172a" />
              </g>
            </svg>

            {/* START & FINISH Markers */}
            <div className="absolute top-3 left-3 z-10 rounded-full bg-white/95 backdrop-blur px-3 py-1 text-xs font-extrabold text-emerald-700 shadow border border-emerald-200">
              🚩 จุดปล่อยตัว
            </div>
            <div className="absolute top-3 right-3 z-10 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-amber-950 shadow border-2 border-white">
              🏆 เส้นชัย ({maxScore} คะแนน)
            </div>

            {/* Racing Lanes */}
            {trackRacers.length === 0 ? (
              <div className="relative z-10 flex flex-col items-center justify-center min-h-[360px] text-center px-4">
                <div className="rounded-3xl bg-white/95 backdrop-blur p-6 shadow-lg border-2 border-white">
                  <p className="text-base font-extrabold text-slate-800">
                    สนามแข่งพร้อมปล่อยตัวแล้ว! 🏃‍♂️💨
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    เมื่อพนักงานส่งเรื่องและ Admin ให้คะแนน ตัวละคร 3D จะวิ่งดุ๊กดิ๊กขึ้นมาแข่งบนสนามนี้ทันที
                  </p>
                </div>
              </div>
            ) : (
              <div className="relative z-10 pt-14 pb-6 px-3 sm:px-6 space-y-3">
                {trackRacers.map((racer, idx) => {
                  const cfg = parseAvatar(racer.avatarId, racer.name);
                  const meta = getCharacterMeta(cfg.base);
                  const ratio = maxScore > 0 ? racer.score / maxScore : 0;
                  const targetPct = replaying
                    ? 6
                    : Math.min(82, Math.max(10, Math.round(ratio * 74 + 8)));
                  const isLeader = idx === 0;
                  const isSelected = selectedRacer?.id === racer.id;

                  return (
                    <div
                      key={racer.id}
                      className="relative h-14 sm:h-16 flex items-center"
                    >
                      {/* Lane Track Bar */}
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-9 rounded-full bg-white/55 backdrop-blur-[1px] border border-white/80 shadow-inner overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${meta.trailGradient} opacity-45 transition-all duration-1000 ease-out`}
                          style={{ width: `${targetPct + 6}%` }}
                        />
                        <div className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-white/75" />
                      </div>

                      {/* Rank Number */}
                      <span
                        className={`relative z-10 ml-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold shadow ${
                          idx === 0
                            ? "bg-amber-400 text-amber-950 ring-2 ring-white"
                            : idx === 1
                            ? "bg-slate-200 text-slate-800 ring-2 ring-white"
                            : idx === 2
                            ? "bg-orange-400 text-white ring-2 ring-white"
                            : "bg-white/95 text-slate-700"
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {/* CONTINUOUSLY WIGGLING 3D RUNNER */}
                      <button
                        type="button"
                        onClick={() => setSelectedRacerId(racer.id)}
                        style={{
                          left: `${targetPct}%`,
                          transitionDuration: `${900 + idx * 80}ms`,
                        }}
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 group transition-all ease-out focus:outline-none"
                      >
                        <div className="relative flex items-center gap-1">
                          {isLeader && (
                            <span className="animate-crown-bounce absolute -top-3.5 left-4 text-base drop-shadow">
                              👑
                            </span>
                          )}

                          <div
                            className={`transition-transform group-hover:scale-110 ${
                              isSelected ? "scale-110 drop-shadow-[0_0_8px_rgba(250,204,21,0.95)]" : "drop-shadow-md"
                            }`}
                          >
                            <ChibiAvatar
                              avatar={cfg}
                              name={racer.name}
                              size={56}
                              running
                              delayMs={idx * 130}
                            />
                          </div>

                          {/* Floating Name & Score Tag */}
                          <div
                            className={`rounded-2xl px-2.5 py-0.5 shadow-md border-2 border-white text-left whitespace-nowrap ${
                              isLeader
                                ? "bg-amber-400 text-amber-950"
                                : "bg-white/95 text-slate-800"
                            }`}
                          >
                            <div className="text-[11px] font-extrabold leading-tight max-w-[92px] sm:max-w-[130px] truncate">
                              {racer.name}
                            </div>
                            <div className="text-[10px] font-bold leading-tight opacity-90">
                              ⭐ {racer.score} คะแนน
                            </div>
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Racer Spotlight Bar */}
          {selectedRacer && (
            <div className="bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border-t-2 border-amber-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ChibiAvatar
                  avatar={parseAvatar(selectedRacer.avatarId, selectedRacer.name)}
                  name={selectedRacer.name}
                  size={52}
                  running
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-amber-950">
                      อันดับ #{selectedRank}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {selectedRacer.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      ({selectedRacer.subtitle})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    ส่งผลงานที่ได้คะแนนแล้ว {selectedRacer.count} เรื่อง •{" "}
                    {selectedRank === 1
                      ? "กำลังวิ่งนำเป็นจ่าฝูงอยู่ในตอนนี้! 🏆"
                      : `ตามหลังอันดับ 1 เพียง ${maxScore - selectedRacer.score} คะแนน — ส่งอีกนิดแซงแน่!`}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-emerald-600 text-white px-4 py-1.5 text-sm font-extrabold shadow-sm">
                ⭐ {selectedRacer.score} คะแนน
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* GOLDEN LEAGUE TOP 3 PODIUM + FULL REALTIME LEADERBOARD                */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top 3 Podium */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-b from-sky-400 via-sky-200 to-emerald-200 p-5 shadow-lg border-2 border-white flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-amber-950 shadow-sm">
                <Crown className="h-3.5 w-3.5" />
                GOLDEN LEAGUE
              </span>
              <h3 className="mt-1.5 text-lg font-extrabold text-slate-900 drop-shadow-sm">
                แท่นรับรางวัล Top 3
              </h3>
            </div>
            <span className="text-3xl animate-float-slow">🏆</span>
          </div>

          {topThree.length === 0 ? (
            <p className="py-12 text-center text-sm font-semibold text-slate-700">
              ยังไม่มีผู้ได้คะแนนในเดือนที่เลือก
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-3 items-end gap-2 pt-2">
              {/* 2nd Place */}
              <div className="flex flex-col items-center">
                {topThree[1] ? (
                  <>
                    <div className="-mb-2 z-10">
                      <ChibiAvatar
                        avatar={parseAvatar(topThree[1].avatarId, topThree[1].name)}
                        name={topThree[1].name}
                        size={68}
                        running
                        delayMs={180}
                      />
                    </div>
                    <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-700 to-amber-900 text-white px-2 py-3 text-center shadow-lg border-t-4 border-slate-200 min-h-[104px] flex flex-col justify-between">
                      <span className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-900 text-xs font-extrabold">
                        2
                      </span>
                      <p className="text-xs font-extrabold truncate mt-1">
                        {topThree[1].name}
                      </p>
                      <p className="text-xs font-bold text-amber-300">
                        {topThree[1].score} คะแนน
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="h-24 w-full rounded-t-2xl bg-white/30" />
                )}
              </div>

              {/* 1st Place */}
              <div className="flex flex-col items-center">
                <div className="relative -mb-2 z-10">
                  <span className="animate-crown-bounce absolute -top-4 left-1/2 -translate-x-1/2 text-2xl drop-shadow">
                    👑
                  </span>
                  <ChibiAvatar
                    avatar={parseAvatar(topThree[0].avatarId, topThree[0].name)}
                    name={topThree[0].name}
                    size={78}
                    running
                  />
                </div>
                <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-600 to-amber-900 text-white px-2 py-3.5 text-center shadow-xl border-t-4 border-yellow-300 min-h-[132px] flex flex-col justify-between">
                  <span className="mx-auto inline-flex h-7 w-7 items-center justify-center rounded-full bg-yellow-300 text-amber-950 text-sm font-extrabold shadow">
                    1
                  </span>
                  <p className="text-xs sm:text-sm font-extrabold truncate mt-1">
                    {topThree[0].name}
                  </p>
                  <p className="text-xs font-extrabold text-yellow-300">
                    {topThree[0].score} คะแนน
                  </p>
                </div>
              </div>

              {/* 3rd Place */}
              <div className="flex flex-col items-center">
                {topThree[2] ? (
                  <>
                    <div className="-mb-2 z-10">
                      <ChibiAvatar
                        avatar={parseAvatar(topThree[2].avatarId, topThree[2].name)}
                        name={topThree[2].name}
                        size={66}
                        running
                        delayMs={320}
                      />
                    </div>
                    <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-800 to-amber-950 text-white px-2 py-3 text-center shadow-lg border-t-4 border-orange-400 min-h-[92px] flex flex-col justify-between">
                      <span className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-orange-300 text-orange-950 text-xs font-extrabold">
                        3
                      </span>
                      <p className="text-xs font-extrabold truncate mt-1">
                        {topThree[2].name}
                      </p>
                      <p className="text-xs font-bold text-amber-300">
                        {topThree[2].score} คะแนน
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="h-20 w-full rounded-t-2xl bg-white/30" />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Full Realtime Ranked Leaderboard */}
        <div className="lg:col-span-7 rounded-3xl bg-white p-5 shadow-lg border-2 border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              ตารางอันดับ Realtime ({racers.length}{" "}
              {raceMode === "people" ? "คน" : "แผนก"})
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              อัปเดตทันทีเมื่อ Admin ให้คะแนน
            </span>
          </div>

          {racers.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              ยังไม่มีข้อมูลคะแนนในเดือนนี้
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {racers.map((racer, idx) => {
                const cfg = parseAvatar(racer.avatarId, racer.name);
                const meta = getCharacterMeta(cfg.base);
                const pct = Math.max(
                  10,
                  Math.round((racer.score / maxScore) * 100)
                );
                return (
                  <button
                    key={racer.id}
                    type="button"
                    onClick={() => setSelectedRacerId(racer.id)}
                    className={`w-full text-left flex items-center gap-3 rounded-2xl p-2.5 border-2 transition ${
                      selectedRacer?.id === racer.id
                        ? "border-sky-400 bg-sky-50/70"
                        : "border-slate-100 hover:border-sky-200 bg-slate-50/60"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                        idx === 0
                          ? "bg-amber-400 text-amber-950"
                          : idx === 1
                          ? "bg-slate-300 text-slate-800"
                          : idx === 2
                          ? "bg-orange-300 text-orange-950"
                          : "bg-white text-slate-600 border border-slate-200"
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <div className="shrink-0">
                      <ChibiAvatar avatar={cfg} name={racer.name} size={44} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {racer.name}
                        </span>
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
                          ⭐ {racer.score} คะแนน
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${meta.trailGradient}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 shrink-0">
                          {racer.subtitle} • {racer.count} เรื่อง
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
