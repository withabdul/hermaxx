import { isValidElement, useState, type ReactNode } from "react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import clsx from "clsx";

function extractNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

interface CodeBlockProps {
  children: ReactNode;
  inverted?: boolean;
}

export function CodeBlock({ children, inverted = false }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  let language = "";
  if (isValidElement<{ className?: string }>(children)) {
    const match = /language-([\w+-]+)/.exec(children.props.className || "");
    if (match) language = match[1];
  }

  const onCopy = async () => {
    const plain = extractNodeText(children).replace(/\n$/, "");
    await navigator.clipboard.writeText(plain).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div
      className={clsx(
        "my-2 overflow-hidden rounded-xl border",
        inverted
          ? "code-inverted border-white/20 bg-black/28"
          : "border-line-strong bg-white",
      )}
    >
      <div
        className={clsx(
          "flex items-center justify-between border-b px-3 py-1 text-[10.5px]",
          inverted
            ? "border-white/15 bg-black/15 text-white/78"
            : "border-line-soft bg-surface-muted text-ink-muted",
        )}
      >
        <span className="font-mono uppercase tracking-[0.04em]">
          {language || "text"}
        </span>
        <button
          type="button"
          onClick={() => void onCopy()}
          className={clsx(
            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors cursor-pointer",
            inverted ? "hover:bg-white/15" : "hover:bg-black/6",
          )}
        >
          {copied ? (
            <CheckIcon size={11} className={inverted ? "text-emerald-200" : "text-ok"} />
          ) : (
            <CopyIcon size={11} />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre
        className={clsx(
          "overflow-x-auto p-3 font-mono text-xs leading-[1.58] [&_code]:bg-transparent [&_code]:p-0 [&_code]:rounded-none",
          inverted ? "text-white/95" : "text-ink",
        )}
      >
        {children}
      </pre>
    </div>
  );
}
