import type { GroupEvent } from "@/hermes/groupTypes";
import { eventMemberId } from "@/hermes/groups";

export interface GroupThread {
  id: string;
  starter: GroupEvent;
  events: GroupEvent[];
  replies: GroupEvent[];
  memberIds: string[];
  paused: boolean;
}

const MESSAGE_KINDS = new Set(["message.user", "message.member"]);

export function threadOf(ev: GroupEvent): string | undefined {
  const id = ev.payload.thread_id;
  return typeof id === "string" && id ? id : undefined;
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
    let thread = threads.get(id);
    if (!thread) {
      if (!MESSAGE_KINDS.has(ev.kind)) {
        main.push(ev);
        continue;
      }
      thread = { id, starter: ev, events: [], replies: [], memberIds: [], paused: false };
      threads.set(id, thread);
      main.push(ev);
    }
    thread.events.push(ev);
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
