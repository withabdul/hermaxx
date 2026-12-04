import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useHermes } from "@/context/HermesContext";
import { botMentionOptions } from "@/lib/mentions";
import { useMentions } from "./useMentions";

interface UseComposerArgs {
  profile?: string;
  disabled?: boolean;
  onSend: (text: string) => void;
  onStartFresh?: () => void;
}

export function useComposer({ profile, disabled, onSend, onStartFresh }: UseComposerArgs) {
  const { bots } = useHermes();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const candidates = useMemo(() => botMentionOptions(bots, profile), [bots, profile]);
  const mentions = useMentions({ candidates, inputRef, text, setText });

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
    mentions.close();
    onSend(trimmed);
  };

  const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

  const change = (value: string, caret: number | null) => {
    setText(value);
    mentions.sync(value, caret);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentions.onKeyDown(e)) return;
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) {
      e.preventDefault();
      submit();
    }
  };

  return { text, setText, change, mentions, inputRef, submit, onKeyDown, hasText: Boolean(text.trim()) };
}
