import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

const POPOVER_WIDTH = 256;
const POPOVER_MAX_HEIGHT = 320;
import { CaretUpDownIcon, CheckIcon } from "@phosphor-icons/react";
import clsx from "clsx";

export interface DropdownOption {
  value: string;
  label: string;
  /** Small text under the label. */
  hint?: string;
  /** Number shown on the right. */
  count?: number;
  /** Icon or avatar shown on the left. */
  leading?: ReactNode;
}

/**
 * Styled single-select dropdown. Same popover look as the chat menus
 * (SidebarAddMenu, ModelPickerPopover), so pages do not use native <select>.
 */
export function Dropdown({
  value,
  options,
  onChange,
  label,
  align = "right",
  variant = "toolbar",
  className,
}: {
  /** `toolbar`: compact pill for page headers. `field`: full-width form input. */
  variant?: "toolbar" | "field";
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  /** Accessible name of the control. */
  label: string;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value) ?? options[0];

  const [pos, setPos] = useState<CSSProperties>({});

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || listRef.current?.contains(t)) return;
      setOpen(false);
    };
    // The popover is fixed-positioned, so close it when the page moves under it.
    const onMove = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const openMenu = () => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      // Render in a portal (modals use overflow-hidden). Flip up when there is no room below.
      const gap = 6;
      const width = variant === "field" ? rect.width : POPOVER_WIDTH;
      const preferred =
        variant === "field" || align === "left"
          ? rect.left
          : rect.right - width;
      const left = Math.max(8, Math.min(preferred, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom;
      setPos(
        spaceBelow < POPOVER_MAX_HEIGHT + gap && rect.top > spaceBelow
          ? { left, width, bottom: window.innerHeight - rect.top + gap }
          : { left, width, top: rect.bottom + gap },
      );
    }
    setFocusIdx(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  // Keep the keyboard-focused row visible.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${focusIdx}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [focusIdx, open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openMenu();
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIdx((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const o = options[focusIdx];
      if (o) pick(o.value);
    }
  };

  return (
    <div
      ref={rootRef}
      className={clsx("relative", variant === "field" ? "w-full" : "shrink-0", className)}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={clsx(
          "inline-flex items-center gap-2 text-ink transition-colors cursor-pointer",
          variant === "field"
            ? clsx(
                "h-9 w-full rounded-xl border bg-white px-3 text-[13px]",
                open ? "border-imsg-blue" : "border-line-strong hover:border-line-heavy",
              )
            : clsx(
                "h-8 max-w-64 rounded-lg pl-2.5 pr-2 text-[12.5px] font-medium",
                open ? "bg-line" : "bg-surface-soft hover:bg-line",
              ),
        )}
      >
        {selected?.leading && <span className="flex shrink-0 items-center">{selected.leading}</span>}
        <span className="min-w-0 flex-1 truncate text-left">{selected?.label ?? label}</span>
        <CaretUpDownIcon size={12} className="shrink-0 text-ink-faint" />
      </button>

      {open && createPortal(
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          style={{ ...pos, maxHeight: POPOVER_MAX_HEIGHT }}
          className="animate-modal fixed z-60 overflow-y-auto rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.18)]"
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-idx={i}
                onMouseEnter={() => setFocusIdx(i)}
                onClick={() => pick(o.value)}
                className={clsx(
                  "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink transition-colors cursor-pointer",
                  i === focusIdx ? "bg-surface-soft" : "",
                  isSelected && "font-medium",
                )}
              >
                {o.leading && <span className="flex shrink-0 items-center">{o.leading}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate leading-tight">{o.label}</span>
                  {o.hint && <span className="block truncate text-[11px] font-normal text-ink-faint">{o.hint}</span>}
                </span>
                {typeof o.count === "number" && (
                  <span className="shrink-0 text-[11px] font-normal text-ink-faint tabular">{o.count}</span>
                )}
                <span className="flex w-3.5 shrink-0 justify-end">
                  {isSelected && <CheckIcon size={13} weight="bold" className="text-imsg-blue" />}
                </span>
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
