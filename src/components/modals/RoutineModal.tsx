import { useEffect, useState, type FormEvent } from "react";
import type { CronDeliveryTarget, CronJob, CronJobMutation } from "@/hermes/types";
import { extractCronExpr } from "@/lib/format";
import { Button, ModalFrame } from "@/components/ui/Ui";
import { Dropdown } from "@/components/ui/Dropdown";

const FALLBACK_TARGETS = [
  { value: "local", label: "Local chat" },
  { value: "telegram", label: "Telegram" },
  { value: "discord", label: "Discord" },
];

const PRESETS = [
  { label: "Daily 8 AM", expr: "0 8 * * *" },
  { label: "Weekdays 6 PM", expr: "0 18 * * 1-5" },
  { label: "Every 30m", expr: "*/30 * * * *" },
  { label: "Weekly Fri", expr: "0 16 * * 5" },
];

interface RoutineModalProps {
  open: boolean;
  job: CronJob | null;
  targets: CronDeliveryTarget[];
  onClose: () => void;
  onSave: (payload: CronJobMutation, existingId?: string) => Promise<void>;
}

export function RoutineModal({ open, job, targets, onClose, onSave }: RoutineModalProps) {
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState("0 8 * * *");
  const [prompt, setPrompt] = useState("");
  const [deliver, setDeliver] = useState("local");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(job?.name || "");
    setSchedule(job ? extractCronExpr(job) : "0 8 * * *");
    setPrompt(job?.prompt || "");
    setDeliver(job?.deliver || targets[0]?.id || "local");
  }, [open, job, targets]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave(
        { name: name.trim(), schedule: schedule.trim(), prompt: prompt.trim(), deliver },
        job?.id,
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame open={open} onClose={onClose} title={job ? "Edit Routine" : "New Routine"} subtitle="Scheduled via Hermes cron">
      <form onSubmit={submit} className="space-y-3.5 p-5">
        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-dim">Title</label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Morning briefing"
            className="h-9 w-full rounded-xl border border-line-strong px-3 text-[13px] focus:border-imsg-blue focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink-dim">Cron expression</label>
          <input
            required
            type="text"
            value={schedule}
            onChange={(e) => setSchedule(e.target.value)}
            className="h-9 w-full rounded-xl border border-line-strong px-3 font-mono text-[12.5px] focus:border-imsg-blue focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.expr}
                type="button"
                onClick={() => setSchedule(p.expr)}
                className="rounded-full border border-line-mid bg-surface-card px-2.5 py-0.5 text-[11px] text-ink-dim hover:bg-[#ececf0] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-dim">Prompt</label>
          <textarea
            required
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="What should the bot run automatically?"
            className="w-full rounded-xl border border-line-strong p-3 text-[13px] focus:border-imsg-blue focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-dim">Deliver to</p>
          <Dropdown
            variant="field"
            label="Deliver to"
            value={deliver}
            onChange={setDeliver}
            options={
              targets.length > 0
                ? targets.map((t) => ({ value: t.id, label: t.name }))
                : FALLBACK_TARGETS
            }
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-line-soft pt-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? "Saving…" : job ? "Save Routine" : "Create Routine"}
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}
