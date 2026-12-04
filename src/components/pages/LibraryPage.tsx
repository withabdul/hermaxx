import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowClockwiseIcon,
  CaretRightIcon,
  DownloadSimpleIcon,
  EyeIcon,
  EyeSlashIcon,
  FileIcon,
  FileImageIcon,
  FileTextIcon,
  FolderIcon,
  SpinnerGapIcon,
  XIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { ManagedFileEntry, ManagedFilesResponse } from "@/hermes/types";
import { useBotWorkspaces, type Workspace } from "@/hooks/useBotWorkspaces";
import { formatBotName, formatBytes, formatRosterTime } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { PageShell } from "./PageShell";

const TEXT_PREVIEW_MAX = 512 * 1024;
const TEXT_EXT = /\.(md|txt|json|ya?ml|csv|log|py|ts|tsx|js|html|css|sh|toml|ini|xml)$/i;

function isImage(e: ManagedFileEntry) {
  return Boolean(e.mime_type?.startsWith("image/"));
}
function isText(e: ManagedFileEntry) {
  return Boolean(e.mime_type?.startsWith("text/")) || TEXT_EXT.test(e.name);
}

function EntryIcon({ entry }: { entry: ManagedFileEntry }) {
  if (entry.is_directory) return <FolderIcon size={18} weight="fill" className="text-folder" />;
  if (isImage(entry)) return <FileImageIcon size={18} className="text-ink-muted" />;
  if (isText(entry)) return <FileTextIcon size={18} className="text-ink-muted" />;
  return <FileIcon size={18} className="text-ink-muted" />;
}

type Preview =
  | { kind: "loading"; entry: ManagedFileEntry }
  | { kind: "image"; entry: ManagedFileEntry; url: string }
  | { kind: "text"; entry: ManagedFileEntry; text: string }
  | { kind: "none"; entry: ManagedFileEntry }
  | { kind: "error"; entry: ManagedFileEntry; message: string };

