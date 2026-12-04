import {
  ArrowBendUpLeftIcon,
  ArrowUpIcon,
  PaperclipIcon,
  SpinnerGapIcon,
  StopIcon,
  XIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { GroupAttachment, GroupMember } from "@/hermes/groupTypes";
import type { GroupComposerState } from "@/hooks/useGroupComposer";
import type { GroupReply } from "@/hooks/useGroupRoom";

export interface GroupComposerProps {
  members: GroupMember[];
  disabled?: boolean;
  working: boolean;
  sending: boolean;
  canAttach: boolean;
  reply: GroupReply | null;
  onClearReply: () => void;
  onSend: (text: string, attachments: GroupAttachment[]) => Promise<boolean>;
  onUpload: (file: File) => Promise<GroupAttachment | null>;
  onStop: () => void;
  placeholder: string;
}

export function ReplyChip({ reply, onClear }: { reply: GroupReply | null; onClear: () => void }) {
  if (!reply) return null;
  return (
    <div className="mx-1 mb-1 flex items-start gap-2 rounded-2xl bg-surface-soft px-3 py-1.5 text-[11.5px]">
      <ArrowBendUpLeftIcon size={13} className="mt-0.5 shrink-0 text-ink-faint" />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink-soft">Reply to {reply.name}</p>
        {reply.quote && <p className="truncate text-ink-muted">{reply.quote}</p>}
      </div>
      <button
        type="button"
        onClick={onClear}
        aria-label="Cancel reply"
        className="-m-1 rounded-full p-1 text-ink-muted hover:bg-line hover:text-ink pointer-coarse:p-2 cursor-pointer"
      >
        <XIcon size={12} />
      </button>
    </div>
  );
}

export function AttachmentTray({ composer }: { composer: GroupComposerState }) {
  if (composer.files.length === 0 && composer.uploading === 0) return null;
  return (
    <div className="mx-1 mb-1 flex flex-wrap gap-1.5">
      {composer.files.map((f, i) => (
        <span
          key={f.attachment_id ?? i}
          className="inline-flex max-w-full items-center gap-1 rounded-xl bg-surface-soft py-1 pl-2.5 pr-1 text-[11.5px] text-ink-soft"
        >
          <span className="truncate">{f.name}</span>
          <button
            type="button"
            onClick={() => composer.removeFile(i)}
            aria-label={`Remove ${f.name}`}
            className="rounded-full p-0.5 text-ink-muted hover:bg-line hover:text-ink pointer-coarse:p-1.5 cursor-pointer"
          >
            <XIcon size={11} />
          </button>
        </span>
      ))}
      {composer.uploading > 0 && (
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface-soft px-2.5 py-1 text-[11.5px] text-ink-muted">
          <SpinnerGapIcon size={12} className="animate-spin text-imsg-blue" />
          Uploading…
        </span>
      )}
    </div>
  );
}

export function AttachButton({ composer, disabled }: { composer: GroupComposerState; disabled?: boolean }) {
  return (
    <>
      <input
        ref={composer.fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void composer.addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => composer.fileRef.current?.click()}
        aria-label="Attach files"
        title="Attach files"
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-mid transition-colors hover:bg-surface-soft hover:text-ink disabled:opacity-40 cursor-pointer"
      >
        <PaperclipIcon size={17} />
      </button>
    </>
  );
}

export function GroupInput({
  composer,
  disabled,
  canAttach,
  placeholder,
  className,
}: {
  composer: GroupComposerState;
  disabled?: boolean;
  canAttach: boolean;
  placeholder: string;
  className?: string;
}) {
  return (
    <textarea
      ref={composer.inputRef}
      rows={1}
      disabled={disabled}
      value={composer.text}
      onChange={(e) => composer.change(e.target.value, e.target.selectionStart)}
      onSelect={(e) => composer.mentions.sync(e.currentTarget.value, e.currentTarget.selectionStart)}
      onBlur={composer.mentions.close}
      onKeyDown={composer.onKeyDown}
      onPaste={(e) => {
        if (canAttach && e.clipboardData.files.length) {
          e.preventDefault();
          void composer.addFiles(e.clipboardData.files);
        }
      }}
      placeholder={placeholder}
      className={clsx(
        "max-h-35 min-h-8 resize-none bg-transparent py-1.5 leading-[1.4] text-ink placeholder:text-ink-subtle focus:outline-none",
        className,
      )}
    />
  );
}

export function GroupSendButton({
  composer,
  working,
  sending,
  onStop,
}: {
  composer: GroupComposerState;
  working: boolean;
  sending: boolean;
  onStop: () => void;
}) {
  if (working && !composer.hasText) {
    return (
      <button
        type="button"
        onClick={onStop}
        title="Stop the bots"
        aria-label="Stop"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform hover:bg-ink-soft active:scale-95 cursor-pointer"
      >
        <StopIcon size={13} weight="fill" />
      </button>
    );
  }
  const ready = composer.hasText && !composer.blocked;
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={() => void composer.submit()}
      aria-label="Send"
      title="Send message"
      className={clsx(
        "flex size-8 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer",
        ready ? "bg-imsg-blue text-white hover:bg-imsg-blue-dark" : "cursor-default bg-ink text-white/90 opacity-30",
      )}
    >
      {sending ? <SpinnerGapIcon size={15} className="animate-spin" /> : <ArrowUpIcon size={16} weight="bold" />}
    </button>
  );
}
