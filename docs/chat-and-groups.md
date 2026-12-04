# Chat & Group Chats

## 1-on-1 Bot Chat (`useBotChat.ts`, `useChatStream.ts`)

### Dual Session ID Invariant

Never mix the two session identifiers:

| Identifier | Source | Used for |
| --- | --- | --- |
| `sessionId` (`storedSessionRef`) | Durable SQLite ID (`stored_session_id` / `session_key`) | REST (`getSessionMessages`, `renameSession`), sidebar selection |
| `rpcSessionRef` | Ephemeral 8-char runtime handle from WS `session.create` / `session.resume` | Live RPCs (`prompt.submit`, `session.steer`, `session.interrupt`, `slash.exec`) |

`useChatStream` accepts events whose `ev.session_id` is empty or matches either `rpcSessionRef` or `storedSessionRef`.

### Session Lifecycle

- **Forever chat:** when `overrideSessionId` is null and `draftNewSession` is false, `useBotChat` loads `getLatestBotSession(bot)` (canonical session). In the canonical chat, `/new` and `/reset` are rerouted to `/compact` with an info toast.
- **Draft new session:** `ws.startNewSession()` sets `draftNewSession = true`. No RPC session is created until the first `sendMessage()`. After `session.create`, `justCreatedIdRef` skips the immediate reload effect so optimistic streaming messages are not cleared.
- **History loading:** when WS is `open`, `useBotChat` calls `session.resume` first (gets `messages`, `inflight`, `info`, and `rpcSessionRef`); if unavailable, it falls back to REST `getSessionMessages(targetId, bot.name)`. Rows map via `mapSessionMessages` (`src/lib/mapMessages.ts`).

### Send, Steer, Interrupt & Model Switch

| Action | RPC | Notes |
| --- | --- | --- |
| Normal send | `session.resume` or `session.create`, then `prompt.submit` | Appends optimistic user + streaming assistant messages |
| Send while streaming | `session.steer` (`{ session_id, text }`) | Requires active `rpcSessionRef`; appends user message without resetting stream |
| Stop | `session.interrupt` | Clears `streaming` and resets `turnState` to `"idle"` |
| Per-chat model switch | `slash.exec` (`/model <model> --provider <p> --session`) | Leaves `config.yaml` unchanged; returns `{ ok: false }` if no session exists yet |

### Streaming Events & Deduplication (`useChatStream.ts`)

| Event | Effect |
| --- | --- |
| `message.start` | Clears `offsetsRef`, sets `streaming = true`, `turnState = "thinking"` |
| `message.delta` | Deduplicates by `offset` per `${turn_id}:${segment ?? 0}` key; appends `payload.text`, sets `turnState = "working"` |
| `reasoning.delta`, `thinking.delta` | Appends reasoning text; `reasoning.available` replaces it |
| `tool.start` / `tool.complete` | Upserts `ChatToolCall` (status, args, summary, resultText, `inlineDiff`, duration) |
| `message.complete` | Finalizes streaming message, updates `contextUsage`, calls `refreshRoster()` and `onTurnComplete` |
| `session.info` / `session.usage` | Updates `sessionModel` (`readSessionModel`) and `contextUsage` (`readContextUsage`) |
| `error` | Ends stream, attaches error to message, settles `turnState` to `"blocked"` |

### Mentions, Server Requests & Bot-to-Bot Cards

- **Mentions:** `useMentions` + `src/lib/mentions.ts` trigger on `MENTION_QUERY_RE` (`@query`). Default profile uses handle `@hermes` (`botHandle`).
- **Bot-to-bot messages:** tool calls named `message_agent` render as `AgentMessageCard` (`src/components/chat/AgentMessageCard.tsx`) with clickable target bot links.
- **Interactive server requests:** `useBotChat` filters `HermesContext.serverRequests` to the active session; while any request is pending, `avatarState` overrides to `"waiting"` and renders `ApprovalCard`.

---

## Group Chats (`src/hermes/groups.ts`, `useGroups.ts`, `useGroupRoom.ts`)

Group Chats use Hermes hosted rooms over `groups.*` JSON-RPC methods (`LONG_MS = 60_000` timeout). Demo mode answers via `src/hermes/demoGroups.ts`.

### State & Live Sync

- `useGroups()` (in `useWorkspace`) checks `groups.capabilities` on WS `open`, pages `groups.list` (`listAll`), filters out disbanded rooms, and debounces (400 ms) reloads on the `groups.changed` gateway event.
- `useGroupRoom(api, roomId, onGone)` fetches `groups.state` + paginated `groups.log` using a monotonic `seq` cursor (`cursor.current`) with a coalesced refresh lock (`reading` / `again`) and polling backstop (`POLL_MS = 2000`, `BACKSTOP_MS = 15_000`). Disbanded/missing rooms trigger `onGone` (`closeGroup`).
- `WorkspaceChat` switches from `ChatPane` to `GroupChatPane` whenever `ws.groupId` is non-null.

### Threads & Shell Display

- Each top-level group message starts a thread; replies carry `payload.thread_id`.
- `buildThreads(events)` (`src/lib/groupThreads.ts`) computes thread roots, titles, activity timestamps, reply counts, participants, and paused state (`GroupThread`). `sortAndFilterThreads` supports client-side search and sorting (`latest`, `newest`, `name`, persisted in `hermaxx.groupThreadSort`).
- `GroupChatPane` renders the group as a searchable/sortable list of `GroupThreadCard` rows (starter preview, latest-reply snippet, participant avatars, reply count, and live typing state) with a bottom composer (`Start a thread in …`). Sending a new thread returns its `threadId` from `useGroupRoom.send()` and immediately opens it.
- Active thread ID lives in `ws.groupThreadId` (cleared when `ws.groupId` changes).
  - **Desktop:** `DesktopGroupWorkspace` renders a resizable split (`GroupChatPane` thread list on the left, persisted via `hermaxx.groupThreadListWidth`, and wide `flex-1` `DesktopThreadPanel` on the right) and automatically opens the latest thread (`latestThreadId`) when entering a group until dismissed.
  - **Mobile:** `GroupChatPane` shows the full-width thread card list; tapping a card or starting a thread opens `MobileThreadScreen` full-screen and pushes `{ hermaxxChat: true, hermaxxThread: true }` to `window.history` so the system back gesture closes the thread cleanly.
- **Group Settings Modal:** clicking the group avatar stack or the thread header info button opens `GroupInspectorModal` (separate `ModalFrame` modal hosting `GroupInspector`) without closing the active thread.

### Routing, Mentions, Actions & Limits

- **Routing (`GroupRouting`):** `"everyone"` | `"lead"` | `"auto"` (edited in `GroupInspector` via `groups.context`).
- **Mentions:** `@everyone` plus member handles (`groupHandle(profile)`). Replying to a bot inside a thread prefills its mention (`GroupReply`).
- **Room controls:** `groups.stop`, `groups.continue` (when a discussion hits round limit), `groups.approve` / `groups.retry` / `groups.discard` (`api.act`), `groups.rename`, `groups.disband`.
- **Files:** upload via `groups.attachment.upload` (base64), download via `groups.attachment.download`.
- **Limits (`src/hermes/groupTypes.ts`):** `MAX_GROUP_NOTES_BYTES = 4096`, `MAX_GROUP_PURPOSE_CHARS = 500`.
