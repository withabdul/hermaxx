import { useCallback, useEffect, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import { newId, type GroupsApi } from "@/hermes/groups";
import type {
  GroupAttachment,
  GroupContext,
  GroupEvent,
  GroupPendingAction,
  GroupState,
} from "@/hermes/groupTypes";

const POLL_MS = 2000;
const BACKSTOP_MS = 15_000;

export interface GroupReply {
  threadId: string;
  handle?: string;
  name: string;
  quote: string;
}

interface PendingSend {
  eventId: string;
  text: string;
  threadId: string;
  inThread?: string;
}

function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  const err = e as { message?: unknown; data?: { detail?: unknown } } | null;
  if (typeof err?.data?.detail === "string") return err.data.detail;
  if (typeof err?.message === "string") return err.message;
  return String(e);
}

export function useGroupRoom(api: GroupsApi, roomId: string | null, onGone?: () => void) {
  const { gateway, wsState, pushToast } = useHermes();
  const [state, setState] = useState<GroupState | null>(null);
  const [events, setEvents] = useState<GroupEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);

  const cursor = useRef(0);
  const reading = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const current = useRef(roomId);
  const pending = useRef<PendingSend | null>(null);
  current.current = roomId;

  const read = useCallback(async () => {
    const id = current.current;
    if (!id) return;
    const snapshot = await api.state(id);
    if (current.current !== id) return;
    setState(snapshot);
    const fresh: GroupEvent[] = [];
    for (let page = 0; page < 50; page++) {
      const res = await api.log(id, cursor.current, 200);
      if (current.current !== id) return;
      const next = (res.events ?? []).filter((e) => e.seq > cursor.current).sort((a, b) => a.seq - b.seq);
      if (!next.length) break;
      fresh.push(...next);
      cursor.current = next[next.length - 1].seq;
      if (!res.has_more) break;
    }
    if (fresh.length) setEvents((prev) => [...prev, ...fresh]);
  }, [api]);

  const refresh = useCallback(async () => {
    if (reading.current) {
      again.current = true;
      return reading.current;
    }
    const run = (async () => {
      do {
        again.current = false;
        const id = current.current;
        try {
          await read();
          if (current.current === id) setError(null);
        } catch (e) {
          if (current.current !== id) continue;
          const msg = errorText(e);
          setError(msg);
          if (/not found|disband/i.test(msg)) onGone?.();
        }
      } while (again.current);
    })();
    reading.current = run;
    try {
      await run;
    } finally {
      reading.current = null;
    }
  }, [read, onGone]);

  useEffect(() => {
    cursor.current = 0;
    pending.current = null;
    setEvents([]);
    setState(null);
    setError(null);
    if (!roomId) return;
    setLoading(true);
    void refresh().finally(() => setLoading(false));
  }, [roomId, refresh]);

  useEffect(() => {
    if (!roomId) return;
    const off = gateway.on("groups.changed", (ev) => {
      const ids = (ev.payload as { room_ids?: string[] | null } | undefined)?.room_ids;
      if (!ids || ids.includes(roomId)) void refresh();
    });
    return off;
  }, [gateway, roomId, refresh]);

  useEffect(() => {
    if (roomId && wsState === "open") void refresh();
  }, [roomId, wsState, refresh]);

  const pushed = state?.change_events === true;
  const working = Boolean(state?.driver_status?.working);
  useEffect(() => {
    if (!roomId) return;
    const ms = pushed && !working ? BACKSTOP_MS : POLL_MS;
    const t = window.setInterval(() => void refresh(), ms);
    return () => window.clearInterval(t);
  }, [roomId, pushed, working, refresh]);

  const guard = async <T,>(fn: () => Promise<T>, failTitle: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const out = await fn();
      void refresh();
      return out;
    } catch (e) {
      pushToast({ tone: "err", title: failTitle, detail: errorText(e) });
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const send = async (text: string, attachments: GroupAttachment[], inThread?: string): Promise<string | null> => {
    if (!roomId) return null;
    const prev = pending.current;
    const retry = prev && prev.text === text && prev.inThread === inThread;
    const threadId = inThread ?? (retry ? prev.threadId : newId());
    const eventId = retry ? prev.eventId : newId();
    pending.current = { eventId, text, threadId, inThread };
    setSending(true);
    try {
      const res = await api.send(roomId, eventId, {
        text,
        thread_id: threadId,
        ...(attachments.length ? { attachments } : {}),
      });
      if (res?.accepted === false) {
        throw new Error("Message was not accepted by the room gateway");
      }
      pending.current = null;
      await refresh().catch(() => {});
      return threadId;
    } catch (e) {
      pushToast({ tone: "err", title: "Message not sent", detail: errorText(e) });
      return null;
    } finally {
      setSending(false);
    }
  };

  const upload = async (file: File): Promise<GroupAttachment | null> => {
    if (!roomId) return null;
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
        reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
        reader.readAsDataURL(file);
      });
      const res = await api.upload(roomId, {
        name: file.name,
        mime: file.type || "application/octet-stream",
        data_base64: data,
      });
      const { attachment_id, kind, name, mime, size } = res;
      return { attachment_id, kind, name, mime, size };
    } catch (e) {
      pushToast({ tone: "err", title: `Upload failed: ${file.name}`, detail: errorText(e) });
      return null;
    }
  };

  const download = async (eventId: string, att: GroupAttachment) => {
    if (!roomId || !att.attachment_id) return;
    try {
      const res = await api.download(roomId, att.event_id || eventId, att.attachment_id);
      const bytes = Uint8Array.from(atob(res.data_base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: res.mime || att.mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = res.name || att.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      pushToast({ tone: "err", title: "Download failed", detail: errorText(e) });
    }
  };

  return {
    roomId,
    state,
    room: state?.room ?? null,
    context: state?.context ?? null,
    driver: state?.driver_status ?? null,
    events,
    loading,
    error,
    sending,
    busy,
    refresh,
    send,
    upload,
    download,
    stop: () => roomId && guard(() => api.stop(roomId), "Could not stop"),
    continueDiscussion: (discussionEventId: string) =>
      roomId && guard(() => api.continueDiscussion(roomId, discussionEventId), "Could not continue"),
    act: (action: GroupPendingAction, choice?: "once" | "deny") =>
      roomId && guard(() => api.act(roomId, action, choice), "Action failed"),
    rename: (name: string) => (roomId ? guard(() => api.rename(roomId, name), "Could not rename") : undefined),
    setContext: (ctx: GroupContext) =>
      roomId ? guard(() => api.setContext(roomId, ctx), "Could not save settings") : undefined,
    disband: () => (roomId ? guard(() => api.disband(roomId), "Could not disband") : undefined),
  };
}

export type GroupRoomHandle = ReturnType<typeof useGroupRoom>;
