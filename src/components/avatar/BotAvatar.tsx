import { useEffect, useRef, useState } from "react";
import type { AvatarMood, AvatarState } from "open-bot-avatar";
import { mountAvatar, type MountedAvatar } from "open-bot-avatar/dom";
import type { BotLiveState } from "@/hermes/rpcTypes";
import {
  getBotAvatarPref,
  resolveAvatarDefinition,
  type BotAvatarPref,
} from "@/lib/avatarPresets";

interface BotAvatarProps {
  botName: string;
  size?: number;
  state?: BotLiveState;
  mood?: AvatarMood;
  followPointer?: boolean;
  still?: boolean;
  depth?: number;
  override?: BotAvatarPref;
  className?: string;
}

export function BotAvatar({
  botName,
  size = 38,
  state = "idle",
  mood = "neutral",
  followPointer = false,
  still = true,
  depth = 5,
  override,
  className,
}: BotAvatarProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<MountedAvatar | null>(null);
  const [storedPref, setStoredPref] = useState<BotAvatarPref>(() =>
    getBotAvatarPref(botName),
  );

  useEffect(() => {
    setStoredPref(getBotAvatarPref(botName));
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (!detail || detail === botName) {
        setStoredPref(getBotAvatarPref(botName));
      }
    };
    window.addEventListener("hermaxx:avatar-change", onUpdate);
    return () => window.removeEventListener("hermaxx:avatar-change", onUpdate);
  }, [botName]);

  const pref = override ?? storedPref;
  const effectiveStill = still && state === "idle" && !followPointer;
  const effectiveMood: AvatarMood = state === "done" ? "happy" : mood;

  // Mount once per structural change (still vs live renderer)
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const mounted = mountAvatar(el, {
      definition: resolveAvatarDefinition(pref.shapeId),
      color: pref.color,
      eyeColor: pref.eyeColor,
      state: state as AvatarState,
      mood: effectiveMood,
      followPointer,
      still: effectiveStill,
      depth,
      material: "flat",
      label: "",
    });
    instanceRef.current = mounted;
    return () => {
      mounted.destroy();
      instanceRef.current = null;
      el.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveStill]);

  // Fast incremental updates without re-creating canvas/SVG
  useEffect(() => {
    instanceRef.current?.update({
      definition: resolveAvatarDefinition(pref.shapeId),
      color: pref.color,
      eyeColor: pref.eyeColor,
      state: state as AvatarState,
      mood: effectiveMood,
      followPointer,
      depth,
      material: "flat",
    });
  }, [pref.shapeId, pref.color, pref.eyeColor, state, effectiveMood, followPointer, depth]);

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className={`relative shrink-0 select-none ${className ?? ""}`}
      aria-hidden="true"
    />
  );
}
