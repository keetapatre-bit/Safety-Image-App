"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Lock,
  LogOut,
  PlusCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trophy,
  Zap,
} from "lucide-react";
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_MONTHS,
  DEFAULT_STATUSES,
  MasterOptions,
  MonthlyChampionGrant,
  RecordsApiResponse,
  RedemptionOrder,
  RewardItem,
  RewardTier,
  SafetyRecord,
  ShopApiResponse,
  UserProfile,
} from "@/types/safety";
import { RecordForm } from "./RecordForm";
import { RecordList } from "./RecordList";
import { RecordModal } from "./RecordModal";
import { DashboardView } from "./DashboardView";
import { SettingsView } from "./SettingsView";
import { AdminLoginModal } from "./AdminLoginModal";
import { RewardShopView } from "./RewardShopView";
import { ChampionPopupModal } from "./ChampionPopupModal";

type TabKey = "form" | "list" | "dashboard" | "shop" | "settings";

const USER_NAME_STORAGE_KEY = "safety_hero_user_name_v1";

function normName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

export function SafetyAppShell() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [records, setRecords] = useState<SafetyRecord[]>([]);
  const [options, setOptions] = useState<MasterOptions>({
    departments: DEFAULT_DEPARTMENTS,
    months: DEFAULT_MONTHS,
    statuses: DEFAULT_STATUSES,
    assignees: [],
  });
  const [mode, setMode] = useState<"google-sheets" | "demo">("demo");
  const [storageProvider, setStorageProvider] = useState<
    "vercel-blob" | "google-drive" | "inline-thumbnail"
  >("inline-thumbnail");
  const [emailProvider, setEmailProvider] = useState<
    "resend" | "smtp" | "none"
  >("none");
  const [sheetName, setSheetName] = useState<string>("Safety_Records");
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | undefined>(
    undefined
  );

  // Shop, Champions & Profiles State
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionOrder[]>([]);
  const [champions, setChampions] = useState<MonthlyChampionGrant[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [adminNotifyEmail, setAdminNotifyEmail] = useState<string>(
    "keetapat.ree@kp-sugargroup.com"
  );
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [shopInitialTier, setShopInitialTier] = useState<"ALL" | RewardTier>(
    "ALL"
  );
  const [championPopupGrant, setChampionPopupGrant] =
    useState<MonthlyChampionGrant | null>(null);
  const [dismissedGrantIds, setDismissedGrantIds] = useState<Set<string>>(
    () => new Set()
  );

  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [usingDefaultPassword, setUsingDefaultPassword] =
    useState<boolean>(false);
  const [showAdminLogin, setShowAdminLogin] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRecord, setSelectedRecord] = useState<SafetyRecord | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  // Load remembered employee name on startup
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(USER_NAME_STORAGE_KEY);
      if (saved) setCurrentUserName(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSelectUserName = useCallback((name: string) => {
    const clean = name.replace(/\s+/g, " ").trim();
    setCurrentUserName(clean);
    try {
      if (clean) window.localStorage.setItem(USER_NAME_STORAGE_KEY, clean);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const fetchAdminStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/admin", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        isAdmin?: boolean;
        usingDefaultPassword?: boolean;
      };
      setIsAdmin(Boolean(data.isAdmin));
      setUsingDefaultPassword(Boolean(data.usingDefaultPassword));
    } catch {
      // Ignore auth check errors
    }
  }, []);

  const fetchShop = useCallback(async () => {
    try {
      const res = await fetch("/api/shop", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as ShopApiResponse;
      setRewards(data.rewards ?? []);
      setRedemptions(data.redemptions ?? []);
      setChampions(data.champions ?? []);
      setProfiles(data.profiles ?? []);
      if (data.adminNotifyEmail) setAdminNotifyEmail(data.adminNotifyEmail);
    } catch {
      // Non-fatal shop fetch error
    }
  }, []);

  const fetchRecords = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/records", { cache: "no-store" });
      const data = (await res.json()) as RecordsApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์ได้");
      }
      setRecords(data.records ?? []);
      if (data.options) setOptions(data.options);
      setMode(data.mode);
      setStorageProvider(data.storageProvider);
      setEmailProvider(data.emailProvider ?? "none");
      setSheetName(data.sheetName);
      setSpreadsheetUrl(data.spreadsheetUrl);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล"
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const refreshAll = useCallback(
    async (silent = false) => {
      await Promise.all([fetchRecords(silent), fetchShop()]);
    },
    [fetchRecords, fetchShop]
  );

  useEffect(() => {
    void Promise.all([fetchRecords(), fetchShop(), fetchAdminStatus()]);
  }, [fetchRecords, fetchShop, fetchAdminStatus]);

  // Realtime auto-refresh every 30s when viewing Race Arena
  useEffect(() => {
    if (activeTab !== "dashboard") return;
    const timer = setInterval(() => {
      void refreshAll(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [activeTab, refreshAll]);

  // Auto-trigger Monthly Champion Celebration Popup if current user won an unclaimed VIP prize!
  useEffect(() => {
    if (!currentUserName.trim() || champions.length === 0) return;
    const key = normName(currentUserName);
    const grant = champions.find(
      (c) =>
        normName(c.winnerName) === key &&
        c.status === "available" &&
        !dismissedGrantIds.has(c.id)
    );
    if (grant) {
      setChampionPopupGrant(grant);
    }
  }, [currentUserName, champions, dismissedGrantIds]);

  async function handleAdminLogout() {
    await fetch("/api/auth/admin", { method: "DELETE" });
    setIsAdmin(false);
    showToast("ออกจากระบบ Admin แล้ว");
  }

  const existingOwners = useMemo(() => {
    const names = new Set<string>();
    for (const p of profiles) {
      if (p.name.trim()) names.add(p.name.replace(/\s+/g, " ").trim());
    }
    for (const r of records) {
      if (r.owner.trim()) names.add(r.owner.replace(/\s+/g, " ").trim());
    }
    return Array.from(names).sort();
  }, [records, profiles]);

  const totalTeamPoints = useMemo(
    () => records.reduce((sum, r) => sum + r.totalScore, 0),
    [records]
  );

  const pendingReviewCount = useMemo(
    () => records.filter((r) => r.totalScore === 0).length,
    [records]
  );

  const pendingRedemptionCount = useMemo(
    () => redemptions.filter((o) => o.status === "pending").length,
    [redemptions]
  );

  const currentUserChampionProfile = useMemo(() => {
    if (!championPopupGrant) return { avatarId: undefined, department: "" };
    const k = normName(championPopupGrant.winnerName);
    const prof = profiles.find((p) => normName(p.name) === k);
    const rec = records.find((r) => normName(r.owner) === k);
    return {
      avatarId: prof?.avatarId || rec?.avatarId,
      department: prof?.department || rec?.department || "",
    };
  }, [championPopupGrant, profiles, records]);

  const navItems: Array<{
    key: TabKey;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    activeGradient: string;
  }> = [
    {
      key: "dashboard",
      label: "สนามวิ่งแข่ง",
      shortLabel: "สนามแข่ง",
      icon: Trophy,
      activeGradient: "from-amber-400 to-orange-500",
    },
    {
      key: "form",
      label: "ส่งผลงาน",
      shortLabel: "ส่งเรื่อง",
      icon: PlusCircle,
      activeGradient: "from-emerald-400 to-green-500",
    },
    {
      key: "list",
      label: "รายการ",
      shortLabel: "รายการ",
      icon: ClipboardList,
      badge: pendingReviewCount > 0 ? pendingReviewCount : undefined,
      activeGradient: "from-sky-400 to-blue-500",
    },
    {
      key: "shop",
      label: "ร้านค้า",
      shortLabel: "ร้านค้า",
      icon: ShoppingBag,
      badge:
        isAdmin && pendingRedemptionCount > 0
          ? pendingRedemptionCount
          : undefined,
      activeGradient: "from-pink-500 to-rose-500",
    },
    {
      key: "settings",
      label: "ตั้งค่า",
      shortLabel: "ตั้งค่า",
      icon: Settings,
      activeGradient: "from-violet-400 to-purple-500",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-100 via-indigo-50/50 to-emerald-50/70 pb-24 md:pb-10">
      {/* Playful Top Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b-2 border-sky-200/80 shadow-sm">
        <div className="mx-auto max-w-5xl px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md border-b-2 border-emerald-700">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Safety Image
              </h1>
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    mode === "google-sheets" ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />
                <span className="text-[11px] font-semibold text-slate-500 truncate">
                  {isAdmin
                    ? "โหมด Admin (ให้คะแนน/อนุมัติได้)"
                    : mode === "google-sheets"
                    ? "Google Sheets Live"
                    : "Safety Promotion • Demo"}
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav className="hidden md:flex items-center gap-1 bg-sky-50/90 p-1.5 rounded-2xl border border-sky-200/70">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    active
                      ? `bg-gradient-to-r ${item.activeGradient} text-white shadow-md`
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white leading-none shadow-sm">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Game Counters & Admin Button */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-100 border-2 border-amber-300 px-3 py-1 text-xs font-extrabold text-amber-900">
              <Zap className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {totalTeamPoints} คะแนน
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => void handleAdminLogout()}
                className="btn-game inline-flex items-center gap-1 rounded-2xl bg-emerald-500 border-b-2 border-emerald-700 px-3 py-2 text-xs font-extrabold text-white shadow-sm"
                title="ออกจากระบบ Admin"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin</span>
                <LogOut className="h-3.5 w-3.5 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAdminLogin(true)}
                className="btn-game inline-flex items-center gap-1 rounded-2xl bg-white border-2 border-sky-200 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-sky-50 shadow-sm"
              >
                <Lock className="h-3.5 w-3.5 text-sky-600" />
                <span>Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-2xl border-2 border-sky-200 bg-white p-2 text-sky-600 hover:bg-sky-50 shadow-sm"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-md rounded-2xl bg-slate-900 text-white border-2 border-amber-400 px-4 py-3 text-xs sm:text-sm font-bold shadow-xl">
          ✨ {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        {loadError && (
          <div className="mb-4 rounded-2xl border-2 border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <p className="font-extrabold">เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets</p>
            <p className="mt-1 text-xs">{loadError}</p>
          </div>
        )}

        {activeTab === "dashboard" && (
          <DashboardView
            records={records}
            options={options}
            profiles={profiles}
          />
        )}

        {activeTab === "form" && (
          <div className="mx-auto max-w-2xl">
            <RecordForm
              records={records}
              options={options}
              existingOwners={existingOwners}
              profiles={profiles}
              currentUserName={currentUserName}
              onUserIdentified={handleSelectUserName}
              storageProvider={storageProvider}
              emailProvider={emailProvider}
              isAdmin={isAdmin}
              onProfileSaved={async (msg) => {
                showToast(msg);
                await refreshAll();
              }}
              onSubmitSuccess={async (msg) => {
                showToast(msg);
                await refreshAll();
                setActiveTab(isAdmin ? "dashboard" : "list");
              }}
            />
          </div>
        )}

        {activeTab === "list" && (
          <RecordList
            records={records}
            options={options}
            profiles={profiles}
            isAdmin={isAdmin}
            onSelectRecord={(rec) => setSelectedRecord(rec)}
          />
        )}

        {activeTab === "shop" && (
          <RewardShopView
            key={shopInitialTier}
            records={records}
            options={options}
            rewards={rewards}
            redemptions={redemptions}
            champions={champions}
            profiles={profiles}
            currentUserName={currentUserName}
            onSelectUserName={handleSelectUserName}
            isAdmin={isAdmin}
            storageProvider={storageProvider}
            adminNotifyEmail={adminNotifyEmail}
            initialTier={shopInitialTier}
            onShowChampionPopup={(grant) => setChampionPopupGrant(grant)}
            onDataChanged={async (msg) => {
              showToast(msg);
              await refreshAll();
            }}
          />
        )}

        {activeTab === "settings" && (
          <div className="mx-auto max-w-3xl">
            <SettingsView
              mode={mode}
              storageProvider={storageProvider}
              emailProvider={emailProvider}
              sheetName={sheetName}
              spreadsheetUrl={spreadsheetUrl}
              isAdmin={isAdmin}
              onRequestAdminLogin={() => setShowAdminLogin(true)}
              onAdminLogout={handleAdminLogout}
              onSetupSuccess={async (msg) => {
                showToast(msg);
                await refreshAll();
              }}
            />
          </div>
        )}
      </main>

      {/* Floating Mobile Pill Dock Navigation (5 tabs) */}
      <div className="md:hidden fixed bottom-3 inset-x-2 z-30 pb-safe pointer-events-none">
        <nav className="pointer-events-auto mx-auto max-w-md rounded-full bg-white/95 backdrop-blur-md border-2 border-sky-200 shadow-2xl grid grid-cols-5 p-1 gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-full transition ${
                  active
                    ? `bg-gradient-to-r ${item.activeGradient} text-white shadow-md`
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 rounded-full bg-rose-500 border border-white px-1 text-[9px] font-extrabold text-white leading-tight">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-extrabold">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Detail / Admin Review Modal */}
      {selectedRecord && (
        <RecordModal
          record={selectedRecord}
          options={options}
          storageProvider={storageProvider}
          emailProvider={emailProvider}
          isAdmin={isAdmin}
          onRequestAdminLogin={() => setShowAdminLogin(true)}
          onClose={() => setSelectedRecord(null)}
          onUpdated={async (msg) => {
            showToast(msg);
            await refreshAll();
          }}
        />
      )}

      {/* Monthly Champion Celebration Popup */}
      {championPopupGrant && (
        <ChampionPopupModal
          grant={championPopupGrant}
          avatarId={currentUserChampionProfile.avatarId}
          department={currentUserChampionProfile.department}
          onGoChoosePrize={() => {
            setDismissedGrantIds((prev) =>
              new Set(prev).add(championPopupGrant.id)
            );
            setChampionPopupGrant(null);
            setShopInitialTier("special");
            setActiveTab("shop");
          }}
          onClose={() => {
            setDismissedGrantIds((prev) =>
              new Set(prev).add(championPopupGrant.id)
            );
            setChampionPopupGrant(null);
          }}
        />
      )}

      {/* Admin Login Modal */}
      {showAdminLogin && (
        <AdminLoginModal
          usingDefaultPassword={usingDefaultPassword}
          onClose={() => setShowAdminLogin(false)}
          onSuccess={async () => {
            await fetchAdminStatus();
            showToast("เข้าสู่ระบบ Admin สำเร็จ!");
          }}
        />
      )}
    </div>
  );
}
