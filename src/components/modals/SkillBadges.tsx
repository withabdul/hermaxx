import { LockSimpleIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { SkillProvenance } from "@/hermes/types";

const PROVENANCE: Record<Exclude<SkillProvenance, "agent">, { label: string; hint: string; className: string }> = {
  hub: {
    label: "hub",
    hint: "Installed from the Skills Hub into this bot",
    className: "bg-imsg-blue/10 text-imsg-blue",
  },
  bundled: {
    label: "bundled",
    hint: "Ships with Hermes",
    className: "bg-surface-soft text-ink-muted",
  },
  external: {
    label: "shared",
    hint: "Loaded from skills.external_dirs. Other bots can use the same folder.",
    className: "bg-amber-50 text-amber-700",
  },
};

/** Nothing for "agent" (made by the bot or by hand): that is the normal case. */
export function ProvenanceBadge({ provenance }: { provenance?: SkillProvenance }) {
  if (!provenance || provenance === "agent") return null;
  const p = PROVENANCE[provenance];
  return (
    <span title={p.hint} className={clsx("shrink-0 rounded px-1 py-px text-[9.5px] font-medium leading-tight", p.className)}>
      {p.label}
    </span>
  );
}

export function LockedMark({ locked }: { locked?: boolean }) {
  if (!locked) return null;
  return (
    <span title="Locked: the bot cannot edit this skill" className="shrink-0 text-ink-faint">
      <LockSimpleIcon size={11} weight="bold" />
    </span>
  );
}
