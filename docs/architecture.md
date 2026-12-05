# Architecture & State Map

## Boot & State Hierarchy

`src/main.tsx` mounts `App` (`src/App.tsx`), which wraps `BotWorkspace` in a single `HermesProvider` (`src/context/HermesContext.tsx`).

```mermaid
flowchart TD
    M["main.tsx -> App.tsx"] --> P["HermesProvider (HermesContext.tsx)"]
    P -->|"1. GET /__hermaxx/proxy-status"| P1["Resolve proxyMeta & auto-switch to live if no saved config"]
    P1 -->|"2. gateway.connect(activeBotName)"| P2["Open WS for active profile"]
    P2 -->|"3. refreshRoster()"| P3["getStatus -> getAuthMe -> RPC profiles.list (REST getProfiles fallback)"]
    P3 --> W["BotWorkspace: useWorkspace() + useIsMobile()"]
    W -->|"desktop (>=1024px)"| D["DesktopShell (lazy)"]
    W -->|"mobile (<1024px)"| MB["MobileShell (lazy)"]
    W --> MOD["Shared Modals + ToastStack"]
```

### Layer Boundaries

| Layer | File | Owns |
| --- | --- | --- |
| Protocol clients | `src/hermes/` | React-free REST, WS JSON-RPC, groups, storage, Demo Sandbox (`docs/protocol.md`) |
| App context | `src/context/HermesContext.tsx` | Builds demo and live `{ rest, gateway }` bundles once; exposes active pair via `useHermes().rest` / `.gateway`; holds `config`, `proxyMeta`, `proxyReady`, `wsState`, `status`, `authUser`, `authNeeded`, sorted `bots`, `activeBotName`, `unreadBots`, `serverRequests`, `toasts` |
| Workspace state | `src/hooks/useWorkspace.ts` | Composes app state into one `Workspace` (`ws`) prop: `view`, `pluginsBot`, `routinesFilter`, `selectedSessionId`, `draftNewSession`, `groupId`, `groupThreadId`, `groupInspectorOpen`, `soulVersion`, modal flags, plus `chat`, `botSessions`, `routines`, `groups`, `groupRoom` |
| Shell state | `DesktopShell.tsx` / `MobileShell.tsx` | Layout-only state (`inspectorOpen`, `railExpanded` on desktop; `chatOpen`, `sheetOpen`, `history.state` on mobile) |

Rules:
- Components always read clients from `useHermes().rest` / `useHermes().gateway`, never a concrete live or demo implementation.
- Switching `activeBot` resets `selectedSessionId`, `draftNewSession`, and `groupId` inside `useWorkspace.ts`, and triggers `gateway.connect(activeBotName)` inside `HermesContext.tsx`.
- Bot roster sorting (`sortRoster`): default bot first, then most recently active session timestamp, then alphabetical `name`.

## Hook Inventory (`src/hooks/`)

Reuse an existing hook before writing new data fetching or state logic:

| Hook | Purpose |
| --- | --- |
| `useWorkspace` | Top-level workspace orchestrator; returns `Workspace` passed to shells as `ws` |
| `useBotChat` | 1-on-1 bot chat lifecycle, history load, send/steer/interrupt, session model (`docs/chat-and-groups.md`) |
| `useChatStream` | WS event subscription & offset dedup for `useBotChat` (`docs/chat-and-groups.md`) |
| `useComposer` | 1-on-1 composer input, `@` mentions, autosize, submit, `Ctrl/Cmd+Shift+K` start-fresh shortcut |
| `useGroups` | Checks `groups.capabilities`, loads active group rooms, debounces `groups.changed` reloads |
| `useGroupRoom` | Open group room snapshot, paginated `groups.log` cursor, polling backstop, send/stop/actions |
| `useGroupComposer` | Group composer input, `@everyone`/member mentions, file upload/attachments, thread reply state |
| `useBotSessions` | Fetches and sorts recent sessions (limit 25) for one bot |
| `useBotRoutines` | Per-bot cron jobs + delivery targets + CRUD mutations |
| `useAllRoutines` | Merges cron jobs across all bots (`BotRoutine`) for the Routines page |
| `useBotSkills` | Per-bot skills list, toggle/lock, Skills Hub featured/search/install/uninstall polling, `skills.changed` reload |
| `useBotSoul` | Lazy-loaded `SOUL.md` cached by `${botName}:${version}`; bump `ws.soulVersion` after edits |
| `useBotWorkspaces` | Collects distinct `terminal.cwd` paths across all bots for the Library page |
| `useModelOptions` | Loads selectable models + session vs bot-default scope (`ModelScope`) for `ModelPickerPanel` |
| `useReasoningEffort` | Reads/saves reasoning effort level for a profile/model |
| `useMentions` | Generic `@query` autocomplete state (`MENTION_QUERY_RE`) shared by bot & group composers |
| `usePinnedBots` | Persisted pinned bot names (max `MAX_PINNED_BOTS = 9`), cross-tab synced via `storage` event |
| `useSystemStats` | Polls `GET /api/system/stats` every `SYSTEM_POLL_MS` (3000 ms), keeps `SYSTEM_HISTORY` (40) points, supports pause |
| `useCanvasBoards` | Multi-board CRUD, active board persistence, and MCP bridge status for the Canvas workspace |
| `useCanvasBoard` | Active canvas board state, debounced save, SSE live updates, bot-change highlight pulse, layout, and JSON import |
| `useCanvasHistory` | Snapshot undo/redo stack (max 50) for canvas nodes, edges, and freehand strokes |
| `useIsMobile` | `useSyncExternalStore` on `(max-width: 1023.98px)` (matches Tailwind `lg` breakpoint) |
| `useAvatarTrick` | Picks random idle/hover avatar animation class based on `BotLiveState` |

