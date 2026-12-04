import type { DemoStore } from "./demoData";
import type {
  GroupContext,
  GroupDriverStatus,
  GroupEvent,
  GroupMember,
  GroupRoom,
} from "./groupTypes";
import type { GatewayEvent } from "./rpcTypes";

interface DemoRoom {
  room: GroupRoom;
  context: GroupContext;
  events: GroupEvent[];
  activity: Map<string, { status: string; thread_id: string }>;
  rounds: Map<string, number>;
  files: Map<string, { name: string; mime: string; data_base64: string }>;
}

const MAX_ROUNDS = 2;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nowS = () => Date.now() / 1000;

const DEMO_METHODS = [
  "groups.capabilities", "groups.list", "groups.create", "groups.state", "groups.send", "groups.rename",
  "groups.context", "groups.log", "groups.disband", "groups.stop", "groups.continue", "groups.retry",
  "groups.approve", "groups.attachment.upload", "groups.attachment.download",
];

export function createDemoGroups(store: DemoStore, emit: (ev: GatewayEvent) => void) {
  const rooms = new Map<string, DemoRoom>();
  const stopped = new Set<string>();
  let nextAttId = 1;

  const changed = (roomId: string) => emit({ type: "groups.changed", payload: { room_ids: [roomId] } });

  const append = (r: DemoRoom, ev: Omit<GroupEvent, "seq" | "created_at" | "room_id">) => {
    const event: GroupEvent = {
      ...ev,
      seq: r.events.length + 1,
      room_id: r.room.room_id,
      created_at: nowS(),
      event_id: ev.event_id ?? `ev_${r.events.length + 1}_${Date.now()}`,
    };
    r.events.push(event);
    r.room.latest_seq = event.seq;
    r.room.updated_at = event.created_at;
    changed(r.room.room_id);
    return event;
  };

  const need = (id: unknown) => {
    const r = rooms.get(String(id || ""));
    if (!r || r.room.disbanded_at) throw new Error("hosted room not found");
    return r;
  };

  const label = (m: GroupMember) => m.display_name || m.profile;

  const targetsFor = (r: DemoRoom, text: string): { ids: string[]; routed: boolean } => {
    const members = r.room.members;
    if (/@(all|everyone)\b/i.test(text)) return { ids: members.map((m) => m.member_id), routed: false };
    const named = members.filter((m) => new RegExp(`@${m.handle}\\b`, "i").test(text));
    if (named.length) return { ids: named.map((m) => m.member_id), routed: false };
    if (r.context.routing === "lead") {
      const lead = members.find((m) => m.member_id === r.context.lead_member_id) ?? members[0];
      return { ids: lead ? [lead.member_id] : [], routed: false };
    }
    if (r.context.routing === "auto") {
      const pick = members[Math.floor(Math.random() * members.length)];
      return { ids: pick ? [pick.member_id] : [], routed: true };
    }
    return { ids: members.map((m) => m.member_id), routed: false };
  };

  async function answer(r: DemoRoom, ids: string[], threadId: string, discussion: string, prompt: string) {
    const roomId = r.room.room_id;
    for (const id of ids) {
      if (stopped.has(roomId)) break;
      const member = r.room.members.find((m) => m.member_id === id);
      if (!member) continue;
      r.activity.set(id, { status: "running", thread_id: threadId });
      changed(roomId);
      await wait(700 + Math.random() * 600);
      r.activity.delete(id);
      if (stopped.has(roomId)) break;
      const others = r.room.members.filter((m) => m.member_id !== id);
      const peer = others[0];
      const round = r.rounds.get(discussion) ?? 0;
      const handOff = peer && round < MAX_ROUNDS && ids.length === 1 && /\b(discuss|debat|diskusi|team)\b/i.test(prompt);
      const text = handOff
        ? `Halo dari **${label(member)}**. Menurut gw kita mulai dari yang paling simpel. @${peer.handle}, lo setuju?`
        : `Siap, ini **${label(member)}** (Demo Sandbox). Gw baca: “${prompt.slice(0, 80)}”.`;
      append(r, {
        kind: "message.member",
        payload: { member_id: id, text, thread_id: threadId, discussion_event_id: discussion },
        actor: { kind: "member", id, display_name: label(member) },
      });
      if (handOff) {
        r.rounds.set(discussion, round + 1);
        if (round + 1 >= MAX_ROUNDS) {
          append(r, {
            kind: "room.activity",
            payload: { status: "bounded", thread_id: threadId, discussion_event_id: discussion },
          });
          break;
        }
        void answer(r, [peer.member_id], threadId, discussion, prompt);
        break;
      }
    }
    changed(roomId);
  }

  const driverStatus = (r: DemoRoom): GroupDriverStatus => ({
    working: r.activity.size > 0,
    member_activity: [...r.activity].map(([member_id, a]) => ({
      member_id,
      status: a.status,
      thread_id: a.thread_id,
    })),
    pending_actions: [],
    max_rounds: MAX_ROUNDS,
    max_continues: 5,
    routing_modes: ["everyone", "lead", "auto"],
  });

  function handle(method: string, params: Record<string, unknown>): unknown {
    switch (method) {
      case "groups.capabilities":
        return { driver: true, methods: DEMO_METHODS, features: ["room_identity", "monotonic_log"], max_log_limit: 500 };
      case "groups.list":
        return {
          rooms: [...rooms.values()]
            .filter((r) => !r.room.disbanded_at)
            .map((r) => structuredClone(r.room))
            .sort((a, b) => (b.updated_at ?? 0) - (a.updated_at ?? 0)),
          next_offset: null,
        };
      case "groups.create": {
        const id = String(params.room_id);
        const existing = rooms.get(id);
        if (existing) return { room: structuredClone(existing.room) };
        const members = (params.members as GroupMember[]).map((m) => ({
          ...m,
          display_name: m.display_name || store.bots.find((b) => b.name === m.profile)?.display_name || m.profile,
        }));
        const r: DemoRoom = {
          room: { room_id: id, name: String(params.name || "Group"), members, authority_epoch: 1, latest_seq: 0, updated_at: nowS() },
          context: { purpose: "", notes: "", routing: "everyone" },
          events: [],
          activity: new Map(),
          rounds: new Map(),
          files: new Map(),
        };
        rooms.set(id, r);
        changed(id);
        return { room: structuredClone(r.room) };
      }
      case "groups.state": {
        const r = need(params.room_id);
        return {
          room: structuredClone(r.room),
          context: { ...r.context },
          driver_status: driverStatus(r),
          change_events: true,
        };
      }
      case "groups.log": {
        const r = need(params.room_id);
        const since = Number(params.since_seq ?? 0);
        const limit = Number(params.limit ?? 100);
        const fresh = r.events.filter((e) => e.seq > since);
        return { events: structuredClone(fresh.slice(0, limit)), has_more: fresh.length > limit };
      }
      case "groups.send": {
        const r = need(params.room_id);
        const clientId = String(params.event_id);
        const dup = r.events.find((e) => e.event_id === `user:${clientId}`);
        if (dup) return { event: dup, client_event_id: clientId, accepted: true };
        const payload = (params.payload ?? {}) as { text?: string; thread_id?: string; attachments?: unknown[] };
        const threadId = payload.thread_id || clientId;
        stopped.delete(r.room.room_id);
        const event = append(r, {
          event_id: `user:${clientId}`,
          kind: "message.user",
          payload: { ...payload, thread_id: threadId } as GroupEvent["payload"],
          actor: { kind: "user", id: "user" },
        });
        const { ids, routed } = targetsFor(r, payload.text ?? "");
        if (routed) {
          append(r, {
            kind: "room.routed",
            payload: { discussion_event_id: event.event_id, thread_id: threadId, member_ids: ids, everyone: false, fallback: false },
          });
        }
        void answer(r, ids, threadId, String(event.event_id), payload.text ?? "");
        return { event, client_event_id: clientId, accepted: true, driver_started: true };
      }
      case "groups.rename": {
        const r = need(params.room_id);
        r.room.name = String(params.name || r.room.name);
        changed(r.room.room_id);
        return { room: structuredClone(r.room) };
      }
      case "groups.context": {
        const r = need(params.room_id);
        r.context = {
          purpose: String(params.purpose ?? ""),
          notes: String(params.notes ?? ""),
          routing: (params.routing as GroupContext["routing"]) ?? "everyone",
          lead_member_id: params.lead_member_id ? String(params.lead_member_id) : undefined,
        };
        changed(r.room.room_id);
        return { ok: true };
      }
      case "groups.disband": {
        const r = need(params.room_id);
        r.room.disbanded_at = nowS();
        changed(r.room.room_id);
        return { tombstone: { room_id: r.room.room_id } };
      }
      case "groups.stop": {
        const r = need(params.room_id);
        stopped.add(r.room.room_id);
        const cancelled = r.activity.size;
        r.activity.clear();
        append(r, { kind: "room.stop_requested", payload: {} });
        return { cancelled };
      }
      case "groups.continue": {
        const r = need(params.room_id);
        const discussion = String(params.discussion_event_id);
        const bounded = [...r.events].reverse().find((e) => e.payload.discussion_event_id === discussion);
        r.rounds.set(discussion, 0);
        const event = append(r, {
          kind: "room.continued",
          payload: { discussion_event_id: discussion, thread_id: bounded?.payload.thread_id, grant: 1 },
        });
        const last = [...r.events].reverse().find((e) => e.kind === "message.member" && e.payload.discussion_event_id === discussion);
        const next = r.room.members.find((m) => m.member_id !== last?.payload.member_id);
        if (next) void answer(r, [next.member_id], String(bounded?.payload.thread_id ?? ""), discussion, "discuss");
        return { continued: true, event };
      }
      case "groups.retry":
        return { retried: true, task: {} };
      case "groups.approve":
        return { approved: true, result: {} };
      case "groups.attachment.upload": {
        const r = need(params.room_id);
        const id = `att_${Date.now()}_${nextAttId++}`;
        const data = String(params.data_base64 ?? "");
        r.files.set(id, { name: String(params.name), mime: String(params.mime), data_base64: data });
        return {
          attachment_id: id,
          kind: String(params.kind),
          name: String(params.name),
          mime: String(params.mime),
          size: Math.floor((data.length * 3) / 4),
        };
      }
      case "groups.attachment.download": {
        const r = need(params.room_id);
        const file = r.files.get(String(params.attachment_id));
        if (!file) throw new Error("attachment not found");
        return file;
      }
      default:
        return undefined;
    }
  }

  return { handle };
}
