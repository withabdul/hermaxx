import type { GroupEvent } from "@/hermes/groupTypes";
import { eventMemberId, eventText } from "@/hermes/groups";
import { sanitizePreview } from "@/lib/format";

export type ThreadSort = "latest" | "newest" | "name";

export interface GroupThread {
  id: string;
  starter: GroupEvent;
  events: GroupEvent[];
  replies: GroupEvent[];
  memberIds: string[];
  paused: boolean;
  title: string;
  createdAt: number;
  lastActivityAt: number;
  lastSeq: number;
}

const MESSAGE_KINDS = new Set(["message.user", "message.member"]);
const THREAD_SORT_KEY = "hermaxx.groupThreadSort";

export function loadThreadSort(): ThreadSort {
  try {
    const raw = localStorage.getItem(THREAD_SORT_KEY);
    if (raw === "latest" || raw === "newest" || raw === "name") return raw;
  } catch {
  }
  return "latest";
}

export function saveThreadSort(sort: ThreadSort): void {
  try {
    localStorage.setItem(THREAD_SORT_KEY, sort);
  } catch {
  }
}

export function threadOf(ev: GroupEvent): string | undefined {
  const id = ev.payload.thread_id;
  return typeof id === "string" && id ? id : undefined;
}

export function threadTitleOf(ev: GroupEvent): string {
  const text = sanitizePreview(eventText(ev));
  if (text) return text;
  const firstAtt = ev.payload.attachments?.[0]?.name;
  if (firstAtt) return firstAtt;
  return "Thread";
}

export function buildThreads(events: GroupEvent[]) {
  const threads = new Map<string, GroupThread>();
  const main: GroupEvent[] = [];

  for (const ev of events) {
    const id = threadOf(ev);
    if (!id) {
      main.push(ev);
      continue;
    }
    const createdAt = ev.created_at ?? 0;
    let thread = threads.get(id);
    if (!thread) {
      if (!MESSAGE_KINDS.has(ev.kind)) {
        main.push(ev);
        continue;
      }
      thread = {
        id,
        starter: ev,
        events: [],
        replies: [],
        memberIds: [],
        paused: false,
        title: threadTitleOf(ev),
        createdAt,
        lastActivityAt: createdAt,
        lastSeq: ev.seq,
      };
      threads.set(id, thread);
      main.push(ev);
    }
    thread.events.push(ev);
    if (ev.seq >= thread.lastSeq) {
      thread.lastSeq = ev.seq;
      if (createdAt >= thread.lastActivityAt) thread.lastActivityAt = createdAt;
    }
    if (ev !== thread.starter && MESSAGE_KINDS.has(ev.kind)) {
      thread.replies.push(ev);
      const member = ev.kind === "message.member" ? eventMemberId(ev) : undefined;
      if (member && !thread.memberIds.includes(member)) thread.memberIds.push(member);
    }
    if (ev.kind === "room.activity" && ev.payload.status === "bounded") thread.paused = true;
    if (ev.kind === "room.continued" || (ev.kind === "message.user" && ev !== thread.starter)) thread.paused = false;
  }

  const starters = new Map<GroupEvent, GroupThread>();
  for (const thread of threads.values()) starters.set(thread.starter, thread);

  return { threads, main, starters };
}

export function sortAndFilterThreads(
  threads: Iterable<GroupThread>,
  sort: ThreadSort,
  query: string,
  activeMemberNames?: (thread: GroupThread) => string,
): GroupThread[] {
  const q = query.trim().toLowerCase();
  const list = [...threads].filter((t) => {
    if (!q) return true;
    if (t.title.toLowerCase().includes(q)) return true;
    if (activeMemberNames && activeMemberNames(t).toLowerCase().includes(q)) return true;
    return t.replies.some((r) => eventText(r).toLowerCase().includes(q));
  });

  list.sort((a, b) => {
    if (sort === "name") {
      const cmp = a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      if (cmp !== 0) return cmp;
      return b.lastSeq - a.lastSeq;
    }
    if (sort === "newest") {
      if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
      return b.starter.seq - a.starter.seq;
    }
    if (b.lastActivityAt !== a.lastActivityAt) return b.lastActivityAt - a.lastActivityAt;
    return b.lastSeq - a.lastSeq;
  });

  return list;
}

export function latestThreadId(events: GroupEvent[]): string | null {
  const { threads } = buildThreads(events);
  const sorted = sortAndFilterThreads(threads.values(), "latest", "");
  return sorted[0]?.id ?? null;
}
