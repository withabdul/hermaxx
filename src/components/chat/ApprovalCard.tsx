import { useState } from "react";
import { ShieldWarningIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { ServerRequestFrame } from "@/hermes/rpcTypes";
import { Button } from "@/components/ui/Ui";

interface ApprovalCardProps {
  request: ServerRequestFrame;
  onResolve: (result: unknown) => void;
  onReject: () => void;
}

export function ApprovalCard({ request, onResolve, onReject }: ApprovalCardProps) {
  const [secret, setSecret] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  if (request.method === "approval") {
    return (
      <div className="animate-msg rounded-2xl border border-[#e7d4b5] bg-[#fffaf2] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-amber-800">
          <ShieldWarningIcon size={16} weight="fill" className="text-amber-600" />
          <span>
            Approval required{request.params.tool_name ? ` · ${request.params.tool_name}` : ""}
          </span>
        </div>
        {request.params.command && (
          <pre className="mt-2 overflow-x-auto rounded-xl border border-[#eadcc4] bg-white px-3 py-2 font-mono text-xs text-[#1c1c21]">
            {request.params.command}
          </pre>
        )}
        {(request.params.description || request.params.reason) && (
          <p className="mt-1.5 text-xs text-[#785932]">
            {request.params.description || request.params.reason}
          </p>
        )}
        <div className="mt-3 flex items-center gap-2">
          <Button size="xs" variant="primary" onClick={() => onResolve({ choice: "once" })}>
            Allow Once
          </Button>
          <Button size="xs" variant="secondary" onClick={() => onResolve({ choice: "session" })}>
            Allow Session
          </Button>
          <Button size="xs" variant="danger" onClick={() => onResolve({ choice: "deny" })}>
            Deny
          </Button>
        </div>
      </div>
    );
  }

  if (request.method === "clarify" && Array.isArray(request.params.questions)) {
    return (
      <div className="animate-msg rounded-2xl border border-blue-100 bg-[#f5f9ff] p-3.5">
        <p className="text-[12.5px] font-semibold text-blue-700">Quick question</p>
        <div className="mt-2 space-y-2.5">
          {request.params.questions.map((q) => (
            <div key={q.id} className="space-y-1.5">
              <p className="text-[12.5px] text-ink">{q.question || q.prompt || q.id}</p>
              {q.options && q.options.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt, i) => {
                    const label = typeof opt === "string" ? opt : opt.label;
                    const value = typeof opt === "string" ? opt : (opt.value ?? opt.label);
                    const picked = answers[q.id] === value;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setAnswers((p) => ({ ...p, [q.id]: value }))}
                        className={clsx(
                          "rounded-full border px-2.5 py-1 text-[11.5px] cursor-pointer",
                          picked
                            ? "border-imsg-blue bg-imsg-blue text-white"
                            : "border-[#d8d8e0] bg-white text-[#2c2c34] hover:bg-[#f2f2f6]",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              <input
                type="text"
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                placeholder="Type an answer..."
                className="h-8 w-full rounded-xl border border-[#d8d8e0] bg-white px-3 text-[12.5px] focus:border-imsg-blue focus:outline-none"
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="xs" variant="primary" onClick={() => onResolve({ answers })}>
            Submit
          </Button>
          <Button size="xs" variant="ghost" onClick={() => onResolve({ answers: {} })}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if (["sudo", "secret", "vault.code", "vault.unlock_prompt"].includes(request.method)) {
    return (
      <div className="animate-msg rounded-2xl border border-[#e7d4b5] bg-[#fffaf2] p-3.5">
        <p className="text-[12.5px] font-medium text-amber-800">
          {request.params.prompt || request.params.label || `Input required (${request.method})`}
        </p>
        <div className="mt-2 flex gap-2">
          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Enter value..."
            className="h-8 flex-1 rounded-xl border border-[#e2d6c3] bg-white px-3 font-mono text-xs focus:border-imsg-blue focus:outline-none"
          />
          <Button size="xs" variant="primary" onClick={() => onResolve({ value: secret })}>
            Send
          </Button>
          <Button size="xs" variant="ghost" onClick={onReject}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-msg flex items-center justify-between rounded-2xl border border-line-mid bg-surface-card px-3.5 py-2.5 text-xs">
      <span>
        Unsupported request: <code className="font-mono">{request.method}</code>
      </span>
      <Button size="xs" variant="ghost" onClick={onReject}>
        Dismiss
      </Button>
    </div>
  );
}
