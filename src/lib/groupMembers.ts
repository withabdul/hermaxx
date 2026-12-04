import type { GroupMember } from "@/hermes/groupTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";

export function memberName(member: GroupMember | undefined, bots: BotProfile[], fallback = "Bot"): string {
  if (!member) return fallback;
  const bot = bots.find((b) => b.name === member.profile);
  return member.display_name || (bot ? formatBotName(bot) : member.profile);
}
