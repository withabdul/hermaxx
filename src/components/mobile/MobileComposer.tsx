import { useComposer } from "@/hooks/useComposer";
import { ComposerInput, QuickActions, SendButton, type ComposerProps } from "@/components/chat/ComposerParts";
import { ContextMeter } from "@/components/chat/ContextMeter";
import { MentionMenu } from "@/components/chat/MentionMenu";
import { ModelPickerSheet } from "./ModelPickerSheet";

export function MobileComposer(props: ComposerProps) {
  const { disabled, streaming, contextUsage, onCompact, onStartFresh } = props;
  const composer = useComposer(props);

  return (
    <div className="relative">
      <MentionMenu mentions={composer.mentions} className="inset-x-0" />
      <div className="rounded-3xl border border-line-mid bg-white p-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors focus-within:border-line-heavy">
        <ComposerInput
          composer={composer}
          streaming={streaming}
          disabled={disabled}
          botLabel={props.botLabel}
          className="block w-full px-2 text-base"
        />

        <div className="flex items-center gap-1">
          <QuickActions onCompact={onCompact} onOpenBotSettings={props.onOpenBotSettings} />

          <div className="flex min-w-0 flex-1">
            <ModelPickerSheet
              profile={props.profile}
              currentModel={props.currentModel}
              currentProvider={props.currentProvider}
              onSwitchSession={props.onSwitchModel}
              hasSession={props.hasSession}
              disabled={disabled}
            />
          </div>

          <ContextMeter
            usage={contextUsage ?? null}
            disabled={disabled}
            onCompact={onCompact}
            onStartFresh={() => onStartFresh?.()}
          />

          <SendButton composer={composer} streaming={streaming} disabled={disabled} onStop={props.onStop} />
        </div>
      </div>
    </div>
  );
}
