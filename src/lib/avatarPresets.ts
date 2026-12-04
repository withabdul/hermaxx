import { examples, type AvatarDefinition } from "open-bot-avatar";

export interface BotAvatarPref {
  shapeId: string;
  color: string;
  eyeColor: string;
}

/** Curated geometric characters inspired by Apple/open-bot-avatar bot rosters. */
const CUSTOM_SHAPES: AvatarDefinition[] = [
  {
    version: 1,
    id: "orb",
    name: "Orb",
    body: { path: "M50 12 A38 38 0 1 0 50 88 A38 38 0 1 0 50 12 Z" },
    eyes: { x: 50, y: 46, spacing: 18, scale: 1.05 },
  },
  {
    version: 1,
    id: "drop",
    name: "Drop",
    body: { path: "M50 10 C67 34 84 48 84 63 C84 80 69 90 50 90 C31 90 16 80 16 63 C16 48 33 34 50 10 Z" },
    eyes: { x: 50, y: 61, spacing: 17, scale: 0.98 },
  },
  {
    version: 1,
    id: "cloud",
    name: "Cloud",
    body: { path: "M27 78 H73 C84 78 90 70 90 61 C90 52 84 46 76 45 C74 31 63 22 49 22 C37 22 27 29 24 40 C15 42 10 49 10 59 C10 70 17 78 27 78 Z" },
    eyes: { x: 50, y: 55, spacing: 18, scale: 1 },
  },
  {
    version: 1,
    id: "squircle",
    name: "Squircle",
    body: { path: "M16 32 C16 18 18 16 32 16 H68 C82 16 84 18 84 32 V68 C84 82 82 84 68 84 H32 C18 84 16 82 16 68 Z" },
    eyes: { x: 50, y: 48, spacing: 18, scale: 1.02 },
  },
  {
    version: 1,
    id: "oval",
    name: "Egg",
    body: { path: "M50 10 C70 10 80 34 80 57 C80 78 68 90 50 90 C32 90 20 78 20 57 C20 34 30 10 50 10 Z" },
    eyes: { x: 50, y: 48, spacing: 16, scale: 1 },
  },
  {
    version: 1,
    id: "pill",
    name: "Pill",
    body: { path: "M34 24 H66 C82 24 92 35 92 50 C92 65 82 76 66 76 H34 C18 76 8 65 8 50 C8 35 18 24 34 24 Z" },
    eyes: { x: 50, y: 50, spacing: 19, scale: 0.96 },
  },
  {
    version: 1,
    id: "triangle",
    name: "Peak",
    body: { path: "M43 18 C46 11 54 11 57 18 L86 73 C90 81 85 88 76 88 H24 C15 88 10 81 14 73 Z" },
    eyes: { x: 50, y: 63, spacing: 16, scale: 0.92 },
  },
];

export const AVATAR_SHAPES: AvatarDefinition[] = [...CUSTOM_SHAPES, ...examples];

export const AVATAR_COLORS = [
  "#8b5cf6", // violet
  "#2f80ed", // sky blue
  "#10b968", // emerald
  "#14b8a6", // teal
  "#f97316", // orange
  "#ef3b53", // coral red
  "#ec4899", // hot pink
  "#6366f1", // indigo
  "#8c5a3c", // chestnut
  "#18181b", // obsidian
];

export const EYE_COLORS = ["#ffffff", "#151518"];

const STORAGE_KEY = "hermaxx.botAvatars.v1";

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function readAllPrefs(): Record<string, BotAvatarPref> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BotAvatarPref>) : {};
  } catch {
    return {};
  }
}

export function getBotAvatarPref(botName: string): BotAvatarPref {
  const saved = readAllPrefs()[botName];
  if (saved && AVATAR_SHAPES.some((s) => s.id === saved.shapeId)) {
    return saved;
  }
  const idx = botName === "default" ? 0 : hashString(botName);
  const shape = CUSTOM_SHAPES[idx % CUSTOM_SHAPES.length];
  const color = AVATAR_COLORS[idx % AVATAR_COLORS.length];
  return { shapeId: shape.id, color, eyeColor: "#ffffff" };
}

export function saveBotAvatarPref(botName: string, pref: BotAvatarPref): void {
  try {
    const all = readAllPrefs();
    all[botName] = pref;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    window.dispatchEvent(new CustomEvent("hermaxx:avatar-change", { detail: botName }));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveAvatarDefinition(shapeId: string): AvatarDefinition {
  return AVATAR_SHAPES.find((s) => s.id === shapeId) ?? CUSTOM_SHAPES[0];
}
