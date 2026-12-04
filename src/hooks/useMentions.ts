import { useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import { MENTION_QUERY_RE, type MentionOption } from "@/lib/mentions";

interface UseMentionsArgs {
  candidates: MentionOption[];
  inputRef: RefObject<HTMLTextAreaElement | null>;
  text: string;
  setText: (value: string) => void;
}

export function useMentions({ candidates, inputRef, text, setText }: UseMentionsArgs) {
  const [query, setQuery] = useState<string | null>(null);
  const [pick, setPick] = useState(0);

  const options = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return candidates.filter((o) => o.handle.toLowerCase().startsWith(q) || o.label.toLowerCase().includes(q));
  }, [query, candidates]);

  const sync = (value: string, caret: number | null) => {
    const m = value.slice(0, caret ?? value.length).match(MENTION_QUERY_RE);
    setQuery(m ? m[2] : null);
    setPick(0);
  };

  const insert = (handle: string) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(MENTION_QUERY_RE, (_all, pre: string) => `${pre}@${handle} `);
    setText(before + text.slice(caret));
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (options.length === 0) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setPick((p) => (p + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
      return true;
    }
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      insert(options[Math.min(pick, options.length - 1)].handle);
      return true;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setQuery(null);
      return true;
    }
    return false;
  };

  return { options, pick, sync, insert, close: () => setQuery(null), onKeyDown };
}

export type MentionState = ReturnType<typeof useMentions>;
