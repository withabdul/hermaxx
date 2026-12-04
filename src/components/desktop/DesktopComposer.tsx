import { useComposer } from "@/hooks/useComposer";
import { ComposerInput, QuickActions, SendButton, type ComposerProps } from "@/components/chat/ComposerParts";
import { ContextMeter } from "@/components/chat/ContextMeter";
import { MentionMenu } from "@/components/chat/MentionMenu";
import { ModelPickerPopover } from "@/components/chat/ModelPickerPopover";

export function DesktopComposer(props: ComposerProps) {
  const { disabled, streaming, contextUsage, onCompact, onStartFresh } = props;
  const composer = useComposer(props);

  return (
    <div className="relative">
      <MentionMenu mentions={composer.mentions} className="left-10 w-64" />
      <div className="flex items-end gap-2 rounded-[26px] border border-line-mid bg-white px-2 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors focus-within:border-line-heavy">
        <QuickActions onCompact={onCompact} onOpenBotSettings={props.onOpenBotSettings} />

        <ComposerInput
          composer={composer}
          streaming={streaming}
          disabled={disabled}
          botLabel={props.botLabel}
          className="flex-1 text-[13.75px]"
        />

        <ModelPickerPopover
          profile={props.profile}
          currentModel={props.currentModel}
          currentProvider={props.currentProvider}
          onSwitchSession={props.onSwitchModel}
          hasSession={props.hasSession}
          disabled={disabled}
        />

        <ContextMeter
          usage={contextUsage ?? null}
          disabled={disabled}
          onCompact={onCompact}
          onStartFresh={() => onStartFresh?.()}
        />

        <SendButton composer={composer} streaming={streaming} disabled={disabled} onStop={props.onStop} />
      </div>
    </div>
  );
}
