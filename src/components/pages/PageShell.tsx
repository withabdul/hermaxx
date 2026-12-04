import type { ReactNode } from "react";
import { UsersThreeIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";

export function PageShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-white">
      <header className="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-line-soft px-6 max-lg:box-content max-lg:gap-2 max-lg:px-4 max-lg:pt-[env(safe-area-inset-top)]">
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">{title}</h1>
          {subtitle && <p className="truncate text-xs text-ink-faint">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </header>
      <div className="min-h-0 flex-1 max-lg:pb-[calc(env(safe-area-inset-bottom)+5.5rem)]">{children}</div>
    </main>
  );
}

export const ALL_BOTS = "__all__";

/** Bot picker. Pass `allowAll` to add an "All bots" option (value ALL_BOTS). */
export function BotFilter({
  value,
  onChange,
  allowAll = false,
}: {
  value: string;
  onChange: (value: string) => void;
  allowAll?: boolean;
}) {
  const { bots } = useHermes();
  const options: DropdownOption[] = [
    ...(allowAll
      ? [{ value: ALL_BOTS, label: "All bots", leading: <UsersThreeIcon size={16} className="text-ink-muted" /> }]
      : []),
    ...bots.map((b) => ({
      value: b.name,
      label: formatBotName(b),
      hint: b.name,
      leading: <BotAvatar botName={b.name} size={18} />,
    })),
  ];
  return <Dropdown label="Bot" value={value} options={options} onChange={onChange} />;
}
