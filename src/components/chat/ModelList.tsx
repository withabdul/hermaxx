import { CheckIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { ModelRow } from "@/hooks/useModelOptions";

interface ModelListProps {
  loading: boolean;
  rows: ModelRow[];
  active: { provider: string; model: string };
  busyKey: string | null;
  onPick: (provider: string, model: string) => void;
  className?: string;
}

export function ModelList({ loading, rows, active, busyKey, onPick, className }: ModelListProps) {
  return (
    <div className={clsx("overflow-y-auto p-1.5", className ?? "max-h-68")}>
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-ink-faint">
          <SpinnerGapIcon size={14} className="animate-spin text-imsg-blue" />
          Loading models…
        </div>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-xs text-ink-faint">
          No matching models
        </p>
      ) : (
        rows.slice(0, 80).map((r) => {
          const key = `${r.provider}/${r.model}`;
          const isCurrent =
            r.model === active.model &&
            (!active.provider || r.provider === active.provider);
          const isBusy = busyKey === key;
          return (
            <button
              key={key}
              type="button"
              disabled={!r.auth || isBusy}
              onClick={() => onPick(r.provider, r.model)}
              className={clsx(
                "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors disabled:opacity-40 cursor-pointer",
                isCurrent
                  ? "bg-imsg-blue/8 text-ink"
                  : "text-ink hover:bg-surface-soft",
              )}
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-medium">
                  {r.model}
                </p>
                <p className="truncate text-[10.5px] text-ink-faint">
                  {r.label}
                  {!r.auth ? " · key not set" : ""}
                </p>
              </div>
              {isBusy ? (
                <SpinnerGapIcon size={13} className="shrink-0 animate-spin text-imsg-blue" />
              ) : isCurrent ? (
                <CheckIcon size={13} weight="bold" className="shrink-0 text-imsg-blue" />
              ) : null}
            </button>
          );
        })
      )}
    </div>
  );
}
