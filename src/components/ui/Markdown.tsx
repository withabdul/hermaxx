import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import clsx from "clsx";
import { CodeBlock } from "./CodeBlock";

const REMARK_PLUGINS = [remarkGfm];
const REHYPE_PLUGINS: Parameters<typeof ReactMarkdown>[0]["rehypePlugins"] = [
  [rehypeHighlight, { detect: false, ignoreMissing: true }],
];

/** Highlight bare `#channel` mentions outside fenced code blocks and inline backticks. */
function linkChannelMentions(source: string): string {
  return source
    .split(/(```[\s\S]*?```|`[^`\n]+`)/g)
    .map((segment, idx) =>
      idx % 2 === 1
        ? segment
        : segment.replace(/(^|\s)(#[a-z][a-z0-9_-]{1,32})\b/g, "$1[$2](channel:$2)"),
    )
    .join("");
}

export function Markdown({
  content,
  inverted = false,
  className,
}: {
  content: string;
  inverted?: boolean;
  className?: string;
}) {
  const prepared = inverted ? content : linkChannelMentions(content);

  return (
    <div className={clsx("bubble-md", inverted && "bubble-md-me", className)}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={{
          pre({ children }) {
            return <CodeBlock inverted={inverted}>{children}</CodeBlock>;
          },
          a({ href, children, ...rest }) {
            if (href?.startsWith("channel:")) {
              return <span className="font-medium text-imsg-blue">{children}</span>;
            }
            return (
              <a href={href} target="_blank" rel="noreferrer" {...rest}>
                {children}
              </a>
            );
          },
          code({ className: codeClass, children, ...rest }) {
            // Fenced code blocks always have `language-*` or `hljs` (or sit inside <CodeBlock>)
            const isHighlighted = Boolean(
              codeClass && (codeClass.includes("language-") || codeClass.includes("hljs")),
            );
            if (isHighlighted) {
              return (
                <code {...rest} className={clsx(codeClass, "font-mono")}>
                  {children as ReactNode}
                </code>
              );
            }
            return (
              <code
                {...rest}
                className={clsx(
                  "rounded-md px-1.5 py-px font-mono text-xs",
                  inverted
                    ? "bg-white/20 text-white"
                    : "bg-black/6 text-[#1c1c21]",
                )}
              >
                {children as ReactNode}
              </code>
            );
          },
        }}
      >
        {prepared}
      </ReactMarkdown>
    </div>
  );
}
