import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useHermes } from "@/context/HermesContext";
import type { GroupAttachment, GroupMember } from "@/hermes/groupTypes";
import { memberName } from "@/lib/groupMembers";
import type { GroupReply } from "./useGroupRoom";

export interface MentionOption {
  handle: string;
  label: string;
  profile?: string;
}

interface UseGroupComposerArgs {
  members: GroupMember[];
  disabled?: boolean;
  sending: boolean;
  reply: GroupReply | null;
  onClearReply: () => void;
  onSend: (text: string, attachments: GroupAttachment[]) => Promise<boolean>;
  onUpload: (file: File) => Promise<GroupAttachment | null>;
}

const MENTION_RE = /(^|\s)@([\w-]*)$/;

export function useGroupComposer({
  members,
  disabled,
  sending,
  reply,
  onClearReply,
  onSend,
  onUpload,
}: UseGroupComposerArgs) {
  const { bots } = useHermes();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(0);
  const [query, setQuery] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  useEffect(() => {
    if (reply) inputRef.current?.focus();
  }, [reply]);

  const options = useMemo<MentionOption[]>(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    const all: MentionOption[] = [
      ...members.map((m) => ({ handle: m.handle, label: memberName(m, bots), profile: m.profile })),
      { handle: "everyone", label: "Everyone" },
    ];
    return all.filter((o) => o.handle.toLowerCase().startsWith(q) || o.label.toLowerCase().includes(q));
  }, [query, members, bots]);

  const syncQuery = (value: string, caret: number | null) => {
    const m = value.slice(0, caret ?? value.length).match(MENTION_RE);
    setQuery(m ? m[2] : null);
    setPick(0);
  };

  const change = (value: string, caret: number | null) => {
    setText(value);
    syncQuery(value, caret);
  };

  const insertMention = (handle: string) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(MENTION_RE, (_all, pre: string) => `${pre}@${handle} `);
    setText(before + text.slice(caret));
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const hasText = Boolean(text.trim()) || files.length > 0;
  const blocked = Boolean(disabled) || sending || uploading > 0;

  const submit = async () => {
    if (!hasText || blocked) return;
    let body = text.trim();
    if (reply?.handle && !new RegExp(`@${reply.handle}\\b`, "i").test(body)) body = `@${reply.handle} ${body}`;
    const ok = await onSend(body, files);
    if (ok) {
      setText("");
      setFiles([]);
      setQuery(null);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (options.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setPick((p) => (p + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(options[Math.min(pick, options.length - 1)].handle);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setQuery(null);
        return;
      }
    }
    if (e.key === "Escape" && reply) {
      onClearReply();
      return;
    }
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !touch) {
      e.preventDefault();
      void submit();
    }
  };

  const addFiles = async (list: FileList | File[]) => {
    const picked = [...list];
    if (!picked.length) return;
    setUploading((n) => n + picked.length);
    for (const file of picked) {
      const att = await onUpload(file);
      if (att) setFiles((cur) => [...cur, att]);
      setUploading((n) => n - 1);
    }
  };

  const removeFile = (index: number) => setFiles((cur) => cur.filter((_, i) => i !== index));

  return {
    text,
    change,
    syncQuery,
    closeMentions: () => setQuery(null),
    options,
    pick,
    insertMention,
    files,
    uploading,
    addFiles,
    removeFile,
    inputRef,
    fileRef,
    hasText,
    blocked,
    submit,
    onKeyDown,
  };
}

export type GroupComposerState = ReturnType<typeof useGroupComposer>;
