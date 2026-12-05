# Extension Recipes

Checklists for the recurring tasks in `hermaxx`. Each recipe ends on a checkable completion bar.

## 1. Add a REST Endpoint

1. Verify the exact route path and payload in upstream Hermes: `npx ctx7@latest code /nousresearch/hermes-agent '<route>'` (check `hermes_cli/web_routers/`).
2. Add request/response types to `src/hermes/types.ts` (keep `src/hermes/` React-free).
3. Add the method signature to `HermesRestApi` in `src/hermes/rest.ts`.
4. Implement the live call in `createLiveRestClient` (`src/hermes/rest.ts`); use `appendProfile(url, profile)` for profile-scoped routes.
5. Implement the in-memory mock in `createDemoRest` (`src/hermes/demoRest.ts`) and seed data in `src/hermes/demoData.ts` if needed.
6. Consume via `useHermes().rest` in a hook or component.

**Done when:** all 3 places (`HermesRestApi`, `createLiveRestClient`, `createDemoRest`) implement the method, Demo Sandbox exercises it without errors, and typecheck + build pass.

## 2. Add a Gateway RPC Method or Event

1. Check upstream wire shape in `tui_gateway/` via `ctx7`.
2. Add event name/payload types in `src/hermes/rpcTypes.ts` (or `src/hermes/groupTypes.ts` for `groups.*`).
3. Add the live caller (`gateway.request(...)` or a wrapper method in `src/hermes/groups.ts`).
4. Add the matching handler/emitter in `src/hermes/demoGateway.ts` (or `src/hermes/demoGroups.ts`).
5. If adding a new **server->client request**, add its method name to `SUPPORTED_SERVER_REQUESTS` in `src/hermes/rpcTypes.ts` and render it in `src/components/chat/ApprovalCard.tsx`.

**Done when:** live and demo clients agree on payload shape, unsupported server requests still reject with `-32601`, and typecheck + build pass.

## 3. Add a Top-Level View / Page

1. Add the view ID to `AppView` and `VIEWS` in `src/lib/views.ts`.
2. Build the page component in `src/components/pages/` wrapped in `PageShell` (`src/components/pages/PageShell.tsx`) so mobile safe-area and `TAB_BAR_SPACE` are automatic.
3. Wire the `case` branch in `src/components/pages/WorkspacePages.tsx`.
4. Add navigation entries to **both** `src/components/desktop/NavRail.tsx` and `src/components/mobile/MobileTabBar.tsx`.
5. Add the user-facing feature to `docs/guide.md` Features and update `docs/architecture.md` if `AppView` list changes.

**Done when:** view persists across reload via `hermaxx.view`, renders cleanly on desktop and `<1024px` mobile, and typecheck + build pass.

## 4. Add a Modal or Mobile Sheet

- **Shared modal (desktop + mobile):**
  1. Create `<Name>Modal.tsx` in `src/components/modals/` using `ModalFrame` from `src/components/ui/Ui.tsx`.
  2. Add open/close state to `src/hooks/useWorkspace.ts` and render the modal inside `BotWorkspace` in `src/App.tsx`.
- **Mobile-only sheet (when desktop uses a popover or side panel):**
  1. Keep shared body content in a shell-agnostic component (e.g. `ModelPickerPanel`, `InspectorBody`).
  2. Wrap it in `BottomSheet` (`src/components/mobile/BottomSheet.tsx`) inside `src/components/mobile/`.
  3. Inject the platform-specific wrapper from `DesktopShell` / `MobileShell` via props—never import `mobile/` into shared components.

**Done when:** `Escape` and backdrop tap close the dialog, safe-area padding is intact, and shared components have zero imports from `desktop/` or `mobile/`.

## 5. Add a Per-Bot Data Hook

Follow `src/hooks/useBotSessions.ts` / `useBotSoul.ts` / `useBotSkills.ts`:
1. Read `{ rest, authNeeded, proxyReady }` (and `config.mode` if mode switches should refetch) from `useHermes()`.
2. Guard fetches with `if (!proxyReady || !botName || authNeeded)` and reset/clear stale state when switching `botName`.
3. Guard async completions with a `let alive = true` cleanup flag so slow responses from a previous bot cannot overwrite the current bot.
4. Return `{ data, loading, reload }` (or cache by `${botName}:${version}` like `useBotSoul` if lazy-loaded).
5. Add the new hook to the inventory table in `docs/architecture.md`.

**Done when:** rapid bot switching produces zero stale-state flashes, Demo Sandbox works identically, and `docs/architecture.md` lists the hook.

## 6. Add a Design Token or Custom Style

1. Add the semantic color token under `@theme` in `src/index.css` (zero raw hex values in TSX).
2. Canonicalize new Tailwind class strings using the CLI command in `AGENTS.md`.
3. Verify the mobile parity checklist in `docs/ui-patterns.md` (safe areas, `pointer-coarse:`, `useLongPress`, `TAB_BAR_SPACE`, no fixed side-by-side panes).
4. Add the new token or utility class to `docs/ui-patterns.md`.

**Done when:** zero raw hex colors exist in modified TSX, canonicalize reports no non-order diffs, and `docs/ui-patterns.md` reflects the token.
