import type { RefObject } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { useModelOptions } from "@/hooks/useModelOptions";
import type { useReasoningEffort } from "@/hooks/useReasoningEffort";
import { Button } from "@/components/ui/Ui";
import { EffortSlider } from "./EffortSlider";
import { ModelList } from "./ModelList";
import { ModelScopeSwitch } from "./ModelScopeSwitch";

export interface ModelPickerProps {
  profile?: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  disabled?: boolean;
  /** Switch the open chat only. `ok: false` = no live chat to switch. */
  onSwitchSession?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  /** True when a chat exists, so "This chat" can be picked. */
  hasSession?: boolean;
  /**
   * `composer`: pill in the chat input, panel opens above.
   * `chip`: tag in the inspector card, panel opens below with fixed position (escapes the scroll container).
   */
  variant?: "composer" | "chip";
}

interface ModelPickerPanelProps {
  models: ReturnType<typeof useModelOptions>;
  effort: ReturnType<typeof useReasoningEffort>;
  showScope: boolean;
  hasSession: boolean;
  searchRef?: RefObject<HTMLInputElement | null>;
  inputClassName?: string;
  listClassName?: string;
}

export function ModelPickerPanel({
  models,
  effort,
  showScope,
  hasSession,
  searchRef,
  inputClassName,
  listClassName,
}: ModelPickerPanelProps) {
  const { confirm } = models;
  return (
    <>
      <div className="flex items-center gap-2 border-b border-line-soft p-2.5">
        <div className="relative flex-1">
          <MagnifyingGlassIcon
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            ref={searchRef}
            type="text"
            value={models.query}
            onChange={(e) => models.setQuery(e.target.value)}
            placeholder="Search model…"
            className={clsx(
              "w-full rounded-lg bg-surface-soft pl-7.5 pr-2.5 text-ink placeholder:text-ink-faint focus:outline-none",
              inputClassName,
            )}
          />
        </div>
      </div>

      {/* Where the pick applies: this chat only, or the bot default */}
      {showScope && (
        <ModelScopeSwitch
          scope={models.effectiveScope}
          hasSession={hasSession}
          onChange={models.setScope}
        />
      )}

      {confirm && (
        <div className="border-b border-warn-line bg-warn-bg px-3 py-2 text-[11.5px] text-amber-800">
          <p>{confirm.msg}</p>
          <div className="mt-1.5 flex justify-end gap-1.5">
            <Button size="xs" variant="ghost" onClick={models.cancelConfirm}>
              Cancel
            </Button>
            <Button
              size="xs"
              variant="primary"
              onClick={() => void models.pickModel(confirm.provider, confirm.model, true)}
            >
              Confirm
            </Button>
          </div>
        </div>
      )}

      <ModelList
        loading={models.loading}
        rows={models.rows}
        active={models.active}
        busyKey={models.busyKey}
        onPick={(provider, model) => void models.pickModel(provider, model)}
        className={listClassName}
      />

      <EffortSlider
        value={effort.effort}
        saving={effort.saving}
        onCommit={(next) => void effort.save(next)}
      />
    </>
  );
}
