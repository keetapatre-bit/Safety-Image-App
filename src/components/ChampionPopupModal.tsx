"use client";

import React from "react";
import { Gift, Sparkles, X } from "lucide-react";
import { MonthlyChampionGrant } from "@/types/safety";
import { parseAvatar } from "@/lib/avatars";
import { ChibiAvatar } from "./ChibiAvatar";

interface ChampionPopupModalProps {
  grant: MonthlyChampionGrant;
  avatarId?: string;
  department?: string;
  onGoChoosePrize: () => void;
  onClose: () => void;
}

export function ChampionPopupModal({
  grant,
  avatarId,
  department,
  onGoChoosePrize,
  onClose,
}: ChampionPopupModalProps) {
  const avatarCfg = parseAvatar(avatarId, grant.winnerName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-[2rem] bg-gradient-to-b from-amber-300 via-yellow-100 to-white text-slate-900 border-4 border-white p-6 text-center shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 rounded-full bg-white/80 p-1.5 text-slate-600 hover:bg-white shadow-sm"
          aria-label="ปิด"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Animated Champion Character */}
        <div className="relative mx-auto flex flex-col items-center pt-1">
          <span className="animate-crown-bounce text-3xl drop-shadow -mb-2 z-10">
            👑
          </span>
          <ChibiAvatar
            avatar={avatarCfg}
            name={grant.winnerName}
            size={92}
            running
          />
        </div>

        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 text-white px-3.5 py-1 text-xs font-extrabold shadow">
            <Sparkles className="h-3.5 w-3.5" />
            แชมป์ความปลอดภัยประจำเดือน{grant.month}!
          </span>
          <h2 className="mt-2.5 text-xl font-extrabold text-slate-900">
            {grant.winnerName}
          </h2>
          <p className="text-xs font-bold text-amber-800 mt-0.5">
            คะแนนสะสมอันดับ 1 ประจำเดือน: {grant.score} คะแนน
            {department ? ` (${department})` : ""}
          </p>
        </div>

        <div className="rounded-3xl bg-white border-2 border-amber-300 p-4 shadow-inner space-y-1.5">
          <div className="text-3xl">🎁✨</div>
          <p className="text-sm font-extrabold text-emerald-700">
            คุณได้รับสิทธิ์เลือกรางวัลใหญ่พิเศษ 1 ชิ้น!
          </p>
          <p className="text-xs text-slate-600">
            กดเลือกของรางวัลใหญ่พิเศษที่ชอบในหน้าร้านค้าได้เลย (ไม่หักคะแนนสะสมปกติ)
          </p>
        </div>

        <p className="text-xs font-semibold text-slate-700">
          สามารถติดต่อรับรางวัลใหญ่พิเศษได้ที่แผนก Safety ได้เลย
        </p>

        <button
          type="button"
          onClick={onGoChoosePrize}
          className="btn-game w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-orange-500 border-b-4 border-orange-700 py-3.5 text-sm font-extrabold text-white shadow-lg hover:brightness-105"
        >
          <Gift className="h-5 w-5" />
          ไปเลือกรางวัลใหญ่พิเศษของฉันเลย!
        </button>
      </div>
    </div>
  );
}
