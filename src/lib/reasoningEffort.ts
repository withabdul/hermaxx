export interface EffortLevel {
  value: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "ultra";
  label: string;
  short: string;
}

/** Exact upstream order from `hermes_constants.VALID_REASONING_EFFORTS` + `"none"`. */
export const EFFORT_LEVELS: readonly EffortLevel[] = [
  { value: "none", label: "Off", short: "off" },
  { value: "minimal", label: "Minimal", short: "min" },
  { value: "low", label: "Low", short: "low" },
  { value: "medium", label: "Medium", short: "med" },
  { value: "high", label: "High", short: "high" },
  { value: "xhigh", label: "Extra High", short: "xhigh" },
  { value: "max", label: "Max", short: "max" },
  { value: "ultra", label: "Ultra", short: "ultra" },
] as const;

export type EffortValue = EffortLevel["value"];

const OFF_ALIASES = new Set(["none", "off", "false", "disabled", "no"]);

export function normalizeEffort(raw: unknown): EffortValue {
  if (raw === false) return "none";
  const cleaned = String(raw ?? "").trim().toLowerCase();
  if (!cleaned) return "medium";
  if (OFF_ALIASES.has(cleaned)) return "none";
  const match = EFFORT_LEVELS.find((l) => l.value === cleaned);
  return match ? match.value : "medium";
}

export function effortToIndex(value: EffortValue): number {
  const idx = EFFORT_LEVELS.findIndex((l) => l.value === value);
  return idx >= 0 ? idx : 3;
}

export function effortMeta(value: EffortValue): EffortLevel {
  return EFFORT_LEVELS[effortToIndex(value)];
}
