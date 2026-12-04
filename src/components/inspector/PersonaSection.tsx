import { useState } from "react";
import { CaretDownIcon, PencilSimpleIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useBotSoul } from "@/hooks/useBotSoul";
import { Markdown } from "@/components/ui/Markdown";

const OPEN_KEY = "hermaxx.inspector.personaOpen";

/** SOUL.md preview in the inspector: collapsible and lazy, clamped until "Show more". */
export function PersonaSection({
  botName,
  version,
  onEdit,
}: {
  botName: string;
  /** Bump to reload after an edit. */
  version: number;
  onEdit: () => void;
}) {
  // Collapsed by default; SOUL.md is fetched only once the section is open.
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === "1");
  const { content, exists, loading } = useBotSoul(botName, version, open);
  const [full, setFull] = useState(false);

  const toggleOpen = () => {
    setOpen((v) => {
      localStorage.setItem(OPEN_KEY, v ? "0" : "1");
      return !v;
    });
  };

  const text = content.trim();
  const long = text.length > 320 || text.split("\n").length > 8;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#64646f] transition-colors hover:text-ink cursor-pointer"
        >
          Persona
          <CaretDownIcon size={11} className={clsx("transition-transform duration-200", !open && "-rotate-90")} />
        </button>
        <button
          type="button"
          onClick={onEdit}
          title="Edit SOUL.md"
          aria-label="Edit persona"
          className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-line-soft hover:text-ink cursor-pointer"
        >
          <PencilSimpleIcon size={13} />
        </button>
      </div>

      {open &&
        (loading && !text ? (
          <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-ink-faint">
            <SpinnerGapIcon size={13} className="animate-spin" /> Loading…
          </div>
        ) : !text ? (
          <button
            type="button"
            onClick={onEdit}
            className="w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-[#84848f] transition-colors hover:border-[#bdbdc7] hover:bg-white hover:text-[#33333a] cursor-pointer"
          >
            {exists ? "SOUL.md is empty" : "No persona yet"} — click to write one
          </button>
        ) : (
          <div className="rounded-2xl border border-[#ececf0] bg-white px-3.5 py-3">
            <div className={clsx("relative", !full && long && "max-h-40 overflow-hidden")}>
              <Markdown content={text} className="persona-md" />
              {!full && long && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-white to-transparent" />
              )}
            </div>
            {long && (
              <button
                type="button"
                onClick={() => setFull((v) => !v)}
                className="mt-1.5 text-[11.5px] font-medium text-imsg-blue hover:underline cursor-pointer"
              >
                {full ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
