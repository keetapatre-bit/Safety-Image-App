"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import {
  AvatarConfig,
  CHARACTER_OPTIONS,
  FACE_OPTIONS,
  HAT_OPTIONS,
} from "@/lib/avatars";
import { ChibiAvatar } from "./ChibiAvatar";

interface AvatarCustomizerProps {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
}

export function AvatarCustomizer({ value, onChange }: AvatarCustomizerProps) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-sky-50 border-2 border-amber-200 p-4 space-y-4">
      {/* Live Wiggling Preview */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-24 w-24 shrink-0 rounded-3xl bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-100 border-2 border-white shadow-inner flex items-center justify-center">
          <ChibiAvatar avatar={value} size={82} running />
        </div>
        <div className="flex-1 min-w-[180px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950 shadow-sm">
            <Sparkles className="h-3 w-3" />
            แต่งตัวละครนักวิ่งของคุณ
          </span>
          <p className="text-sm font-extrabold text-slate-900 mt-1">
            เลือกตัวละคร + หมวก + หน้าตาได้เองเลย!
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            ตัวละครนี้จะวิ่งดุ๊กดิ๊กนำหน้าเพื่อนบนสนามแข่งและแท่นรับรางวัล
          </p>
        </div>
      </div>

      {/* 12 Character Picker Grid */}
      <div>
        <p className="text-xs font-extrabold text-slate-700 mb-2">
          1. เลือกตัวละคร (12 แบบ)
        </p>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {CHARACTER_OPTIONS.map((opt) => {
            const active = value.base === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onChange({
                    base: opt.id,
                    hat: value.hat,
                    face: value.face,
                  })
                }
                className={`flex flex-col items-center rounded-2xl p-1.5 border-2 transition ${
                  active
                    ? "border-amber-400 bg-amber-100/80 shadow-md scale-105"
                    : "border-slate-100 bg-white hover:border-sky-200"
                }`}
              >
                <ChibiAvatar
                  avatar={{
                    base: opt.id,
                    hat: opt.defaultHat,
                    face: opt.defaultFace,
                  }}
                  size={46}
                />
                <span className="text-[10px] font-bold text-slate-700 truncate w-full text-center mt-0.5">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessories & Face Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-xs font-extrabold text-slate-700 mb-1.5">
            2. หมวก / ของแต่งหัว
          </p>
          <div className="flex flex-wrap gap-1.5">
            {HAT_OPTIONS.map((hat) => {
              const active = value.hat === hat.id;
              return (
                <button
                  key={hat.id}
                  type="button"
                  onClick={() => onChange({ ...value, hat: hat.id })}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold border-2 transition ${
                    active
                      ? "border-sky-500 bg-sky-500 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                  }`}
                >
                  {hat.emoji} {hat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-extrabold text-slate-700 mb-1.5">
            3. หน้าตา / แว่นตา
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FACE_OPTIONS.map((face) => {
              const active = value.face === face.id;
              return (
                <button
                  key={face.id}
                  type="button"
                  onClick={() => onChange({ ...value, face: face.id })}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold border-2 transition ${
                    active
                      ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                  }`}
                >
                  {face.emoji} {face.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