## Utility Inventory (`src/lib/`)

| Module | Exports & Role |
| --- | --- |
| `views.ts` | `AppView` (`chats` \| `canvas` \| `library` \| `plugins` \| `routines` \| `system`), `VIEWS`, `loadView`, `saveView` |
| `canvasStyles.ts` | `CANVAS_PALETTE` semantic token classes, `strokeToSvgPath` (`perfect-freehand`), `pointNearStroke` |
| `canvasPrompt.ts` | `buildCanvasPrompt`: builds structured board/selection context for Canvas Ask Bot prompts |
| `format.ts` | `getLatestBotSession`, `formatBotName`, `formatRosterTime`, `formatRelativeTime`, `formatChatSeparator`, `formatDuration`, `formatBytes`, `formatUptime`, `extractMessageText`, `extractCronExpr`, `extractCronLabel`, `sanitizePreview` |
| `mapMessages.ts` | `mapSessionMessages`: converts REST `SessionMessage[]` history rows into `ChatMessage[]` |
| `chatPayloads.ts` | `readContextUsage`, `readSessionModel`, `ContextUsage`, `SessionModel` |
| `mentions.ts` | `MENTION_QUERY_RE`, `botHandle` (`default` -> `hermes`), `botMentionOptions`, `highlightMentions` |
| `groupThreads.ts` | `threadOf`, `threadTitleOf`, `buildThreads`, `sortAndFilterThreads`, `latestThreadId`, `loadThreadSort`, `saveThreadSort`: groups, sorts, and filters room `GroupEvent[]` by `payload.thread_id` |
| `groupMembers.ts` | `memberName`: resolves display name for a `GroupMember` against `BotProfile[]` |
| `reasoningEffort.ts` | `EFFORT_LEVELS`, `EffortValue`, `normalizeEffort`, `effortToIndex`, `effortMeta` |
| `avatarPresets.ts` | `AVATAR_SHAPES`, `AVATAR_COLORS`, `EYE_COLORS`, `getBotAvatarPref`, `saveBotAvatarPref`, `resolveAvatarDefinition` |

## Browser Storage Keys

Secrets go to `sessionStorage` only; UI preferences and non-secret connection config go to `localStorage`.

| Storage | Key | Owner | Data |
| --- | --- | --- | --- |
| `localStorage` | `hermaxx.connection.v1` | `src/hermes/storage.ts` | Non-secret `ConnectionConfig` (`mode`, `targetUrl`, `username`, `authMode`, `authProvider`, `useProxy`, `profile`) |
| `sessionStorage` | `hermaxx.secret.token.v1` | `src/hermes/storage.ts` | Static `HERMES_DASHBOARD_SESSION_TOKEN` |
| `sessionStorage` | `hermaxx.secret.basic.v1` | `src/hermes/storage.ts` | HTTP Basic password |
| `localStorage` | `hermaxx.view` | `src/lib/views.ts` | Active `AppView` |
| `localStorage` | `hermaxx.navRailExpanded` | `src/components/desktop/DesktopShell.tsx` | `"1"` / `"0"` desktop rail width toggle |
| `localStorage` | `hermaxx.groupThreadListWidth` | `src/components/desktop/DesktopGroupWorkspace.tsx` | Desktop group thread-list pane width in px (resizable split) |
| `localStorage` | `hermaxx.groupThreadSort` | `src/lib/groupThreads.ts` | Group thread list sort mode (`"latest"` \| `"newest"` \| `"name"`) |
| `localStorage` | `hermaxx.pinnedBots.v1` | `src/hooks/usePinnedBots.ts` | JSON array of pinned bot names (max 9) |
| `localStorage` | `hermaxx.botAvatars.v1` | `src/lib/avatarPresets.ts` | JSON map of bot name -> `BotAvatarPref` |
| `localStorage` | `hermaxx.inspector.personaOpen` | `src/components/inspector/PersonaSection.tsx` | `"1"` / `"0"` collapsible state |
| `localStorage` | `hermaxx.inspector.memoryOpen` | `src/components/inspector/MemorySection.tsx` | `"1"` / `"0"` collapsible state |
| `localStorage` | `hermaxx.inspector.skillsOpen` | `src/components/inspector/SkillsSection.tsx` | `"1"` / `"0"` collapsible state |
| `localStorage` | `hermaxx.canvas.boards.v1` | `src/hermes/canvasClient.ts` | Local Demo Sandbox fallback boards array |
| `localStorage` | `hermaxx.canvas.activeBoard` | `src/hermes/canvasClient.ts` | Active board ID in local fallback mode |
| `localStorage` | `hermaxx.canvas.lastBoard` | `src/hooks/useCanvasBoards.ts` | Last opened board ID in the Canvas view |
