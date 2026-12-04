import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function BottomSheet({ open, onClose, title, actions, children, className }: BottomSheetProps) {
  return createPortal(
    <div
      inert={!open}
      aria-hidden={!open}
      className={clsx("fixed inset-0 flex items-end", className ?? "z-40", !open && "pointer-events-none")}
    >
      <div
        onClick={onClose}
        className={clsx(
          "absolute inset-0 bg-black/25 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0",
        )}
      />
      <aside
        role="dialog"
        className={clsx(
          "relative flex max-h-[88dvh] w-full flex-col rounded-t-[28px] bg-inspector shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.25)] transition-transform duration-350 ease-[cubic-bezier(0.32,0.72,0,1)]",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-black/15" />
        <div className="flex h-11 shrink-0 items-center justify-between px-3.5">
          <span className="px-1 text-[15px] font-semibold tracking-[-0.015em] text-ink">{title}</span>
          {actions}
        </div>
        {children}
      </aside>
    </div>,
    document.body,
  );
}
