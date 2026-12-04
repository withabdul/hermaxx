import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";

export interface MentionOption {
  handle: string;
  label: string;
  profile?: string;
}

export const MENTION_QUERY_RE = /(^|\s)@([\w-]*)$/;

export function botHandle(name: string, bots: Pick<BotProfile, "name">[]): string {
  return name === "default" && !bots.some((b) => b.name === "hermes") ? "hermes" : name;
}

export function botMentionOptions(bots: BotProfile[], exclude?: string): MentionOption[] {
  return bots
    .filter((b) => b.name !== exclude)
    .map((b) => ({ handle: botHandle(b.name, bots), label: formatBotName(b), profile: b.name }));
}

const CODE_SEGMENT_RE = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g;

export function highlightMentions(text: string, handles: string[]): string {
  const known = new Set(handles.map((h) => h.toLowerCase()));
  return text
    .split(CODE_SEGMENT_RE)
    .map((part, idx) =>
      idx % 2 === 1
        ? part
        : part.replace(/(^|[\s(])@([\w-]+)(?![\w:-])/g, (all, pre: string, handle: string) => {
            const key = handle.toLowerCase();
            return known.has(key) || key === "all" || key === "everyone" ? `${pre}**@${handle}**` : all;
          }),
    )
    .join("");
}
