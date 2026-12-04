import type { ReactNode } from "react";
import clsx from "clsx";
import { SYSTEM_HISTORY } from "@/hooks/useSystemStats";

/** One flat color theme per card. Full class strings, so Tailwind can find them. */
const TONES = {
  blue: {
    card: "bg-sky-50 border-sky-100",
    chip: "bg-imsg-blue",
    label: "text-sky-700",
    line: "text-imsg-blue",
    bar: "bg-imsg-blue",
    track: "bg-sky-100",
  },
  violet: {
    card: "bg-violet-50 border-violet-100",
    chip: "bg-violet-500",
    label: "text-violet-700",
    line: "text-violet-500",
    bar: "bg-violet-500",
    track: "bg-violet-100",
  },
  amber: {
    card: "bg-amber-50 border-amber-100",
    chip: "bg-orange-500",
    label: "text-orange-700",
    line: "text-orange-500",
    bar: "bg-orange-500",
    track: "bg-amber-100",
  },
  green: {
    card: "bg-emerald-50 border-emerald-100",
    chip: "bg-emerald-500",
    label: "text-emerald-700",
    line: "text-emerald-500",
    bar: "bg-emerald-500",
    track: "bg-emerald-100",
  },
} as const;
export type Tone = keyof typeof TONES;

/** Value text turns orange / red when a resource is near full. */
function valueColor(percent: number | undefined) {
  if (percent == null) return "text-ink";
  if (percent >= 90) return "text-red-600";
  if (percent >= 75) return "text-orange-600";
  return "text-ink";
}

export function Bar({ percent, tone }: { percent: number; tone: Tone }) {
  const t = TONES[tone];
  return (
    <div className={clsx("h-2 w-full overflow-hidden rounded-full", t.track)}>
      <div
        className={clsx("h-full rounded-full transition-[width] duration-500", percent >= 90 ? "bg-red-500" : t.bar)}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

/** Percent history (0–100), newest on the right. */
export function Sparkline({ values, tone }: { values: number[]; tone: Tone }) {
  if (values.length < 2) return <div className="h-10" />;
  const w = 200;
  const h = 40;
  const step = w / (SYSTEM_HISTORY - 1);
  const offset = (SYSTEM_HISTORY - values.length) * step;
  const pts = values.map((v, i) => `${(offset + i * step).toFixed(1)},${(h - (Math.min(100, v) / 100) * h).toFixed(1)}`);
  const line = pts.join(" ");
  const area = `${offset.toFixed(1)},${h} ${line} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={clsx("h-10 w-full", TONES[tone].line)} aria-hidden>
      <polygon points={area} fill="currentColor" opacity={0.14} />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Small boxes under a card, e.g. Used / Free / Total. */
export function MiniStats({ items }: { items: Array<[label: string, value: string]> }) {
  return (
    <div className="grid grid-cols-3 gap-1 text-center">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-amber-100/60 px-1 py-1">
          <div className="text-[10px] font-medium uppercase tracking-wide text-orange-700">{label}</div>
          <div className="text-[12px] font-semibold text-ink tabular">{value}</div>
        </div>
      ))}
    </div>
  );
}

export function StatCard({
  icon,
  tone,
  title,
  value,
  percent,
  detail,
  children,
}: {
  icon: ReactNode;
  tone: Tone;
  title: string;
  value: string;
  /** When set, colors the value orange / red near 100%. */
  percent?: number;
  detail?: string;
  children?: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <section className={clsx("flex flex-col gap-3 rounded-2xl border p-4", t.card)}>
      <div className="flex items-center gap-2">
        <span className={clsx("flex h-7 w-7 items-center justify-center rounded-lg text-white", t.chip)}>{icon}</span>
        <span className={clsx("text-[12px] font-semibold uppercase tracking-wide", t.label)}>{title}</span>
      </div>
      <div>
        <div className={clsx("text-[26px] font-semibold tracking-[-0.03em] tabular", valueColor(percent))}>{value}</div>
        {detail && <div className="mt-0.5 text-xs text-ink-faint tabular">{detail}</div>}
      </div>
      {children}
    </section>
  );
}
