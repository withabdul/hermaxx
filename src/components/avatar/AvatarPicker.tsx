import clsx from "clsx";
import {
  AVATAR_COLORS,
  AVATAR_SHAPES,
  EYE_COLORS,
  type BotAvatarPref,
} from "@/lib/avatarPresets";
import { BotAvatar } from "./BotAvatar";

interface AvatarPickerProps {
  botName: string;
  value: BotAvatarPref;
  onChange: (next: BotAvatarPref) => void;
}

export function AvatarPicker({ botName, value, onChange }: AvatarPickerProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface-card p-3.5">
        <BotAvatar
          botName={botName}
          size={64}
          override={value}
          still={false}
          followPointer
        />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink">
            {AVATAR_SHAPES.find((s) => s.id === value.shapeId)?.name ?? "Avatar"}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ink-muted">
            open-bot-avatar · flat · follows cursor &amp; turn state
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11px] text-ink-muted">Eyes:</span>
            {EYE_COLORS.map((eye) => (
              <button
                key={eye}
                type="button"
                onClick={() => onChange({ ...value, eyeColor: eye })}
                className={clsx(
                  "h-5 w-5 rounded-full border transition-transform cursor-pointer",
                  value.eyeColor === eye
                    ? "scale-110 ring-2 ring-imsg-blue ring-offset-1"
                    : "border-zinc-300",
                )}
                style={{ backgroundColor: eye }}
                aria-label={`Eye color ${eye}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-1.5">
        <span className="text-[11.5px] font-medium text-[#64646f]">Color</span>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => onChange({ ...value, color })}
              className={clsx(
                "h-7 w-7 rounded-full transition-transform cursor-pointer",
                value.color === color
                  ? "scale-110 ring-2 ring-imsg-blue ring-offset-2"
                  : "hover:scale-105",
              )}
              style={{ backgroundColor: color }}
              aria-label={`Color ${color}`}
            />
          ))}
        </div>
      </div>

      {/* Shapes */}
      <div className="space-y-1.5">
        <span className="text-[11.5px] font-medium text-[#64646f]">Shape</span>
        <div className="grid grid-cols-7 gap-1.5">
          {AVATAR_SHAPES.map((shape) => {
            const active = value.shapeId === shape.id;
            return (
              <button
                key={shape.id}
                type="button"
                title={shape.name}
                onClick={() => onChange({ ...value, shapeId: shape.id })}
                className={clsx(
                  "flex flex-col items-center justify-center rounded-xl border p-1.5 transition-colors cursor-pointer",
                  active
                    ? "border-imsg-blue bg-imsg-blue/7"
                    : "border-transparent bg-surface-subtle hover:bg-[#ebebef]",
                )}
              >
                <BotAvatar
                  botName={botName}
                  size={30}
                  override={{ ...value, shapeId: shape.id }}
                  still
                  depth={3}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
