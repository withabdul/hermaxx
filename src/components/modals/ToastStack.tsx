import { CheckCircleIcon, InfoIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import type { ToastItem } from "@/context/HermesContext";

export function ToastStack({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className="animate-modal pointer-events-auto flex max-w-80 items-start gap-2.5 rounded-2xl border border-line-mid bg-white px-3.5 py-2.5 text-[12.5px] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.2)]"
        >
          {t.tone === "ok" ? (
            <CheckCircleIcon size={16} weight="fill" className="mt-0.5 shrink-0 text-ok" />
          ) : t.tone === "err" ? (
            <WarningCircleIcon size={16} weight="fill" className="mt-0.5 shrink-0 text-red-600" />
          ) : (
            <InfoIcon size={16} weight="fill" className="mt-0.5 shrink-0 text-imsg-blue" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">{t.title}</p>
            {t.detail && <p className="mt-0.5 text-[11.5px] text-ink-muted">{t.detail}</p>}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-ink-subtle hover:text-ink cursor-pointer"
          >
            <XIcon size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
