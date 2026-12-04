export interface GroupMember {
  member_id: string;
  profile: string;
  handle: string;
  display_name?: string;
  target?: Record<string, unknown>;
}

export type GroupRouting = "everyone" | "lead" | "auto";

export interface GroupContext {
  purpose: string;
  notes: string;
  routing?: GroupRouting;
  lead_member_id?: string;
}

export const MAX_GROUP_NOTES_BYTES = 4096;
export const MAX_GROUP_PURPOSE_CHARS = 500;

export interface GroupRoom {
  room_id: string;
  name: string;
  members: GroupMember[];
  authority_gateway_id?: string;
  authority_epoch?: number;
  latest_seq?: number;
  disbanded_at?: number | null;
  updated_at?: number;
}

export interface GroupAttachment {
  attachment_id?: string;
  event_id?: string;
  kind: string;
  name: string;
  mime: string;
  size?: number;
}

export interface GroupEvent {
  seq: number;
  event_id?: string;
  room_id?: string;
  kind: "message.user" | "message.member" | "room.activity" | "room.routed" | "room.continued" | "room.stop_requested" | (string & {});
  payload: {
    text?: string;
    content?: string;
    attachments?: GroupAttachment[];
    member_id?: string;
    thread_id?: string;
    discussion_event_id?: string;
    member_ids?: string[];
    everyone?: boolean;
    fallback?: boolean;
    status?: string;
    error?: string;
    reason?: string;
    [key: string]: unknown;
  };
  actor?: { kind?: string; id?: string; display_name?: string };
  created_at?: number;
}

export interface GroupMemberActivity {
  member_id: string;
  status: string;
  started_at?: number;
  progress_at?: number;
  tool?: string;
  thread_id?: string;
  round_index?: number;
}

export interface GroupPendingAction {
  kind: "approval" | "retry" | "discard" | (string & {});
  member_id: string;
  task_id: string;
  execution_generation: number;
  request_id?: string;
  approval?: {
    request_id?: string;
    prompt_id?: string;
    command?: string;
    description?: string;
    choices?: string[];
  };
}

export interface GroupDriverStatus {
  working?: boolean;
  blocked?: boolean;
  last_error?: string | null;
  member_activity?: GroupMemberActivity[];
  pending_actions?: GroupPendingAction[];
  max_rounds?: number | null;
  max_continues?: number;
  routing_modes?: string[];
}

export interface GroupState {
  room: GroupRoom;
  context?: GroupContext | null;
  driver_status?: GroupDriverStatus;
  change_events?: boolean;
}

export interface GroupCapabilities {
  methods?: string[];
  features?: string[];
  driver?: boolean;
  max_log_limit?: number;
  [key: string]: unknown;
}

export interface GroupLogPage {
  events: GroupEvent[];
  has_more?: boolean;
}

export interface GroupDownload {
  name: string;
  mime: string;
  data_base64: string;
}
