import { useEffect, useRef, useState, type KeyboardEvent } from "react";

interface UseComposerArgs {
  disabled?: boolean;
  onSend: (text: string) => void;
  onStartFresh?: () => void;
}

export function useComposer({ disabled, onSend, onStartFresh }: UseComposerArgs) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Ctrl/⌘+Shift+K: start a fresh chat (shown in the context meter menu).
  useEffect(() => {
    if (!onStartFresh || disabled) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onStartFresh();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, onStartFresh]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    onSend(trimmed);
  };

  const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) {
      e.preventDefault();
      submit();
    }
  };

  return { text, setText, inputRef, submit, onKeyDown, hasText: Boolean(text.trim()) };
}
