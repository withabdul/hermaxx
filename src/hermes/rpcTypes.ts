// JSON-RPC 2.0 WebSocket (`/api/ws`) & chat timeline types.

export type GatewayConnectionState =
  | "idle"
  | "connecting"
  | "open"
  | "reconnecting"
  | "closed"
  | "error";

export type GatewayEventName =
  | "gateway.ready"
  | "message.start"
  | "message.delta"
  | "message.complete"
  | "reasoning.delta"
  | "reasoning.available"
  | "thinking.delta"
  | "tool.start"
  | "tool.complete"
  | "request.cancel"
  | "session.info"
  | "session.usage"
  /** A skill root moved; payload is `{}` (tui_gateway/change_watcher.py). */
  | "skills.changed"
  | "error"
  | (string & {});

export interface GatewayEvent<P = Record<string, unknown>> {
  type: GatewayEventName;
  session_id?: string;
  seq?: number;
  payload?: P;
}

/** Server→client requests hermaxx can render (see ApprovalCard). Others get -32601 at once. */
export const SUPPORTED_SERVER_REQUESTS: ReadonlySet<string> = new Set([
  "approval",
  "clarify",
  "sudo",
  "secret",
  "vault.code",
  "vault.unlock_prompt",
]);

export interface ServerRequestFrame {
  id: string;
  method: "approval" | "clarify" | "sudo" | "secret" | string;
  params: {
    session_id?: string;
    request_id?: string;
    command?: string;
    description?: string;
    reason?: string;
    tool_name?: string;
    prompt?: string;
    label?: string;
    questions?: Array<{
      id: string;
      question?: string;
      prompt?: string;
      options?: Array<string | { label: string; value?: string }>;
    }>;
    [key: string]: unknown;
  };
}

export interface ToolStartPayload {
  tool_id: string;
  name: string;
  context?: string | null;
  args?: Record<string, unknown> | null;
  args_text?: string | null;
  preview?: string | null;
}

export interface ToolCompletePayload {
  tool_id: string;
  name: string;
  duration_s?: number | null;
  result?: unknown;
  summary?: string | null;
  result_text?: string | null;
  inline_diff?: string | null;
}

export interface MessageDeltaPayload {
  text: string | null;
  turn_id?: string | null;
  segment?: number | null;
  offset?: number | null;
}

export interface MessageCompletePayload {
  text?: string;
  reasoning?: string | null;
  status?: string | null;
  error?: string | null;
  warning?: string | null;
  response_reused?: boolean | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
  } | null;
}

export interface ChatToolCall {
  id: string;
  name: string;
  status: "running" | "done" | "error";
  context?: string | null;
  argsText?: string | null;
  summary?: string | null;
  resultText?: string | null;
  inlineDiff?: string | null;
  durationS?: number | null;
}

export interface ChatAttachment {
  name: string;
  meta: string;
  kind?: "pdf" | "file" | "image";
  url?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  reasoning?: string;
  tools?: ChatToolCall[];
  attachments?: ChatAttachment[];
  streaming?: boolean;
  error?: string | null;
  warning?: string | null;
  timestamp: number;
}

export type BotLiveState =
  | "idle"
  | "thinking"
  | "working"
  | "waiting"
  | "blocked"
  | "done";

export interface GatewayClientInterface {
  readonly state: GatewayConnectionState;
  readonly lastError: string | null;
  connect(profile?: string): Promise<void>;
  disconnect(): void;
  request<T = Record<string, unknown>>(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<T>;
  respondServerRequest(id: string, result: unknown): void;
  rejectServerRequest(id: string, code: number, message: string): void;
  on(type: GatewayEventName | "*", cb: (ev: GatewayEvent) => void): () => void;
  onState(
    cb: (state: GatewayConnectionState, error: string | null) => void,
  ): () => void;
  onServerRequest(cb: (req: ServerRequestFrame) => void): () => void;
}
