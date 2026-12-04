import type { GroupMember } from "@/hermes/groupTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";

export function memberName(member: GroupMember | undefined, bots: BotProfile[], fallback = "Bot"): string {
  if (!member) return fallback;
  const bot = bots.find((b) => b.name === member.profile);
  return member.display_name || (bot ? formatBotName(bot) : member.profile);
}

export function highlightMentions(text: string, members: GroupMember[]): string {
  const handles = new Set(members.map((m) => m.handle.toLowerCase()));
  return text.replace(/(^|[\s(])@([\w-]+)/g, (all, pre: string, handle: string) => {
    const key = handle.toLowerCase();
    return handles.has(key) || key === "all" || key === "everyone" ? `${pre}**@${handle}**` : all;
  });
}
