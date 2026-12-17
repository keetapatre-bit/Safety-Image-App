/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Crown,
  Gift,
  History,
  Loader2,
  Lock,
  Minus,
  PackagePlus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  MasterOptions,
  MonthlyChampionGrant,
  RedemptionOrder,
  RewardItem,
  RewardTier,
  SafetyRecord,
  UserProfile,
} from "@/types/safety";
import { parseAvatar } from "@/lib/avatars";
import { compressImageFile } from "@/lib/image-compress";
import { ChibiAvatar } from "./ChibiAvatar";

interface RewardShopViewProps {
  records: SafetyRecord[];
  options: MasterOptions;
  rewards: RewardItem[];
  redemptions: RedemptionOrder[];
  champions: MonthlyChampionGrant[];
  profiles: UserProfile[];
  currentUserName: string;
  onSelectUserName: (name: string) => void;
  isAdmin: boolean;
  storageProvider: "vercel-blob" | "google-drive" | "inline-thumbnail";
  adminNotifyEmail: string;
  initialTier?: "ALL" | RewardTier;
  onShowChampionPopup: (grant: MonthlyChampionGrant) => void;
  onDataChanged: (message: string) => Promise<void>;
}

function normName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

function isImageUrl(url: string): boolean {
  return (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:image/")
  );
}

const TIER_META: Record<
  RewardTier,
  { label: string; emoji: string; badgeClass: string; defaultCost: number }
> = {
  special: {
    label: "รางวัลใหญ่พิเศษ",
    emoji: "👑",
    badgeClass: "bg-amber-400 text-amber-950",
    defaultCost: 0,
  },
  small: {
    label: "รางวัลเล็ก",
    emoji: "🎁",
    badgeClass: "bg-sky-100 text-sky-800",
    defaultCost: 3,
  },
  medium: {
    label: "รางวัลกลาง",
    emoji: "🎀",
    badgeClass: "bg-pink-100 text-pink-800",
    defaultCost: 5,
  },
  large: {
    label: "รางวัลใหญ่",
    emoji: "🏆",
    badgeClass: "bg-violet-100 text-violet-800",
    defaultCost: 10,
  },
};

