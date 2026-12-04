import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { XIcon } from "@phosphor-icons/react";
import clsx from "clsx";

type Variant = "primary" | "dark" | "secondary" | "ghost" | "danger";
type Size = "xs" | "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-imsg-blue text-white hover:bg-imsg-blue-dark font-medium border border-transparent",
  dark: "bg-ink text-white hover:bg-zinc-800 font-medium border border-transparent",
  secondary: "bg-white text-zinc-900 border border-line-strong hover:bg-surface-subtle font-medium",
  ghost: "bg-transparent text-[#60606b] hover:bg-[#f0f0f3] hover:text-ink border border-transparent",
  danger: "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 font-medium",
};

const SIZES: Record<Size, string> = {
  xs: "h-7 px-2.5 text-[11.5px] gap-1 rounded-lg",
  sm: "h-8 px-3 text-[12.5px] gap-1.5 rounded-lg",
  md: "h-9 px-4 text-[13px] gap-2 rounded-xl",
};

export function Button({
  variant = "secondary",
  size = "sm",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      {...props}
      className={clsx(
        "inline-flex items-center justify-center whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 active:scale-98 disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Switch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={clsx(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer disabled:opacity-45",
        checked ? "bg-ok" : "bg-[#d6d6dc]",
      )}
    >
      <span
        className={clsx(
          "inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200",
          checked ? "translate-x-4.5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function ModalFrame({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-120",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx(
          "animate-modal w-full overflow-hidden rounded-2xl border border-line-mid bg-white shadow-[0_24px_64px_-16px_rgba(0,0,0,0.18)]",
          widthClass,
        )}
      >
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-ink">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-[11.5px] text-ink-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
