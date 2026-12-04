import type { ReactNode } from "react";

/** Plain white card: header (icon, title, subtitle, optional badge), then grouped rows. */
export function InfoPanel({
  icon,
  title,
  subtitle,
  badge,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <header className="flex items-center gap-3 border-b border-line-soft px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-ink-dim">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {subtitle && <p className="truncate text-xs text-ink-faint">{subtitle}</p>}
        </div>
        {badge && (
          <span className="shrink-0 rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted tabular">
            {badge}
          </span>
        )}
      </header>
      <div className="divide-y divide-line-soft">{children}</div>
    </section>
  );
}

export function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-4 pb-1.5 pt-3">
      <h3 className="pb-1 text-[11px] font-medium uppercase tracking-wide text-ink-faint">{title}</h3>
      <dl>{children}</dl>
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-[13px] text-ink-muted">{label}</dt>
      <dd className="min-w-0 truncate text-right text-[13px] font-medium text-ink tabular" title={value}>
        {value}
      </dd>
    </div>
  );
}
