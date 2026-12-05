# AGENTS.md

Web client for the [Hermes Agent](https://github.com/NousResearch/hermes-agent) headless backend (`hermes serve`). Each Hermes **profile** renders as a **bot** with its own chats, persona (`SOUL.md`), skills, MCP servers, config, and routines.

Stack: React 19, Vite 8, Tailwind v4 (`@theme` tokens in `src/index.css`), Bun. Import alias `@/` maps to `src/`. Keep `src/hermes/` React-free so a future GPUI (Rust) client can mirror the same contract.

## Commands & Verification

- **Typecheck:** `bun x tsc --noEmit -p tsconfig.app.json` (run this, not `bun run typecheck` — root `tsconfig.json` has `files: []`).
- **Build:** `bun run build` (`tsc -b && vite build`). The `>500 kB chunk` warning is expected.
- **After every code change:** run typecheck and build.
- **Servers & tests:** never start `bun run dev` / `bun run serve` or run browser tests unless the user asks. The user runs `bun run serve` in their own terminal. There is no test suite or linter.

## Hard Rules

- **Comment-free first pass:** express intent through clear names and small helpers instead of comments. Emit code without `//`, `/* */`, JSDoc, or `{/* */}` on the first write—do not draft comments to strip later. Keep existing comments intact unless the code they describe changes.
- **Mobile parity (`<1024px` / `lg`):** every UI change must work on mobile and desktop without user QA (master-detail layout, `useLongPress`, `pointer-coarse:`, safe-area insets, `TAB_BAR_SPACE`).
- **Canonical Tailwind & tokens:** use canonical utility classes (`size-7`, `p-2`, `wrap-anywhere`) and `@theme` tokens from `src/index.css`—zero raw hex colors. Verify class strings with:
  `echo "<classes>" | npx -y @tailwindcss/cli@latest canonicalize --css src/index.css --stream --format jsonl` (ignore order-only diffs).
- **Shell isolation:** put structural/navigation/gesture splits in `components/desktop/` or `components/mobile/`. Shared components must not import from `desktop/` or `mobile/` and must avoid `isMobile` layout branches.
- **Demo Sandbox parity:** add every new REST method in three places (`HermesRestApi`, `createLiveRestClient`, `createDemoRest`) and answer new gateway RPCs in `demoGateway.ts` / `demoGroups.ts`.
- **Upstream API lookup:** before assuming Hermes lacks an endpoint or field, search upstream source: `npx ctx7@latest code /nousresearch/hermes-agent '<regex>'`.
- **Keep docs current:** update `docs/guide.md` Features on user-facing feature additions/removals; update the matching `docs/*.md` file whenever you change a contract, hook, UI primitive, storage key, proxy rule, or design token.

## Directory Map

| Path | Ownership |
| --- | --- |
| `server/proxy.ts` | Production Bun static server (`dist/`) + HTTP/WS proxy |
| `vite.config.ts` | Dev HTTP/WS proxy + `/__hermaxx/proxy-status` middleware |
| `src/hermes/` | Framework-free protocol layer (REST, WS JSON-RPC, groups, storage, Demo Sandbox) |
| `src/context/HermesContext.tsx` | Single provider: live/demo client bundles, auth, WS state, roster, server requests, toasts |
| `src/hooks/` | Workspace orchestrator (`useWorkspace`), chat/stream, groups, and per-bot data hooks |
| `src/lib/` | Pure helpers: formatting, message/payload mapping, threads, mentions, effort, avatars, views |
| `src/gestures/` | Touch + mouse gesture adapters (`useLongPress`) |
| `src/components/desktop/` | Desktop shell, nav rail, sidebar, composers, inspector & thread side panels |
| `src/components/mobile/` | Mobile shell, floating tab bar, master-detail screens, `BottomSheet` wrappers |
| `src/components/ui/` | Shared low-level primitives (`Ui.tsx`, `Dropdown`, `Collapse`, `ContextMenu`, `Markdown`, `CodeBlock`) |
| `src/components/{chat,groups,inspector,sidebar,modals,pages,avatar,system}/` | Shell-agnostic feature UI (receives shell composers/pickers via props) |

## Context Pointers (`docs/`)

Read the matching doc **before** editing that area—each file is the single source of truth for its domain:

| When your task touches... | Read |
| --- | --- |
| Boot flow, `HermesContext`, `useWorkspace`, `src/hooks/`, `src/lib/`, or `localStorage`/`sessionStorage` keys | `docs/architecture.md` |
| `src/hermes/`, REST endpoints, WebSocket JSON-RPC wire rules, Demo Sandbox mocks, or upstream Hermes APIs | `docs/protocol.md` |
| 1-on-1 bot chat (`useBotChat`, `useChatStream`), streaming/dedup, server requests, or Group Chats & threads | `docs/chat-and-groups.md` |
| Desktop/mobile shells, reusable UI primitives, `@theme` tokens, CSS classes, gestures, or mobile parity | `docs/ui-patterns.md` |
| `vite.config.ts`, `server/proxy.ts`, cookie rewriting, auth modes, dynamic targets, or `.env` variables | `docs/proxy-and-auth.md` |
| Private deployment (`deploy/hermaxx.service`, `systemd`, Tailscale Serve) | `docs/deployment.md` |
| Adding a REST method, RPC/event, top-level view, modal/sheet, per-bot hook, or design token | `docs/recipes.md` |
