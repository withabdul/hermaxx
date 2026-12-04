import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";

export function useOperator() {
  const { config, authUser, authNeeded, wsState, hostLabel } = useHermes();

  const name =
    config.mode === "demo"
      ? "Demo Sandbox"
      : authUser?.display_name || authUser?.username || authUser?.user_id || (authNeeded ? "Sign in" : hostLabel);
  const dotClass =
    config.mode === "demo"
      ? "bg-amber-500"
      : wsState === "open"
        ? "bg-ok"
        : wsState === "connecting" || wsState === "reconnecting"
          ? "bg-amber-500"
          : "bg-red-500";

  return { name, initials: name.slice(0, 2).toUpperCase(), dotClass, authNeeded };
}

export function AccountAvatar({ ringClass = "ring-rail" }: { ringClass?: string }) {
  const { initials, dotClass } = useOperator();
  return (
    <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white">
      {initials}
      <span className={clsx("absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2", ringClass, dotClass)} />
    </span>
  );
}
