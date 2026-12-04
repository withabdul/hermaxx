import { useState } from "react";
import { BrainIcon, CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";

export function ReasoningPill({
  text,
  streaming,
}: {
  text: string;
  streaming?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-1 max-w-[78%]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-surface-card px-2.5 py-1 text-[11.5px] text-[#6d6d78] transition-colors hover:bg-[#efeff2] hover:text-[#2a2a30] cursor-pointer"
      >
        <BrainIcon size={12} className={streaming ? "text-imsg-blue" : "text-[#8a8a96]"} />
        <span>{streaming ? "Thinking…" : "Thought process"}</span>
        {open ? <CaretDownIcon size={10} /> : <CaretRightIcon size={10} />}
      </button>
      {open && (
        <div className="mt-1.5 rounded-2xl border border-line bg-surface-muted px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed text-[#5c5c68] whitespace-pre-wrap">
          {text}
        </div>
      )}
    </div>
  );
}