export function RewardShopView({
  records,
  options,
  rewards,
  redemptions,
  champions,
  profiles,
  currentUserName,
  onSelectUserName,
  isAdmin,
  storageProvider,
  adminNotifyEmail,
  initialTier = "ALL",
  onShowChampionPopup,
  onDataChanged,
}: RewardShopViewProps) {
  const [subTab, setSubTab] = useState<"shop" | "history" | "admin">("shop");
  const [tierFilter, setTierFilter] = useState<"ALL" | RewardTier>(initialTier);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [checkingOut, setCheckingOut] = useState<boolean>(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin: Add new reward form
  const [newName, setNewName] = useState("");
  const [newTier, setNewTier] = useState<RewardTier>("small");
  const [newCost, setNewCost] = useState<number>(3);
  const [newStock, setNewStock] = useState<number>(5);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingRewardImg, setUploadingRewardImg] = useState(false);
  const [creatingReward, setCreatingReward] = useState(false);
  const rewardFileRef = useRef<HTMLInputElement>(null);

  // Admin: Announce monthly champions
  const [champMonth, setChampMonth] = useState<string>(
    options.months[new Date().getMonth()] ?? "มิถุนายน"
  );
  const [selectedWinners, setSelectedWinners] = useState<string[]>([]);
  const [announcing, setAnnouncing] = useState(false);

  // Known users list (from records + profiles)
  const knownUsers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; department: string; avatarId?: string; raceScore: number }
    >();

    for (const p of profiles) {
      const k = normName(p.name);
      if (!k) continue;
      map.set(k, {
        name: p.name,
        department: p.department,
        avatarId: p.avatarId,
        raceScore: 0,
      });
    }

    for (const r of records) {
      const clean = r.owner.replace(/\s+/g, " ").trim();
      const k = normName(clean);
      if (!k) continue;
      const prev = map.get(k);
      if (prev) {
        prev.raceScore += r.totalScore;
        if (!prev.department && r.department) prev.department = r.department;
        if (!prev.avatarId && r.avatarId) prev.avatarId = r.avatarId;
      } else {
        map.set(k, {
          name: clean,
          department: r.department,
          avatarId: r.avatarId,
          raceScore: r.totalScore,
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.raceScore - a.raceScore || a.name.localeCompare(b.name)
    );
  }, [records, profiles]);

  const activeUser = useMemo(() => {
    if (!currentUserName.trim()) return knownUsers[0] ?? null;
    const found = knownUsers.find(
      (u) => normName(u.name) === normName(currentUserName)
    );
    return (
      found ?? {
        name: currentUserName.trim(),
        department: "",
        avatarId: undefined,
        raceScore: 0,
      }
    );
  }, [currentUserName, knownUsers]);

  // Available Champion Grant for active user
  const activeChampionGrant = useMemo(() => {
    if (!activeUser) return null;
    const key = normName(activeUser.name);
    return (
      champions.find(
        (c) => normName(c.winnerName) === key && c.status === "available"
      ) ?? null
    );
  }, [activeUser, champions]);

  // Wallet math for active user
  const wallet = useMemo(() => {
    if (!activeUser) {
      return {
        raceScore: 0,
        approvedSpent: 0,
        pendingReserved: 0,
        available: 0,
        cartRegularCost: 0,
        cartSpecialQty: 0,
        availableAfterCart: 0,
      };
    }
    const key = normName(activeUser.name);
    let approvedSpent = 0;
    let pendingReserved = 0;
    for (const o of redemptions) {
      if (normName(o.userName) !== key) continue;
      if (o.status === "approved") approvedSpent += o.totalCost;
      else if (o.status === "pending") pendingReserved += o.totalCost;
    }

    let cartRegularCost = 0;
    let cartSpecialQty = 0;
    for (const [rwId, qty] of Object.entries(cart)) {
      const rw = rewards.find((r) => r.id === rwId);
      if (!rw || qty <= 0) continue;
      if (rw.tier === "special") cartSpecialQty += qty;
      else cartRegularCost += rw.cost * qty;
    }

    const available = Math.max(
      0,
      activeUser.raceScore - approvedSpent - pendingReserved
    );
    return {
      raceScore: activeUser.raceScore,
      approvedSpent,
      pendingReserved,
      available,
      cartRegularCost,
      cartSpecialQty,
      availableAfterCart: Math.max(0, available - cartRegularCost),
    };
  }, [activeUser, redemptions, cart, rewards]);

  // Pending stock reservations map
  const reservedStockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of redemptions) {
      if (o.status !== "pending") continue;
      for (const it of o.items) {
        map.set(it.rewardId, (map.get(it.rewardId) ?? 0) + it.qty);
      }
    }
    return map;
  }, [redemptions]);

  function getEffectiveStock(rewardId: string): number {
    const rw = rewards.find((r) => r.id === rewardId);
    if (!rw) return 0;
    const reserved = reservedStockMap.get(rewardId) ?? 0;
    const inCart = cart[rewardId] ?? 0;
    return Math.max(0, rw.stock - reserved - inCart);
  }

  // Monthly ranking for Admin Champion Announcement
  const monthlyCandidates = useMemo(() => {
    const map = new Map<string, { name: string; score: number; dept: string }>();
    for (const r of records) {
      if (r.month !== champMonth || r.totalScore <= 0) continue;
      const clean = r.owner.replace(/\s+/g, " ").trim();
      const k = normName(clean);
      const prev = map.get(k);
      if (prev) prev.score += r.totalScore;
      else map.set(k, { name: clean, score: r.totalScore, dept: r.department });
    }
    return Array.from(map.values()).sort((a, b) => b.score - a.score);
  }, [records, champMonth]);

  const pendingOrdersCount = useMemo(
    () => redemptions.filter((o) => o.status === "pending").length,
    [redemptions]
  );

  const cartItemCount = useMemo(
    () => Object.values(cart).reduce((sum, q) => sum + q, 0),
    [cart]
  );

  function handleAddToCart(rw: RewardItem) {
    setErrorMsg(null);
    if (getEffectiveStock(rw.id) <= 0) return;

    if (rw.tier === "special") {
      if (!activeChampionGrant) return;
      if (wallet.cartSpecialQty >= 1) {
        setErrorMsg("สามารถเลือกรางวัลใหญ่พิเศษได้ 1 ชิ้นต่อสิทธิ์แชมป์ประจำเดือนครับ");
        return;
      }
      setCart((prev) => ({ ...prev, [rw.id]: (prev[rw.id] ?? 0) + 1 }));
      return;
    }

    if (wallet.availableAfterCart < rw.cost) return;
    setCart((prev) => ({ ...prev, [rw.id]: (prev[rw.id] ?? 0) + 1 }));
  }

  function handleCartDelta(rwId: string, delta: number) {
    setCart((prev) => {
      const next = (prev[rwId] ?? 0) + delta;
      const copy = { ...prev };
      if (next <= 0) delete copy[rwId];
      else copy[rwId] = next;
      return copy;
    });
  }

  async function handleCheckout() {
    if (!activeUser) {
      setErrorMsg("กรุณาเลือกชื่อพนักงานก่อนขอแลกของรางวัล");
      return;
    }
    const items = Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([rewardId, qty]) => ({ rewardId, qty }));
    if (items.length === 0) return;

    setCheckingOut(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/redemptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName: activeUser.name,
          department: activeUser.department,
          items,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        emailResult?: { sent?: boolean };
      };
      if (!res.ok) {
        throw new Error(data.error || "ส่งคำขอแลกของรางวัลไม่สำเร็จ");
      }
      setCart({});
      setCartOpen(false);
      await onDataChanged(
        data.emailResult?.sent
          ? `ส่งคำขอแลกของรางวัลเรียบร้อย! แจ้งเตือนเข้าอีเมล Admin (${adminNotifyEmail}) แล้ว`
          : "ส่งคำขอแลกของรางวัลเรียบร้อย! จองแต้มและสต๊อกไว้รอ Admin อนุมัติแล้ว"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setCheckingOut(false);
    }
  }

  async function handleAdminDecide(orderId: string, status: "approved" | "rejected") {
    setActionBusyId(orderId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/redemptions/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "อัปเดตไม่สำเร็จ");
      await onDataChanged(
        status === "approved"
          ? "อนุมัติคำขอแลกของรางวัลแล้ว! หักแต้มและตัดสต๊อกเรียบร้อย"
          : "ปฏิเสธคำขอแล้ว! คืนแต้มและคืนสต๊อกให้พนักงานเรียบร้อย"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleRewardImageUpload(file: File | undefined) {
    if (!file) return;
    setUploadingRewardImg(true);
    setErrorMsg(null);
    try {
      const compressionOptions =
        storageProvider === "inline-thumbnail"
          ? { maxDimension: 360, quality: 0.55 }
          : { maxDimension: 900, quality: 0.8 };
      const compressed = await compressImageFile(file, compressionOptions);
      const fd = new FormData();
      fd.append("file", compressed);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "อัปโหลดรูปไม่สำเร็จ");
      setNewImageUrl(data.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploadingRewardImg(false);
    }
  }

  async function handleCreateReward(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreatingReward(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          tier: newTier,
          cost: newTier === "special" ? 0 : newCost,
          stock: newStock,
          imageUrl: newImageUrl,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "เพิ่มของรางวัลไม่สำเร็จ");
      setNewName("");
      setNewImageUrl("");
      setNewStock(5);
      await onDataChanged("เพิ่มของรางวัลเข้าคลังเรียบร้อยแล้ว!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "เพิ่มของรางวัลไม่สำเร็จ");
    } finally {
      setCreatingReward(false);
    }
  }

  async function handleUpdateStock(rw: RewardItem, delta: number) {
    setActionBusyId(rw.id);
    try {
      const nextStock = Math.max(0, rw.stock + delta);
      const res = await fetch(`/api/rewards/${encodeURIComponent(rw.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: nextStock }),
      });
      if (!res.ok) throw new Error("ปรับสต๊อกไม่สำเร็จ");
      await onDataChanged(`อัปเดตสต๊อก "${rw.name}" เป็น ${nextStock} ชิ้นแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "ปรับสต๊อกไม่สำเร็จ");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleDeleteReward(rw: RewardItem) {
    if (!window.confirm(`ยืนยันลบของรางวัล "${rw.name}" ออกจากคลัง?`)) return;
    setActionBusyId(rw.id);
    try {
      const res = await fetch(`/api/rewards/${encodeURIComponent(rw.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("ลบไม่สำเร็จ");
      await onDataChanged(`ลบ "${rw.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleAnnounceChampions() {
    if (selectedWinners.length === 0) {
      setErrorMsg("กรุณาติ๊กเลือกผู้ชนะอย่างน้อย 1 คนครับ");
      return;
    }
    setAnnouncing(true);
    setErrorMsg(null);
    try {
      const winnersPayload = selectedWinners.map((name) => {
        const found = monthlyCandidates.find((c) => c.name === name);
        return { name, score: found?.score ?? 0 };
      });
      const res = await fetch("/api/champions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: champMonth, winners: winnersPayload }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "ประกาศผลไม่สำเร็จ");
      setSelectedWinners([]);
      await onDataChanged(
        `ประกาศผลแชมป์เดือน${champMonth} แล้ว! (${winnersPayload.map((w) => w.name).join(", ")}) ป๊อปอัพและสิทธิ์เลือกรางวัลใหญ่พิเศษปลดล็อกให้แล้ว!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "ประกาศผลไม่สำเร็จ");
    } finally {
      setAnnouncing(false);
    }
  }

  async function handleDeleteChampion(id: string) {
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/champions?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("ลบไม่สำเร็จ");
      await onDataChanged("ลบรายการประกาศแชมป์เรียบร้อยแล้ว");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    } finally {
      setActionBusyId(null);
    }
  }

  const visibleRewards = useMemo(() => {
    const activeOnly = rewards.filter((r) => r.active);
    if (tierFilter === "ALL") {
      // Show special VIP prizes first as inspiration, then small -> medium -> large
      const order: Record<RewardTier, number> = {
        special: 0,
        small: 1,
        medium: 2,
        large: 3,
      };
      return [...activeOnly].sort((a, b) => order[a.tier] - order[b.tier]);
    }
    return activeOnly.filter((r) => r.tier === tierFilter);
  }, [rewards, tierFilter]);

  const myHistory = useMemo(() => {
    if (!activeUser) return [];
    const k = normName(activeUser.name);
    return redemptions.filter((o) => normName(o.userName) === k);
  }, [redemptions, activeUser]);

  return (
    <div className="space-y-5">
      {/* Top Wallet & Profile Bar */}
      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-lg border-2 border-amber-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ChibiAvatar
              avatar={parseAvatar(activeUser?.avatarId, activeUser?.name)}
              name={activeUser?.name}
              size={58}
              running
            />
            <div className="min-w-0">
              <label className="block text-[11px] font-bold text-slate-500">
                เลือกชื่อของคุณเพื่อดูแต้มและแลกของรางวัล:
              </label>
              <select
                value={activeUser?.name ?? ""}
                onChange={(e) => {
                  onSelectUserName(e.target.value);
                  setCart({});
                }}
                className="mt-0.5 rounded-xl border-2 border-sky-200 bg-sky-50/60 px-3 py-1.5 text-sm font-extrabold text-slate-900 focus:border-sky-500 focus:outline-none max-w-[230px] sm:max-w-xs"
              >
                {knownUsers.length === 0 && (
                  <option value="">ยังไม่มีรายชื่อพนักงาน</option>
                )}
                {knownUsers.map((u) => (
                  <option key={u.name} value={u.name}>
                    {u.name} ({u.department || "ทั่วไป"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 px-3.5 py-2 text-center">
              <div className="text-[11px] font-bold text-sky-700">
                🏁 คะแนนสนามแข่ง
              </div>
              <div className="text-lg font-extrabold text-sky-900 leading-tight">
                {wallet.raceScore} <span className="text-xs">คะแนน</span>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 px-3.5 py-2 text-center">
              <div className="text-[11px] font-bold text-emerald-700">
                💰 คะแนนแลกของคงเหลือ
              </div>
              <div className="text-lg font-extrabold text-emerald-900 leading-tight">
                {wallet.availableAfterCart}{" "}
                <span className="text-xs">คะแนน</span>
              </div>
              {wallet.pendingReserved > 0 && (
                <div className="text-[10px] font-bold text-violet-700">
                  (จองรออนุมัติ {wallet.pendingReserved} คะแนน)
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="btn-game inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 border-b-4 border-orange-600 px-4 py-3 text-xs font-extrabold text-amber-950 shadow"
            >
              <ShoppingCart className="h-4 w-4" />
              ตะกร้า
              <span className="rounded-full bg-rose-500 text-white px-2 py-0.5 text-[11px]">
                {cartItemCount}
              </span>
            </button>
          </div>
        </div>

        {/* Champion Unlocked Banner if active user won! */}
        {activeChampionGrant && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 p-3.5 text-amber-950 border-2 border-amber-500 flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <Crown className="h-5 w-5 shrink-0" />
              <span>
                🎉 ยินดีด้วย! คุณคือแชมป์เดือน{activeChampionGrant.month} —
                ปลดล็อกสิทธิ์เลือกรางวัลใหญ่พิเศษฟรี 1 ชิ้นแล้ว!
              </span>
            </div>
            <button
              type="button"
              onClick={() => onShowChampionPopup(activeChampionGrant)}
              className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-amber-950 shadow-sm hover:bg-amber-50"
            >
              ดูประกาศรางวัล
            </button>
          </div>
        )}

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSubTab("shop")}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
              subTab === "shop"
                ? "bg-sky-500 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Gift className="h-4 w-4" />
            หน้าร้านแลกของรางวัล
          </button>

          <button
            type="button"
            onClick={() => setSubTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
              subTab === "history"
                ? "bg-sky-500 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <History className="h-4 w-4" />
            ประวัติการแลกของฉัน ({myHistory.length})
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab("admin")}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                subTab === "admin"
                  ? "bg-violet-600 text-white shadow"
                  : "bg-violet-100 text-violet-800 hover:bg-violet-200"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              จัดการร้านค้า & อนุมัติ (Admin)
              {pendingOrdersCount > 0 && (
                <span className="rounded-full bg-rose-500 text-white px-2 py-0.5 text-[10px]">
                  {pendingOrdersCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border-2 border-rose-200 px-4 py-3 text-xs font-bold text-rose-700">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 1: SHOP CATALOG                                               */}
      {/* ===================================================================== */}
      {subTab === "shop" && (
        <div className="space-y-4">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "ALL", label: "✨ ทั้งหมด" },
                { key: "special", label: "👑 รางวัลใหญ่พิเศษ (แชมป์ประจำเดือน)" },
                { key: "small", label: "🎁 รางวัลเล็ก (3 คะแนน)" },
                { key: "medium", label: "🎀 รางวัลกลาง (5 คะแนน)" },
                { key: "large", label: "🏆 รางวัลใหญ่ (10 คะแนน)" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setTierFilter(chip.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border-2 transition ${
                  tierFilter === chip.key
                    ? chip.key === "special"
                      ? "border-amber-500 bg-amber-400 text-amber-950 shadow"
                      : "border-sky-500 bg-sky-500 text-white shadow"
                    : "border-sky-100 bg-white text-slate-700 hover:border-sky-300"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {visibleRewards.length === 0 ? (
            <div className="rounded-3xl bg-white p-10 text-center border-2 border-slate-100 text-slate-500 font-semibold">
              ยังไม่มีของรางวัลในหมวดหมู่นี้
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleRewards.map((rw) => {
                const effStock = getEffectiveStock(rw.id);
                const meta = TIER_META[rw.tier];
                const isSpecial = rw.tier === "special";
                const inCart = cart[rw.id] ?? 0;

                const specialUnlocked =
                  isSpecial &&
                  Boolean(activeChampionGrant) &&
                  wallet.cartSpecialQty === 0;
                const regularAffordable =
                  !isSpecial && wallet.availableAfterCart >= rw.cost;
                const canAdd =
                  effStock > 0 && (isSpecial ? specialUnlocked : regularAffordable);
                const missingPts = Math.max(0, rw.cost - wallet.availableAfterCart);

                return (
                  <div
                    key={rw.id}
                    className={`rounded-3xl bg-white p-4 shadow-md border-2 flex flex-col justify-between gap-3 transition ${
                      isSpecial
                        ? "border-amber-300 bg-gradient-to-b from-amber-50/60 to-white"
                        : "border-sky-100 hover:border-sky-300"
                    }`}
                  >
                    <div>
                      <div className="relative h-36 rounded-2xl overflow-hidden bg-gradient-to-br from-sky-50 to-amber-50 border border-slate-100 flex items-center justify-center">
                        {isImageUrl(rw.imageUrl) ? (
                          <img
                            src={rw.imageUrl}
                            alt={rw.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-5xl">{meta.emoji}</span>
                        )}
                        <span
                          className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-sm ${meta.badgeClass}`}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                        <span
                          className={`absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm ${
                            effStock > 0 ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        >
                          {effStock > 0 ? `เหลือ ${effStock}` : "หมดสต๊อก"}
                        </span>
                      </div>

                      <h4 className="mt-3 text-sm font-extrabold text-slate-900 leading-snug">
                        {rw.name}
                      </h4>

                      <p className="mt-1 text-xs font-extrabold text-amber-700">
                        {isSpecial
                          ? "👑 สิทธิ์เฉพาะแชมป์อันดับ 1 ประจำเดือน (ฟรี)"
                          : `⭐ ใช้ ${rw.cost} คะแนน`}
                        {inCart > 0 && (
                          <span className="ml-1.5 text-emerald-600">
                            (ในตะกร้า {inCart})
                          </span>
                        )}
                      </p>
                    </div>

                    {isSpecial ? (
                      <button
                        type="button"
                        disabled={!canAdd}
                        onClick={() => handleAddToCart(rw)}
                        className={`btn-game w-full inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-extrabold transition ${
                          canAdd
                            ? "bg-gradient-to-r from-amber-400 to-orange-400 border-b-4 border-orange-600 text-amber-950 shadow hover:brightness-105"
                            : "bg-amber-50 text-amber-800/70 border-2 border-amber-200 cursor-not-allowed"
                        }`}
                      >
                        {effStock <= 0 ? (
                          "สินค้าหมดสต๊อก"
                        ) : !activeChampionGrant ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            เฉพาะผู้ชนะอันดับ 1 ประจำเดือน
                          </>
                        ) : wallet.cartSpecialQty >= 1 ? (
                          "เลือกใส่ตะกร้าแล้ว (สูงสุด 1 ชิ้น)"
                        ) : (
                          <>
                            <Crown className="h-4 w-4" />
                            กดใส่ตะกร้า (ใช้สิทธิ์แชมป์ฟรี!)
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAdd}
                        onClick={() => handleAddToCart(rw)}
                        className={`btn-game w-full rounded-2xl py-2.5 text-xs font-extrabold transition ${
                          canAdd
                            ? "bg-gradient-to-r from-emerald-400 to-teal-500 border-b-4 border-teal-700 text-white shadow hover:brightness-105"
                            : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                        }`}
                      >
                        {effStock <= 0
                          ? "สินค้าหมดสต๊อก"
                          : regularAffordable
                          ? "+ ใส่ตะกร้าแลกของ"
                          : `ขาดอีก ${missingPts} คะแนน`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: MY REDEMPTION HISTORY                                      */}
      {/* ===================================================================== */}
      {subTab === "history" && (
        <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-sky-100 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            🧾 ประวัติการขอแลกของรางวัลของ {activeUser?.name || "-"}
          </h3>
          {myHistory.length === 0 ? (
            <p className="py-8 text-center text-xs font-semibold text-slate-400">
              ยังไม่มีประวัติการขอแลกของรางวัล
            </p>
          ) : (
            <div className="space-y-2.5">
              {myHistory.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      {ord.summary}
                      {ord.championGrantId && (
                        <span className="ml-1.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px]">
                          👑 รางวัลใหญ่พิเศษ
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ord.createdAt.slice(0, 16).replace("T", " ")} • ใช้{" "}
                      {ord.totalCost} คะแนน
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                      ord.status === "approved"
                        ? "bg-emerald-500 text-white"
                        : ord.status === "rejected"
                        ? "bg-rose-500 text-white"
                        : "bg-violet-600 text-white"
                    }`}
                  >
                    {ord.status === "approved"
                      ? "✅ อนุมัติแล้ว (ติดต่อรับที่แผนก Safety)"
                      : ord.status === "rejected"
                      ? "❌ ปฏิเสธ (คืนแต้มแล้ว)"
                      : "⏳ รอ Admin อนุมัติ"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: ADMIN MANAGEMENT CONSOLE                                   */}
      {/* ===================================================================== */}
      {subTab === "admin" && isAdmin && (
        <div className="space-y-5">
          {/* 1. Approval Queue */}
          <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-violet-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-violet-900">
                ✅ คิวอนุมัติการแลกของรางวัล ({pendingOrdersCount} รายการรออนุมัติ)
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                แจ้งเตือนเข้าเมล: {adminNotifyEmail}
              </span>
            </div>

            {redemptions.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                ยังไม่มีคำขอแลกของรางวัล
              </p>
            ) : (
              <div className="space-y-2.5">
                {redemptions.map((ord) => (
                  <div
                    key={ord.id}
                    className={`rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      ord.status === "pending"
                        ? "border-violet-300 bg-violet-50/50"
                        : "border-slate-100 bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {ord.userName}{" "}
                        <span className="font-normal text-slate-500">
                          ({ord.department || "-"})
                        </span>{" "}
                        •{" "}
                        <span className="text-amber-700">
                          {ord.totalCost} คะแนน
                        </span>
                        {ord.championGrantId && (
                          <span className="ml-1.5 rounded-full bg-amber-400 text-amber-950 px-2 py-0.5 text-[10px] font-extrabold">
                            👑 รางวัลใหญ่พิเศษ
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-700 mt-0.5">
                        {ord.summary}
                      </p>
                    </div>

                    {ord.status === "pending" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusyId === ord.id}
                          onClick={() =>
                            void handleAdminDecide(ord.id, "approved")
                          }
                          className="btn-game inline-flex items-center gap-1 rounded-xl bg-emerald-500 border-b-2 border-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          อนุมัติ
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === ord.id}
                          onClick={() =>
                            void handleAdminDecide(ord.id, "rejected")
                          }
                          className="btn-game inline-flex items-center gap-1 rounded-xl bg-rose-500 border-b-2 border-rose-700 px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4" />
                          ปฏิเสธ
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                          ord.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {ord.status === "approved" ? "✅ อนุมัติแล้ว" : "❌ ปฏิเสธแล้ว"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Announce Monthly Champion (Multi-Winner!) */}
          <div className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-yellow-50 p-5 shadow-md border-2 border-amber-300 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                  <Crown className="h-5 w-5 text-amber-500" />
                  ประกาศผลแชมป์ประจำเดือน (ปลดล็อกสิทธิ์เลือกรางวัลใหญ่พิเศษ)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  ติ๊กเลือกผู้ชนะได้ 1 คน หรือมากกว่า 1 คนกรณีคะแนนเท่ากัน
                  ผู้ชนะจะได้ป๊อปอัพฉลองและปลดล็อกปุ่มเลือกรางวัลใหญ่พิเศษในร้านค้าทันที
                </p>
              </div>
              <select
                value={champMonth}
                onChange={(e) => {
                  setChampMonth(e.target.value);
                  setSelectedWinners([]);
                }}
                className="rounded-xl border-2 border-amber-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800"
              >
                {options.months.map((m) => (
                  <option key={m} value={m}>
                    เดือน {m}
                  </option>
                ))}
              </select>
            </div>

            {monthlyCandidates.length === 0 ? (
              <p className="text-xs text-slate-500">
                ยังไม่มีผู้ได้คะแนนในเดือน{champMonth}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {monthlyCandidates.slice(0, 12).map((cand, idx) => {
                  const checked = selectedWinners.includes(cand.name);
                  return (
                    <button
                      key={cand.name}
                      type="button"
                      onClick={() =>
                        setSelectedWinners((prev) =>
                          prev.includes(cand.name)
                            ? prev.filter((x) => x !== cand.name)
                            : [...prev, cand.name]
                        )
                      }
                      className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border-2 transition ${
                        checked
                          ? "border-amber-500 bg-amber-400 text-amber-950 shadow"
                          : "border-slate-200 bg-white text-slate-700 hover:border-amber-300"
                      }`}
                    >
                      {checked ? "👑 " : `#${idx + 1} `}
                      {cand.name} ({cand.score} คะแนน)
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={announcing || selectedWinners.length === 0}
              onClick={() => void handleAnnounceChampions()}
              className="btn-game inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 border-b-4 border-orange-600 px-5 py-2.5 text-xs font-extrabold text-amber-950 shadow disabled:opacity-50"
            >
              {announcing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              🏆 ประกาศผลแชมป์เดือน{champMonth} ({selectedWinners.length} คน)
            </button>

            {champions.length > 0 && (
              <div className="pt-3 border-t border-amber-200/80 space-y-2">
                <p className="text-xs font-bold text-slate-600">
                  รายชื่อแชมป์ที่ประกาศผลแล้ว:
                </p>
                <div className="flex flex-wrap gap-2">
                  {champions.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white border border-amber-300 px-3 py-1 text-xs font-bold text-slate-800"
                    >
                      👑 {c.winnerName} (เดือน{c.month}) •{" "}
                      <span
                        className={
                          c.status === "available"
                            ? "text-emerald-600"
                            : c.status === "reserved"
                            ? "text-violet-600"
                            : "text-slate-400"
                        }
                      >
                        {c.status === "available"
                          ? "ยังไม่เลือกของ"
                          : c.status === "reserved"
                          ? "เลือกแล้ว (รออนุมัติ)"
                          : "รับสิทธิ์แล้ว"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChampion(c.id)}
                        className="ml-1 text-rose-500 hover:text-rose-700"
                        title="ลบประกาศนี้"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Add New Reward & Manage Stock */}
          <div className="rounded-3xl bg-white p-5 shadow-md border-2 border-emerald-200 space-y-4">
            <h3 className="text-sm font-extrabold text-emerald-900 flex items-center gap-1.5">
              <PackagePlus className="h-5 w-5 text-emerald-600" />
              เพิ่มของรางวัลใหม่ & อัปเดตสต๊อก
            </h3>

            <form
              onSubmit={handleCreateReward}
              className="rounded-2xl bg-emerald-50/50 border border-emerald-200 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  placeholder="ชื่อของรางวัล (เช่น พัดลมมินิมอล, แก้วเก็บความเย็น)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                />
                <select
                  value={newTier}
                  onChange={(e) => {
                    const t = e.target.value as RewardTier;
                    setNewTier(t);
                    setNewCost(TIER_META[t].defaultCost);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="small">🎁 รางวัลเล็ก (3 คะแนน)</option>
                  <option value="medium">🎀 รางวัลกลาง (5 คะแนน)</option>
                  <option value="large">🏆 รางวัลใหญ่ (10 คะแนน)</option>
                  <option value="special">
                    👑 รางวัลใหญ่พิเศษ (เฉพาะแชมป์ประจำเดือน)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-center">
                {newTier !== "special" && (
                  <label className="text-xs font-bold text-slate-600">
                    คะแนนที่ใช้แลก:
                    <input
                      type="number"
                      min={1}
                      value={newCost}
                      onChange={(e) => setNewCost(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
                    />
                  </label>
                )}

                <label className="text-xs font-bold text-slate-600">
                  จำนวนสต๊อก (ชิ้น):
                  <input
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
                  />
                </label>

                <div>
                  <input
                    ref={rewardFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleRewardImageUpload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingRewardImg}
                    onClick={() => rewardFileRef.current?.click()}
                    className="mt-4 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-400 bg-white px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    {uploadingRewardImg ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {newImageUrl ? "เปลี่ยนรูปแล้ว ✓" : "อัปโหลดรูปของรางวัล"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingReward || uploadingRewardImg}
                className="btn-game inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 border-b-2 border-emerald-800 px-4 py-2 text-xs font-extrabold text-white shadow disabled:opacity-50"
              >
                {creatingReward ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                เพิ่มของรางวัลเข้าสต๊อก
              </button>
            </form>

            {/* Stock List */}
            <div className="space-y-2">
              {rewards.map((rw) => {
                const eff = getEffectiveStock(rw.id);
                return (
                  <div
                    key={rw.id}
                    className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-10 w-10 rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {isImageUrl(rw.imageUrl) ? (
                          <img
                            src={rw.imageUrl}
                            alt={rw.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>{TIER_META[rw.tier].emoji}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {rw.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {TIER_META[rw.tier].label}
                          {rw.tier !== "special" ? ` • ${rw.cost} คะแนน` : ""} •
                          สต๊อกจริง {rw.stock} (พร้อมแลก {eff})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={actionBusyId === rw.id}
                        onClick={() => void handleUpdateStock(rw, -1)}
                        className="h-7 w-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold hover:bg-rose-200"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-extrabold">
                        {rw.stock}
                      </span>
                      <button
                        type="button"
                        disabled={actionBusyId === rw.id}
                        onClick={() => void handleUpdateStock(rw, 1)}
                        className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold hover:bg-emerald-200"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId === rw.id}
                        onClick={() => void handleDeleteReward(rw)}
                        className="ml-1 h-7 w-7 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center hover:bg-rose-500 hover:text-white"
                        title="ลบของรางวัล"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SHOPPING CART MODAL                                                   */}
      {/* ===================================================================== */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl border-2 border-amber-300 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-amber-500" />
                ตะกร้าแลกของรางวัล ({activeUser?.name})
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cartItemCount === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-slate-400">
                ยังไม่มีของรางวัลในตะกร้า
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {Object.entries(cart).map(([rwId, qty]) => {
                  const rw = rewards.find((r) => r.id === rwId);
                  if (!rw || qty <= 0) return null;
                  return (
                    <div
                      key={rwId}
                      className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {TIER_META[rw.tier].emoji} {rw.name}
                        </p>
                        <p className="text-xs font-bold text-amber-700">
                          {rw.tier === "special"
                            ? "👑 ใช้สิทธิ์แชมป์ประจำเดือน (ฟรี)"
                            : `${rw.cost} คะแนน × ${qty} = ${rw.cost * qty} คะแนน`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCartDelta(rwId, -1)}
                          className="h-7 w-7 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold">
                          {qty}
                        </span>
                        {rw.tier !== "special" && (
                          <button
                            type="button"
                            disabled={
                              getEffectiveStock(rwId) <= 0 ||
                              wallet.availableAfterCart < rw.cost
                            }
                            onClick={() => handleCartDelta(rwId, 1)}
                            className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">
                รวมคะแนนที่ใช้รอบนี้:
              </span>
              <span className="text-base font-extrabold text-amber-900">
                {wallet.cartRegularCost} คะแนน
                {wallet.cartSpecialQty > 0 ? " + 👑 1 สิทธิ์แชมป์" : ""}
              </span>
            </div>

            <button
              type="button"
              disabled={checkingOut || cartItemCount === 0}
              onClick={() => void handleCheckout()}
              className="btn-game w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 border-b-4 border-teal-700 py-3.5 text-sm font-extrabold text-white shadow-lg disabled:opacity-50"
            >
              {checkingOut ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  กำลังส่งคำขอและจองสต๊อก...
                </>
              ) : (
                "✨ ยืนยันขอแลกของรางวัล (ส่งให้ Admin อนุมัติ)"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
