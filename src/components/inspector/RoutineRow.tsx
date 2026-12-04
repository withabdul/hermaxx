import { useState } from "react";
import {
  ClockIcon,
  PauseIcon,
  PauseCircleIcon,
  PlayIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { CronJob } from "@/hermes/types";
import { extractCronLabel } from "@/lib/format";

interface RoutineRowProps {
  job: CronJob;
  onEdit: () => void;
  onToggle: () => Promise<void>;
  onTrigger: () => Promise<void>;
  onDelete: () => Promise<void>;
}

export function RoutineRow({
  job,
  onEdit,
  onToggle,
  onTrigger,
  onDelete,
}: RoutineRowProps) {
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onEdit}
      onKeyDown={(e) => e.key === "Enter" && onEdit()}
      className={clsx(
        "group flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-[#f0f0f3] cursor-pointer",
        busy && "opacity-60 pointer-events-none",
      )}
    >
      <span className="mt-0.5 shrink-0">
        {job.enabled ? (
          <ClockIcon size={17} weight="regular" className="text-ok" />
        ) : (
          <PauseCircleIcon size={17} weight="regular" className="text-[#92929c]" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p
          className={clsx(
            "truncate text-[13px] font-medium leading-[1.35]",
            job.enabled ? "text-[#18181c]" : "text-[#6d6d78]",
          )}
        >
          {job.name || job.id}
        </p>
        <p className="mt-0.5 truncate text-xs text-[#84848f]">
          {extractCronLabel(job)}
        </p>
      </div>

      {/* Hover actions */}
      <div
        className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          title="Run now"
          onClick={() => void run(onTrigger)}
          className="rounded-md p-1 text-[#686873] hover:bg-white hover:text-imsg-blue cursor-pointer"
        >
          <PlayIcon size={12} weight="fill" />
        </button>
        <button
          type="button"
          title={job.enabled ? "Pause routine" : "Resume routine"}
          onClick={() => void run(onToggle)}
          className="rounded-md p-1 text-[#686873] hover:bg-white hover:text-ink cursor-pointer"
        >
          {job.enabled ? <PauseIcon size={12} /> : <ClockIcon size={12} />}
        </button>
        <button
          type="button"
          title="Delete routine"
          onClick={() => void run(onDelete)}
          className="rounded-md p-1 text-ink-faint hover:bg-white hover:text-red-600 cursor-pointer"
        >
          <TrashIcon size={12} />
        </button>
      </div>
    </div>
  );
}
