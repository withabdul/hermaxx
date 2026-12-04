import clsx from "clsx";
import type { ModelScope } from "@/hooks/useModelOptions";

interface ModelScopeSwitchProps {
  scope: ModelScope;
  hasSession: boolean;
  onChange: (scope: ModelScope) => void;
}

export function ModelScopeSwitch({ scope, hasSession, onChange }: ModelScopeSwitchProps) {
  return (
    <div className="border-b border-line-soft px-2.5 py-2">
      <div className="flex rounded-lg bg-surface-soft p-0.5" role="radiogroup" aria-label="Apply model to">
        {(
          [
            { id: "session", label: "This chat", disabled: !hasSession },
            { id: "default", label: "Default", disabled: false },
          ] as const
        ).map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={scope === o.id}
            disabled={o.disabled}
            onClick={() => onChange(o.id)}
            title={o.disabled ? "Start the chat first" : undefined}
            className={clsx(
              "h-6.5 flex-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
              scope === o.id ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 px-0.5 text-[10.5px] leading-snug text-ink-faint">
        {scope === "session"
          ? "Only this chat. Other and new chats keep the bot default."
          : "Bot default for new chats. Saved to the bot config."}
      </p>
    </div>
  );
}
