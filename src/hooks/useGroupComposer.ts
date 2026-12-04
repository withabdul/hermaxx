import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useHermes } from "@/context/HermesContext";
import type { GroupAttachment, GroupMember } from "@/hermes/groupTypes";
import { memberName } from "@/lib/groupMembers";
import type { MentionOption } from "@/lib/mentions";
import type { GroupReply } from "./useGroupRoom";
import { useMentions } from "./useMentions";

interface UseGroupComposerArgs {
  members: GroupMember[];
  disabled?: boolean;
  sending: boolean;
  reply: GroupReply | null;
  onClearReply: () => void;
  onSend: (text: string, attachments: GroupAttachment[]) => Promise<boolean>;
  onUpload: (file: File) => Promise<GroupAttachment | null>;
}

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
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const candidates = useMemo<MentionOption[]>(
    () => [
      ...members.map((m) => ({ handle: m.handle, label: memberName(m, bots), profile: m.profile })),
      { handle: "everyone", label: "Everyone" },
    ],
    [members, bots],
  );
  const mentions = useMentions({ candidates, inputRef, text, setText });

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  useEffect(() => {
    if (reply) inputRef.current?.focus();
  }, [reply]);

  const change = (value: string, caret: number | null) => {
    setText(value);
    mentions.sync(value, caret);
  };

  const hasText = Boolean(text.trim()) || files.length > 0;
  const blocked = Boolean(disabled) || sending || uploading > 0;

  const submit = async () => {
    if (!hasText || blocked) return;
    let body = text.trim();
    if (reply?.handle) {
      const escaped = reply.handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!new RegExp(`(^|[\\s(])@${escaped}(?![\\w-])`, "i").test(body)) {
        body = body ? `@${reply.handle} ${body}` : `@${reply.handle}`;
      }
    }
    const ok = await onSend(body, files);
    if (ok) {
      setText("");
      setFiles([]);
      mentions.close();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentions.onKeyDown(e)) return;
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
      try {
        const att = await onUpload(file);
        if (att) setFiles((cur) => [...cur, att]);
      } finally {
        setUploading((n) => Math.max(0, n - 1));
      }
    }
  };

  const removeFile = (index: number) => setFiles((cur) => cur.filter((_, i) => i !== index));

  return {
    text,
    change,
    mentions,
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
