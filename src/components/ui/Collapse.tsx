import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

interface CollapseProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Animates height open and closed (grid-rows 0fr ↔ 1fr), with a soft fade.
 * Children unmount after the close ends. While closing, it shows the last
 * children it had when open, so data that changed under it (for example the
 * session list of a newly selected bot) does not flash in.
 */
export function Collapse({ open, children, className }: CollapseProps) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const last = useRef(children);
  if (open) last.current = children;

  useEffect(() => {
    if (open) {
      setMounted(true);
      // Next frame, so the browser paints 0fr first and the open transitions.
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
  }, [open]);

  if (!mounted) return null;

  return (
    <div
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !open) setMounted(false);
      }}
      className={clsx(
        "grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-1",
        shown ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden">{open ? children : last.current}</div>
    </div>
  );
}
