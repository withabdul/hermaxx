# UI Patterns, Primitives & Mobile Parity

## Desktop vs Mobile Shell Split

`src/App.tsx` calls `useWorkspace()` and renders either `DesktopShell` or `MobileShell` (both lazy-loaded) based on `useIsMobile()` (`(max-width: 1023.98px)`, matching Tailwind's `lg` breakpoint).

| Shell | Layout & Shell-Only State |
| --- | --- |
| `src/components/desktop/DesktopShell.tsx` | 4-column workspace (`NavRail` \| `DesktopSidebar` \| `WorkspaceChat` + `InspectorPanel` for bots, `DesktopGroupWorkspace` split for groups, or lazy `DesktopCanvasWorkspace` with board sidebar + stage + Ask Bot drawer). Owns `inspectorOpen` and persisted `railExpanded`. |
| `src/components/mobile/MobileShell.tsx` | Floating 6-tab `MobileTabBar` + master-detail `MobileChatList` <-> `WorkspaceChat` + `MobileThreadScreen` + `InspectorSheet` + lazy `MobileCanvasWorkspace` (board list <-> full-screen canvas + Ask Bot `BottomSheet`). Syncs `chatOpen`, `groupThreadId`, and `canvasOpen` with `history.pushState` / `popstate` (`hermaxxChat`, `hermaxxThread`, `hermaxxCanvas`). |

### Slot Injection Rule

Shared feature components (`chat/`, `groups/`, `inspector/`, `sidebar/`, `pages/`, `modals/`, `ui/`) **must not** import from `desktop/` or `mobile/` and must not branch layout on `isMobile`. Instead, shells inject platform-specific UI via props:
- `WorkspaceChat` receives `Composer` (`DesktopComposer` / `MobileComposer`) and `GroupComposer` (`DesktopGroupComposer` / `MobileGroupComposer`).
- Shared composer logic lives in `useComposer` + `chat/ComposerParts.tsx` and `useGroupComposer` + `groups/GroupComposerParts.tsx`.
- `ModelPickerPanel` (with `useModelOptions` + `useReasoningEffort`) is shared inside `ModelPickerPopover` (desktop) and `ModelPickerSheet` (mobile). `InspectorBody` -> `BotInfoCard` receives `ModelPicker` the same way.
- Small responsive CSS tweaks (`max-lg:` padding, safe-area insets) inside shared components are fine.

## Reusable UI Primitives (Check Before Building)

| Primitive | File | Usage |
| --- | --- | --- |
| `Button` | `src/components/ui/Ui.tsx` | Variants: `primary`, `dark`, `secondary`, `ghost`, `danger`; sizes: `xs`, `sm`, `md` |
| `Switch` | `src/components/ui/Ui.tsx` | Accessible toggle switch (`role="switch"`, stops click propagation) |
| `ModalFrame` | `src/components/ui/Ui.tsx` | Centered dialog with backdrop close, `Escape` close, safe-area padding, `widthClass` |
| `Dropdown` | `src/components/ui/Dropdown.tsx` | Select menu taking `DropdownOption[]` (`value`, `label`, `hint`, `leading`) |
| `Collapse` | `src/components/ui/Collapse.tsx` | Animated expand/collapse wrapper |
| `ContextMenu` | `src/components/ui/ContextMenu.tsx` | Positioned popup menu (`ContextMenuItem[]`, `.ctx-in` / `.ctx-out`) |
| `Markdown` / `CodeBlock` | `src/components/ui/Markdown.tsx`, `CodeBlock.tsx` | `react-markdown` + `remark-gfm` + `rehype-highlight` prose & syntax blocks |
| `PageShell`, `BotFilter`, `ALL_BOTS` | `src/components/pages/PageShell.tsx` | Standard header + scrollable body with mobile safe-area & tab-bar clearance |
| `BottomSheet` | `src/components/mobile/BottomSheet.tsx` | Portal-rendered (`document.body`) mobile sheet—supports opening a sheet from inside another sheet |
| `TAB_BAR_SPACE` | `src/components/mobile/MobileTabBar.tsx` | Bottom padding class `pb-[calc(env(safe-area-inset-bottom)+5.5rem)]` clearing the floating tab bar |
| `useLongPress` | `src/gestures/useLongPress.ts` | Unifies touch long-press (450 ms, 10 px move tolerance, haptic tick) and desktop right-click `onContextMenu` |
| `BotAvatar`, `AccountAvatar`, `AvatarPicker` | `src/components/avatar/` | `open-bot-avatar` presets + persisted per-bot avatar styles |

## Visual System & Design Tokens (`src/index.css`)

Light, iMessage-inspired UI using `Geist` (`--font-sans`) and `Geist Mono` (`--font-mono`). Always use `@theme` tokens instead of raw hex colors; add a new token to `src/index.css` if none fits.

| Group | `@theme` Tokens (Tailwind color names) |
| --- | --- |
| Brand / Chat | `imsg-blue`, `imsg-blue-dark`, `imsg-gray`, `ok`, `folder` |
| Surfaces | `rail`, `inspector`, `surface-card`, `surface-muted`, `surface-subtle`, `surface-soft`, `info-bg`, `warn-bg`, `canvas-bg`, `canvas-dot`, `frame-bg` |
| Canvas stickies | `sticky-{yellow,blue,green,pink,purple}` plus `-line` and `-ink` variants |
| Borders | `line`, `line-soft`, `line-mid`, `line-strong`, `line-heavy`, `warn-line` |
| Ink hierarchy | `ink` (primary) -> `ink-soft` -> `ink-body` -> `ink-dim` -> `ink-mid` -> `ink-muted` -> `ink-faint` -> `ink-subtle` -> `ink-ghost`; plus `warn-ink` |

Built-in CSS classes & utilities in `src/index.css`:
- `@utility tactile` — subtle spring active press (`scale: 0.94`).
- `.tabular` — `font-variant-numeric: tabular-nums` for counters, timers, metrics.
- `.imsg-bubble-me`, `.imsg-bubble-bot`, `.imsg-tail-me`, `.imsg-tail-bot` — chat bubble wrapping (`overflow-wrap: anywhere`) and cluster tails.
- `.bubble-md`, `.bubble-md-me`, `.persona-md` — markdown prose styling (tables auto-scroll horizontally inside bubbles).
- Motion classes: `.animate-modal`, `.animate-msg`, `.typing-dot`, `.row-in`, `.ctx-in`, `.ctx-out`, `.ctx-item`, `.avatar-hop`, `.avatar-wiggle`, `.avatar-tilt` (reduced-motion safe).

### Canonical Tailwind Classes

Use canonical Tailwind v4 syntax: `size-7` (not `h-7 w-7`), `p-2` (not `px-2 py-2`), `wrap-anywhere` (not `[overflow-wrap:anywhere]`), and theme scale values over matching arbitrary values. Verify uncertain class strings with:

```bash
echo "<classes>" | npx -y @tailwindcss/cli@latest canonicalize --css src/index.css --stream --format jsonl
```

Ignore class-order-only diffs from the tool.

## Mobile Parity Checklist (`<1024px`)

Verify all 6 items on every UI change:
1. **Layout:** no fixed-width side-by-side panes; collapse to master-detail or stacked views below `lg`.
2. **Context menus:** attach `useLongPress` from `src/gestures/useLongPress.ts` (touch has no right-click).
3. **Hover-only actions:** reveal controls on touch via `pointer-coarse:` (touch has no hover).
4. **Safe areas:** respect `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` in fixed headers, sheets, and modals.
5. **Floating tab bar clearance:** apply `TAB_BAR_SPACE` (or wrap in `PageShell`) on scrollable views visible with `MobileTabBar`.
6. **Input zoom:** `src/index.css` sets `font-size: 16px` on inputs/textareas/selects below `1024px` to prevent iOS Safari zoom—do not override with smaller mobile font sizes.