export function LibraryPage() {
  const { rest, bots, pushToast } = useHermes();
  const { workspaces, loading: loadingWorkspaces } = useBotWorkspaces();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [rootPath, setRootPath] = useState<string | null>(null);
  const [listing, setListing] = useState<ManagedFilesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  // Pick the first workspace once they load.
  useEffect(() => {
    if (!workspace && workspaces.length > 0) setWorkspace(workspaces[0]);
  }, [workspace, workspaces]);

  const load = useCallback(
    async (path?: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await rest.listFiles(path);
        setListing(res);
        return res;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load folder");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [rest],
  );

  // Open the workspace root when the workspace changes.
  useEffect(() => {
    if (!workspace) return;
    setPreview(null);
    void load(workspace.path ?? undefined).then((res) => setRootPath(res?.path ?? workspace.path));
  }, [load, workspace]);

  // Free the object URL of an image preview.
  useEffect(() => {
    return () => {
      if (preview?.kind === "image") URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const entries = useMemo(
    () => (listing?.entries ?? []).filter((e) => showHidden || !e.name.startsWith(".")),
    [listing, showHidden],
  );

  // Breadcrumb from the workspace root down to the current folder.
  const crumbs = useMemo(() => {
    const current = listing?.path;
    if (!current) return [];
    const root = rootPath && current.startsWith(rootPath) ? rootPath : "/";
    const rest = current.slice(root.length).split("/").filter(Boolean);
    const out = [{ label: workspace?.label ?? root, path: root }];
    let acc = root.replace(/\/$/, "");
    for (const part of rest) {
      acc = `${acc}/${part}`;
      out.push({ label: part, path: acc });
    }
    return out;
  }, [listing?.path, rootPath, workspace?.label]);

  const openEntry = async (entry: ManagedFileEntry) => {
    if (entry.is_directory) {
      setPreview(null);
      void load(entry.path);
      return;
    }
    const canPreview = isImage(entry) || (isText(entry) && (entry.size ?? 0) <= TEXT_PREVIEW_MAX);
    if (!canPreview) {
      setPreview({ kind: "none", entry });
      return;
    }
    setPreview({ kind: "loading", entry });
    try {
      const blob = await rest.getFileBlob(entry.path);
      const next: Preview = isImage(entry)
        ? { kind: "image", entry, url: URL.createObjectURL(blob) }
        : { kind: "text", entry, text: await blob.text() };
      // Ignore the result if the user opened another file meanwhile.
      setPreview((p) => {
        if (p?.entry.path === entry.path) return next;
        if (next.kind === "image") URL.revokeObjectURL(next.url);
        return p;
      });
    } catch (e) {
      setPreview({ kind: "error", entry, message: e instanceof Error ? e.message : "Could not load file" });
    }
  };

  const download = async (entry: ManagedFileEntry) => {
    try {
      const blob = await rest.getFileBlob(entry.path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = entry.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      pushToast({ tone: "err", title: "Download failed", detail: e instanceof Error ? e.message : undefined });
    }
  };

  const botLabel = (name: string) => {
    const b = bots.find((x) => x.name === name);
    return b ? formatBotName(b) : name;
  };

  return (
    <PageShell
      title="Library"
      subtitle="Files your bots create in their workspaces"
      actions={
        <>
          <button
            type="button"
            onClick={() => setShowHidden((v) => !v)}
            title={showHidden ? "Hide hidden files" : "Show hidden files"}
            aria-label={showHidden ? "Hide hidden files" : "Show hidden files"}
            className="flex size-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            {showHidden ? <EyeIcon size={15} /> : <EyeSlashIcon size={15} />}
          </button>
          <button
            type="button"
            onClick={() => listing && void load(listing.path)}
            title="Refresh"
            aria-label="Refresh"
            className="flex size-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            <ArrowClockwiseIcon size={15} className={loading ? "animate-spin" : undefined} />
          </button>
        </>
      }
    >
      <div className="relative flex h-full divide-x divide-line-soft max-lg:flex-col max-lg:divide-x-0">
        {/* Workspaces */}
        <div className="flex w-60 shrink-0 flex-col overflow-y-auto bg-surface-muted p-2 max-lg:w-full max-lg:flex-row max-lg:gap-1.5 max-lg:overflow-x-auto max-lg:overflow-y-hidden max-lg:border-b max-lg:border-line-soft">
          <p className="max-lg:hidden px-2 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-wide text-ink-faint">Workspaces</p>
          {loadingWorkspaces && workspaces.length === 0 ? (
            <div className="flex items-center gap-2 px-2 py-3 text-xs text-ink-faint">
              <SpinnerGapIcon size={13} className="animate-spin" /> Loading…
            </div>
          ) : (
            workspaces.map((ws) => {
              const active = workspace?.path === ws.path;
              return (
                <button
                  key={ws.path ?? "__default__"}
                  type="button"
                  onClick={() => setWorkspace(ws)}
                  title={ws.path ?? "Server default folder"}
                  className={clsx(
                    "mb-0.5 flex w-full flex-col gap-1.5 rounded-xl max-lg:mb-0 max-lg:w-auto max-lg:max-w-52 max-lg:shrink-0 px-2.5 py-2 text-left transition-colors cursor-pointer",
                    active ? "bg-white shadow-xs border border-line-mid" : "border border-transparent hover:bg-line",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <FolderIcon size={15} weight="fill" className="shrink-0 text-folder" />
                    <span className="truncate text-[13px] font-medium text-ink">{ws.label}</span>
                  </span>
                  <span className="flex items-center gap-1" title={ws.bots.map(botLabel).join(", ")}>
                    {ws.bots.slice(0, 5).map((b) => (
                      <BotAvatar key={b} botName={b} size={16} />
                    ))}
                    <span className="ml-1 truncate text-[11px] text-ink-faint">
                      {ws.bots.length === 1 ? botLabel(ws.bots[0]) : `${ws.bots.length} bots`}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Files */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-line-soft px-4 text-[12.5px]">
            {crumbs.map((c, i) => (
              <span key={c.path} className="flex shrink-0 items-center gap-1">
                {i > 0 && <CaretRightIcon size={11} className="text-ink-subtle" />}
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    void load(c.path);
                  }}
                  className={clsx(
                    "rounded-md px-1.5 py-0.5 transition-colors hover:bg-surface-subtle cursor-pointer",
                    i === crumbs.length - 1 ? "font-medium text-ink" : "text-ink-muted",
                  )}
                >
                  {c.label}
                </button>
              </span>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {error ? (
              <div className="px-6 py-14 text-center text-[13px] text-red-600">{error}</div>
            ) : loading && !listing ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-faint">
                <SpinnerGapIcon size={14} className="animate-spin" /> Loading files…
              </div>
            ) : entries.length === 0 ? (
              <div className="px-6 py-14 text-center text-[13px] text-ink-muted">This folder is empty</div>
            ) : (
              <ul className="divide-y divide-line-soft">
                {entries.map((entry) => (
                  <li key={entry.path}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => void openEntry(entry)}
                      onKeyDown={(e) => e.key === "Enter" && void openEntry(entry)}
                      className={clsx(
                        "group flex items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-muted cursor-pointer",
                        preview?.entry.path === entry.path && "bg-imsg-blue/6",
                      )}
                    >
                      <EntryIcon entry={entry} />
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{entry.name}</span>
                      <span className="w-20 shrink-0 text-right text-xs text-ink-faint tabular">
                        {entry.is_directory ? "" : formatBytes(entry.size)}
                      </span>
                      <span className="w-24 shrink-0 text-right text-xs text-ink-faint max-lg:hidden">
                        {entry.mtime ? formatRosterTime(entry.mtime * 1000) : ""}
                      </span>
                      <span className="w-7 shrink-0">
                        {!entry.is_directory && (
                          <button
                            type="button"
                            title="Download"
                            aria-label={`Download ${entry.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void download(entry);
                            }}
                            className="flex size-7 items-center justify-center rounded-md text-ink-muted opacity-0 transition-opacity hover:bg-white hover:text-ink group-hover:opacity-100 focus:opacity-100 max-lg:opacity-100 pointer-coarse:opacity-100 cursor-pointer"
                          >
                            <DownloadSimpleIcon size={14} />
                          </button>
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <div className="flex w-96 shrink-0 flex-col bg-inspector max-lg:absolute max-lg:inset-0 max-lg:z-10 max-lg:w-full">
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line-soft px-3">
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">{preview.entry.name}</span>
              <button
                type="button"
                onClick={() => void download(preview.entry)}
                title="Download"
                aria-label="Download"
                className="flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink cursor-pointer"
              >
                <DownloadSimpleIcon size={14} />
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                title="Close preview"
                aria-label="Close preview"
                className="flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink cursor-pointer"
              >
                <XIcon size={14} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              {preview.kind === "loading" && (
                <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-faint">
                  <SpinnerGapIcon size={14} className="animate-spin" /> Loading…
                </div>
              )}
              {preview.kind === "image" && (
                <img src={preview.url} alt={preview.entry.name} className="mx-auto max-w-full rounded-lg border border-line-soft" />
              )}
              {preview.kind === "text" && (
                <pre className="whitespace-pre-wrap wrap-break-word font-mono text-[11.5px] leading-relaxed text-ink-soft">
                  {preview.text}
                </pre>
              )}
              {preview.kind === "none" && (
                <div className="py-14 text-center text-[12.5px] text-ink-muted">
                  No preview for this file type.
                  <br />
                  {formatBytes(preview.entry.size)}
                </div>
              )}
              {preview.kind === "error" && (
                <div className="py-14 text-center text-[12.5px] text-red-600">{preview.message}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
