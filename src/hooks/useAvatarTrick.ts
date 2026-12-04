import { useState } from "react";
import type { BotLiveState } from "@/hermes/rpcTypes";

type Trick = "look" | "smile" | "hop" | "wiggle" | "tilt";

const TRICKS: Trick[] = ["look", "smile", "hop", "wiggle", "tilt"];

/** CSS tricks (index.css); "look" and "smile" are driven through the avatar's own props instead. */
const CSS_TRICKS: Partial<Record<Trick, string>> = {
  hop: "avatar-hop",
  wiggle: "avatar-wiggle",
  tilt: "avatar-tilt",
};

/** A random trick, never the same one twice in a row. */
function pickTrick(last: Trick | null): Trick {
  const pool = TRICKS.filter((t) => t !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Hover play for a bot avatar (BotRow, PinnedBots): one random trick per hover.
 * Only while idle, so real status (thinking, waiting, …) is never masked.
 *
 * Put `handlers` on the hover target, `wrapperKey` + `wrapperClass` on a span
 * around the avatar (the key restarts the CSS trick on every hover), and
 * spread `avatarProps` on BotAvatar.
 */
export function useAvatarTrick(liveState: BotLiveState) {
  const [hovered, setHovered] = useState(false);
  const [trick, setTrick] = useState<{ kind: Trick | null; n: number }>({ kind: null, n: 0 });
  const playful = hovered && liveState === "idle";

  const onEnter = () => {
    setHovered(true);
    setTrick((t) => ({ kind: pickTrick(t.kind), n: t.n + 1 }));
  };
  const onLeave = () => setHovered(false);

  return {
    handlers: { onMouseEnter: onEnter, onMouseLeave: onLeave, onFocus: onEnter, onBlur: onLeave },
    wrapperKey: trick.n,
    wrapperClass: trick.kind ? CSS_TRICKS[trick.kind] : undefined,
    avatarProps: {
      // Live renderer on hover: the library's own blink, sway and glance run.
      still: liveState === "idle" && !playful,
      followPointer: playful && trick.kind === "look",
      mood: playful && trick.kind === "smile" ? ("happy" as const) : ("neutral" as const),
    },
  };
}
