import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Small text on the right, for example a limit or a shortcut. */
  hint?: string;
  disabled?: boolean;
  onSelect: () => void;
}

interface ContextMenuProps {
  /** Viewport point where the menu opens (the cursor). */
  x: number;
  y: number;
  /** Optional identity strip above the items. */
  header?: ReactNode;
  items: ContextMenuItem[];
  onClose: () => void;
}

const EDGE = 8;
/** Delay between items as they enter. */
const STAGGER_MS = 28;

/**
 * Right-click menu. Fixed to the viewport at the cursor, kept inside the
 * screen, and closed by outside click, Escape, scroll, resize or window blur.
 * Same popover look as SidebarAddMenu and Dropdown.
 *
 * Motion: springs open from the cursor corner, items enter in a short
 * stagger, one highlight slides between items, and it fades out on close.
 * Give it a `key` per open so a new right-click remounts it.
 */
export function ContextMenu({ x, y, header, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pos, setPos] = useState({ left: x, top: y, origin: "left top", ready: false });
  const [active, setActive] = useState(-1);
  const [closing, setClosing] = useState(false);
  const [glide, setGlide] = useState<{ top: number; height: number } | null>(null);

  // Play the exit animation, then unmount (see onAnimationEnd).
  const requestClose = useCallback(() => setClosing(true), []);

  // Measure, then flip or clamp so the menu never leaves the viewport.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const flipX = x + width > window.innerWidth - EDGE;
    const flipY = y + height > window.innerHeight - EDGE;
    setPos({
      left: flipX ? Math.max(EDGE, x - width) : x,
      top: flipY ? Math.max(EDGE, y - height) : y,
      origin: `${flipX ? "right" : "left"} ${flipY ? "bottom" : "top"}`,
      ready: true,
    });
  }, [x, y]);

  // Move the sliding highlight to the active item.
  useLayoutEffect(() => {
    const el = active >= 0 ? itemRefs.current[active] : null;
    if (el) setGlide({ top: el.offsetTop, height: el.offsetHeight });
  }, [active]);

  useEffect(() => {
    ref.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) requestClose();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", requestClose, true);
    window.addEventListener("resize", requestClose);
    window.addEventListener("blur", requestClose);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", requestClose, true);
      window.removeEventListener("resize", requestClose);
      window.removeEventListener("blur", requestClose);
    };
  }, [requestClose]);

  const move = (dir: 1 | -1) => {
    const n = items.length;
    if (!items.some((i) => !i.disabled)) return;
    setActive((cur) => {
      let next = cur < 0 ? (dir === 1 ? 0 : n - 1) : (cur + dir + n) % n;
      while (items[next].disabled) next = (next + dir + n) % n;
      return next;
    });
  };

  const choose = (item: ContextMenuItem | undefined) => {
    if (!item || item.disabled || closing) return;
    item.onSelect();
    requestClose();
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      onContextMenu={(e) => e.preventDefault()}
      onAnimationEnd={(e) => {
        if (closing && e.target === e.currentTarget) onClose();
      }}
      onMouseLeave={() => setActive(-1)}
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "Tab") {
          e.preventDefault();
          requestClose();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          move(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          move(-1);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          choose(items[active]);
        }
      }}
      style={{
        left: pos.left,
        top: pos.top,
        transformOrigin: pos.origin,
        visibility: pos.ready ? "visible" : "hidden",
      }}
      className={clsx(
        "fixed z-50 w-56 overflow-hidden rounded-2xl border border-line-mid bg-white/95 p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.22)] backdrop-blur-xl select-none focus:outline-none",
        pos.ready && (closing ? "ctx-out" : "ctx-in"),
      )}
    >
      {header && (
        <div className="ctx-item" style={{ animationDelay: "40ms" }}>
          <div className="px-2 pb-2 pt-1">{header}</div>
          <div className="mx-1 mb-1 h-px bg-line-soft" />
        </div>
      )}

      <div className="relative">
        {/* One highlight that slides between items instead of jumping */}
        <span
          aria-hidden
          className={clsx(
            "pointer-events-none absolute inset-x-0 rounded-xl bg-surface-soft transition-[top,height,opacity] duration-150 ease-out",
            active >= 0 && glide ? "opacity-100" : "opacity-0",
          )}
          style={{ top: glide?.top ?? 0, height: glide?.height ?? 0 }}
        />

        {items.map((item, i) => (
          <button
            key={item.id}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onMouseEnter={() => setActive(item.disabled ? -1 : i)}
            onClick={() => choose(item)}
            style={{ animationDelay: `${60 + i * STAGGER_MS}ms` }}
            className="ctx-item group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-ink transition-transform duration-100 active:scale-[0.97] cursor-pointer disabled:cursor-default disabled:opacity-40"
          >
            {item.icon && (
              <span className="flex shrink-0 text-ink-muted transition-[rotate,scale,color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-enabled:group-hover:-rotate-20 group-enabled:group-hover:scale-110 group-enabled:group-hover:text-ink">
                {item.icon}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.hint && <span className="shrink-0 text-[11px] font-normal text-ink-faint">{item.hint}</span>}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
