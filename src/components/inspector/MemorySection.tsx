import { useCallback, useEffect, useState } from "react";
import { ArrowClockwiseIcon, CaretDownIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { Collapse } from "@/components/ui/Collapse";
import { useHermes } from "@/context/HermesContext";

const OPEN_KEY = "hermaxx.inspector.memoryOpen";
/** Hermes' memory store separates entries with this (tools/memory_tool_store.py). */
const ENTRY_DELIMITER = "\n§\n";

type FileKey = "memory" | "user";

const FILES: Array<{ key: FileKey; label: string; file: string; hint: string }> = [
  { key: "memory", label: "Memory", file: "MEMORY.md", hint: "What the bot noted about its work and setup" },
  { key: "user", label: "User", file: "USER.md", hint: "What the bot noted about you" },
];

type Loaded = Record<FileKey, string | null>;

function entriesOf(text: string | null): string[] {
  return (text ?? "")
    .split(ENTRY_DELIMITER)
    .map((e) => e.trim())
    .filter(Boolean);
}

/**
 * Read-only view of the bot's built-in memory (memories/MEMORY.md + USER.md).
 * Collapsed by default and lazy: nothing is fetched until it is opened.
 */
export function MemorySection({ botName, profilePath }: { botName: string; profilePath?: string }) {
  const { rest } = useHermes();
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === "1");
  const [tab, setTab] = useState<FileKey>("memory");
  const [data, setData] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Another bot: drop what was loaded; it reloads only if the section is open.
  useEffect(() => {
    setData(null);
    setError(null);
  }, [botName]);

  const load = useCallback(async () => {
    if (!profilePath) {
      setError("Profile path unknown");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const dir = `${profilePath.replace(/\/+$/, "")}/memories`;
      const [memory, user] = await Promise.all(FILES.map((f) => rest.readTextFile(`${dir}/${f.file}`)));
      setData({ memory, user });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read memory");
    } finally {
      setLoading(false);
    }
  }, [profilePath, rest]);

  // Lazy: fetch the first time the section is open for this bot.
  useEffect(() => {
    if (open && !data && !loading && !error) void load();
  }, [data, error, load, loading, open]);

  const toggleOpen = () => {
    setOpen((v) => {
      localStorage.setItem(OPEN_KEY, v ? "0" : "1");
      return !v;
    });
  };

  const current = FILES.find((f) => f.key === tab)!;
  const entries = entriesOf(data?.[tab] ?? null);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          className="tactile inline-flex origin-left items-center gap-1 text-[12.5px] font-medium text-ink-mid hover:text-ink cursor-pointer"
        >
          Memory
          <CaretDownIcon size={11} className={clsx("transition-[rotate] duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)]", !open && "-rotate-90")} />
        </button>
        {open && (
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            title="Reload memory"
            aria-label="Reload memory"
            className="tactile flex size-6 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink disabled:pointer-events-none cursor-pointer"
          >
            <ArrowClockwiseIcon size={13} className={loading ? "animate-spin" : undefined} />
          </button>
        )}
      </div>

      <Collapse open={open}>
        <div className="rounded-2xl border border-line-soft bg-white">
          <div className="flex gap-0.5 border-b border-surface-soft p-1.5" role="tablist" aria-label="Memory file">
            {FILES.map((f) => {
              const count = entriesOf(data?.[f.key] ?? null).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === f.key}
                  onClick={() => setTab(f.key)}
                  className={clsx(
                    "tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1 text-[11.5px] font-medium cursor-pointer",
                    tab === f.key ? "bg-surface-soft text-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {f.label}
                  {data && <span className="text-[10.5px] font-normal text-ink-faint tabular">{count}</span>}
                </button>
              );
            })}
          </div>

          <div className="max-h-72 overflow-y-auto px-3 py-2.5">
            {loading && !data ? (
              <div className="flex items-center gap-2 py-3 text-xs text-ink-faint">
                <SpinnerGapIcon size={13} className="animate-spin" /> Loading…
              </div>
            ) : error ? (
              <p className="py-3 text-xs text-red-600">{error}</p>
            ) : entries.length === 0 ? (
              <p className="py-3 text-center text-xs text-ink-faint">
                {data?.[tab] === null ? `No ${current.file} yet` : `${current.file} is empty`}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {entries.map((entry, i) => (
                  <li
                    key={i}
                    className="whitespace-pre-wrap rounded-lg bg-surface-subtle px-2.5 py-1.5 text-[11.5px] leading-normal wrap-anywhere text-ink-body"
                  >
                    {entry}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="border-t border-surface-soft px-3 py-1.5 text-[10.5px] text-ink-faint">
            {current.hint} · read-only
          </p>
        </div>
      </Collapse>
    </div>
  );
}
