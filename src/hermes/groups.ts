import type {
  GroupAttachment,
  GroupCapabilities,
  GroupContext,
  GroupDownload,
  GroupEvent,
  GroupLogPage,
  GroupMember,
  GroupPendingAction,
  GroupRoom,
  GroupState,
} from "./groupTypes";
import type { GatewayClientInterface } from "./rpcTypes";

const LONG_MS = 60_000;

export function newId(): string {
  if (typeof crypto.randomUUID === "function" && globalThis.isSecureContext) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function groupHandle(profile: string): string {
  return profile.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "bot";
}

export function localMember(profile: string, displayName?: string, handle?: string): GroupMember {
  return {
    member_id: profile,
    profile,
    handle: handle ?? groupHandle(profile),
    display_name: displayName,
    target: { kind: "local", profile },
  };
}

export function eventText(ev: GroupEvent): string {
  const { text, content } = ev.payload;
  return typeof text === "string" ? text : typeof content === "string" ? content : "";
}

export function eventMemberId(ev: GroupEvent): string | undefined {
  return ev.payload.member_id ?? (ev.actor?.kind === "user" ? undefined : ev.actor?.id);
}

export function attachmentKind(mime: string): string {
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  return "file";
}

export function createGroupsApi(gateway: GatewayClientInterface) {
  const call = <T>(method: string, params: Record<string, unknown> = {}) =>
    gateway.request<T>(method, params, LONG_MS);

  return {
    capabilities: () => call<GroupCapabilities>("groups.capabilities"),

    async listAll(): Promise<GroupRoom[]> {
      const rooms: GroupRoom[] = [];
      let offset = 0;
      for (let page = 0; page < 20; page++) {
        const res = await call<{ rooms?: GroupRoom[]; next_offset?: number | null }>("groups.list", {
          limit: 100,
          offset,
        });
        rooms.push(...(res.rooms ?? []));
        if (res.next_offset == null || res.next_offset <= offset) break;
        offset = res.next_offset;
      }
      return rooms;
    },

    create: (name: string, members: GroupMember[], roomId = newId()) =>
      call<{ room: GroupRoom }>("groups.create", { room_id: roomId, name, members }),

    state: (roomId: string) => call<GroupState>("groups.state", { room_id: roomId }),

    log: (roomId: string, sinceSeq: number, limit = 200) =>
      call<GroupLogPage>("groups.log", { room_id: roomId, since_seq: sinceSeq, limit }),

    send: (
      roomId: string,
      eventId: string,
      payload: { text: string; attachments?: GroupAttachment[]; thread_id?: string },
    ) =>
      call<{ event?: GroupEvent; client_event_id?: string; accepted?: boolean; driver_started?: boolean }>("groups.send", {
        room_id: roomId,
        event_id: eventId,
        payload,
      }),

    rename: (roomId: string, name: string) =>
      call<{ room: GroupRoom }>("groups.rename", { room_id: roomId, event_id: newId(), name }),

    setContext: (roomId: string, context: GroupContext) =>
      call("groups.context", { room_id: roomId, event_id: newId(), ...context }),

    disband: (roomId: string) => call("groups.disband", { room_id: roomId, cancel_id: newId() }),

    stop: (roomId: string) => call<{ cancelled?: number }>("groups.stop", { room_id: roomId, cancel_id: newId() }),

    continueDiscussion: (roomId: string, discussionEventId: string) =>
      call("groups.continue", { room_id: roomId, discussion_event_id: discussionEventId }),

    act(roomId: string, action: GroupPendingAction, choice?: "once" | "deny") {
      const base = {
        room_id: roomId,
        member_id: action.member_id,
        task_id: action.task_id,
        execution_generation: action.execution_generation,
      };
      if (action.kind === "approval") {
        return call("groups.approve", {
          ...base,
          request_id: action.request_id ?? action.approval?.request_id,
          choice,
        });
      }
      return call(action.kind === "discard" ? "groups.discard" : "groups.retry", base);
    },

    upload: (roomId: string, file: { name: string; mime: string; data_base64: string }) =>
      call<GroupAttachment>("groups.attachment.upload", {
        room_id: roomId,
        upload_id: newId(),
        kind: attachmentKind(file.mime),
        name: file.name,
        mime: file.mime,
        data_base64: file.data_base64,
      }),

    download: (roomId: string, eventId: string, attachmentId: string) =>
      call<GroupDownload>("groups.attachment.download", {
        room_id: roomId,
        event_id: eventId,
        attachment_id: attachmentId,
      }),
  };
}

export type GroupsApi = ReturnType<typeof createGroupsApi>;
