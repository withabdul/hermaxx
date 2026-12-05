export type AppView = "chats" | "canvas" | "library" | "plugins" | "routines" | "system";

export const VIEWS: readonly AppView[] = ["chats", "canvas", "library", "plugins", "routines", "system"];

const VIEW_KEY = "hermaxx.view";

export function loadView(): AppView {
  const saved = localStorage.getItem(VIEW_KEY);
  return VIEWS.includes(saved as AppView) ? (saved as AppView) : "chats";
}

export function saveView(view: AppView) {
  localStorage.setItem(VIEW_KEY, view);
}
