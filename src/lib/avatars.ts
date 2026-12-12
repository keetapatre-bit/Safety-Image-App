export type CharacterBaseId =
  | "strawberry"
  | "avocado"
  | "orange-bear"
  | "lemon"
  | "pig"
  | "frog"
  | "fox"
  | "panda"
  | "lion"
  | "bee"
  | "penguin"
  | "cat";

export type CharacterHatId =
  | "none"
  | "hardhat"
  | "crown"
  | "headphones"
  | "bow"
  | "sprout";

export type CharacterFaceId = "cute" | "happy" | "glasses" | "cool";

export interface AvatarConfig {
  base: CharacterBaseId;
  hat: CharacterHatId;
  face: CharacterFaceId;
}

export interface CharacterOption {
  id: CharacterBaseId;
  label: string;
  bodyLight: string;
  bodyMain: string;
  bodyDark: string;
  footColor: string;
  trailGradient: string;
  ringColor: string;
  defaultHat: CharacterHatId;
  defaultFace: CharacterFaceId;
}

export const CHARACTER_OPTIONS: CharacterOption[] = [
  {
    id: "strawberry",
    label: "สตรอว์เบอร์รี",
    bodyLight: "#ff7a7a",
    bodyMain: "#ef4444",
    bodyDark: "#b91c1c",
    footColor: "#dc2626",
    trailGradient: "from-rose-400 to-red-500",
    ringColor: "ring-rose-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "avocado",
    label: "อะโวคาโด",
    bodyLight: "#d9f99d",
    bodyMain: "#a3e635",
    bodyDark: "#65a30d",
    footColor: "#78350f",
    trailGradient: "from-lime-400 to-green-500",
    ringColor: "ring-lime-400",
    defaultHat: "none",
    defaultFace: "happy",
  },
  {
    id: "orange-bear",
    label: "น้องหมีส้ม",
    bodyLight: "#fdba74",
    bodyMain: "#f97316",
    bodyDark: "#c2410c",
    footColor: "#ea580c",
    trailGradient: "from-orange-400 to-amber-500",
    ringColor: "ring-orange-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "lemon",
    label: "น้องเลมอน",
    bodyLight: "#fef08a",
    bodyMain: "#facc15",
    bodyDark: "#ca8a04",
    footColor: "#eab308",
    trailGradient: "from-yellow-300 to-amber-400",
    ringColor: "ring-yellow-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "pig",
    label: "น้องหมูชมพู",
    bodyLight: "#fbcfe8",
    bodyMain: "#f472b6",
    bodyDark: "#db2777",
    footColor: "#ec4899",
    trailGradient: "from-pink-400 to-rose-400",
    ringColor: "ring-pink-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "frog",
    label: "น้องกบซิ่ง",
    bodyLight: "#bbf7d0",
    bodyMain: "#4ade80",
    bodyDark: "#15803d",
    footColor: "#16a34a",
    trailGradient: "from-emerald-400 to-green-500",
    ringColor: "ring-emerald-400",
    defaultHat: "headphones",
    defaultFace: "cute",
  },
  {
    id: "fox",
    label: "น้องจิ้งจอก",
    bodyLight: "#fed7aa",
    bodyMain: "#fb923c",
    bodyDark: "#c2410c",
    footColor: "#9a3412",
    trailGradient: "from-orange-400 to-rose-400",
    ringColor: "ring-orange-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "panda",
    label: "น้องแพนด้า",
    bodyLight: "#ffffff",
    bodyMain: "#f1f5f9",
    bodyDark: "#94a3b8",
    footColor: "#1e293b",
    trailGradient: "from-teal-400 to-emerald-500",
    ringColor: "ring-teal-400",
    defaultHat: "hardhat",
    defaultFace: "cute",
  },
  {
    id: "lion",
    label: "น้องสิงโต",
    bodyLight: "#fde68a",
    bodyMain: "#f59e0b",
    bodyDark: "#b45309",
    footColor: "#d97706",
    trailGradient: "from-amber-400 to-orange-500",
    ringColor: "ring-amber-400",
    defaultHat: "none",
    defaultFace: "happy",
  },
  {
    id: "bee",
    label: "น้องผึ้งน้อย",
    bodyLight: "#fef08a",
    bodyMain: "#eab308",
    bodyDark: "#854d0e",
    footColor: "#1e293b",
    trailGradient: "from-yellow-400 to-amber-500",
    ringColor: "ring-yellow-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "penguin",
    label: "น้องเพนกวิน",
    bodyLight: "#94a3b8",
    bodyMain: "#475569",
    bodyDark: "#1e293b",
    footColor: "#f59e0b",
    trailGradient: "from-sky-400 to-blue-500",
    ringColor: "ring-sky-400",
    defaultHat: "none",
    defaultFace: "cute",
  },
  {
    id: "cat",
    label: "น้องแมวม่วง",
    bodyLight: "#ddd6fe",
    bodyMain: "#a78bfa",
    bodyDark: "#6d28d9",
    footColor: "#7c3aed",
    trailGradient: "from-violet-400 to-purple-500",
    ringColor: "ring-violet-400",
    defaultHat: "bow",
    defaultFace: "cute",
  },
];

export const HAT_OPTIONS: Array<{ id: CharacterHatId; label: string; emoji: string }> = [
  { id: "none", label: "ตามตัวละคร", emoji: "✨" },
  { id: "hardhat", label: "หมวกเซฟตี้", emoji: "⛑️" },
  { id: "crown", label: "มงกุฎทอง", emoji: "👑" },
  { id: "headphones", label: "หูฟังเท่ๆ", emoji: "🎧" },
  { id: "bow", label: "โบว์ชมพู", emoji: "🎀" },
  { id: "sprout", label: "ต้นอ่อน", emoji: "🌱" },
];

export const FACE_OPTIONS: Array<{ id: CharacterFaceId; label: string; emoji: string }> = [
  { id: "cute", label: "ตาแป๋ว", emoji: "😊" },
  { id: "happy", label: "ยิ้มตาหยี", emoji: "😆" },
  { id: "glasses", label: "แว่นกลม", emoji: "🤓" },
  { id: "cool", label: "แว่นกันแดด", emoji: "😎" },
];

export function serializeAvatar(config: AvatarConfig): string {
  return `${config.base}|${config.hat}|${config.face}`;
}

export function hashName(name: string): number {
  const clean = name.trim();
  let h = 0;
  for (let i = 0; i < clean.length; i++) {
    h = (h * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getCharacterMeta(id: CharacterBaseId): CharacterOption {
  return CHARACTER_OPTIONS.find((c) => c.id === id) ?? CHARACTER_OPTIONS[0];
}

export function parseAvatar(raw: string | undefined, fallbackName = ""): AvatarConfig {
  if (raw && raw.includes("|")) {
    const [b, h, f] = raw.split("|");
    const validBase = CHARACTER_OPTIONS.some((c) => c.id === b)
      ? (b as CharacterBaseId)
      : undefined;
    const validHat = HAT_OPTIONS.some((x) => x.id === h)
      ? (h as CharacterHatId)
      : "none";
    const validFace = FACE_OPTIONS.some((x) => x.id === f)
      ? (f as CharacterFaceId)
      : "cute";
    if (validBase) {
      return { base: validBase, hat: validHat, face: validFace };
    }
  }

  const pick = CHARACTER_OPTIONS[hashName(fallbackName || "hero") % CHARACTER_OPTIONS.length];
  return {
    base: pick.id,
    hat: pick.defaultHat,
    face: pick.defaultFace,
  };
}
