import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { SpinnerGapIcon } from "@phosphor-icons/react";
import { buildThreads } from "@/lib/groupThreads";
import type { GroupReply, GroupRoomHandle } from "@/hooks/useGroupRoom";
import type { GroupComposerProps } from "./GroupComposerParts";
import { GroupTimeline } from "./GroupTimeline";
import { GroupTypingRow } from "./GroupTypingRow";

interface GroupThreadViewProps {
  room: GroupRoomHandle;
  threadId: string;
  methods: string[] | null;
  Composer: ComponentType<GroupComposerProps>;
}

export function GroupThreadView({ room, threadId, methods, Composer }: GroupThreadViewProps) {
  const [reply, setReply] = useState<GroupReply | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const members = room.room?.members ?? [];
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const offers = (m: string) => !methods || methods.includes(m);
  const thread = useMemo(() => buildThreads(room.events).threads.get(threadId), [room.events, threadId]);
  const activity = (room.driver?.member_activity ?? []).filter((a) => a.thread_id === threadId);
  const working = activity.length > 0;

  useEffect(() => {
    setReply(null);
    stick.current = true;
  }, [threadId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [thread?.events.length, activity.length]);

  return (
    <>
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-5 pt-2 max-lg:px-3"
      >
        <div className="mx-auto w-full max-w-3xl">
          {thread ? (
            <>
              <GroupTimeline
                events={thread.events}
                allEvents={room.events}
                members={members}
                maxContinues={room.driver?.max_continues}
                busy={room.busy}
                canContinue={offers("groups.continue")}
                onReply={setReply}
                onContinue={(id) => void room.continueDiscussion(id)}
                onStop={() => void room.stop()}
                onDownload={(eventId, att) => void room.download(eventId, att)}
                after={(ev) =>
                  ev === thread.starter && thread.replies.length > 0 ? (
                    <div className="my-3 flex items-center gap-2 text-[11px] text-ink-faint">
                      <span className="h-px flex-1 bg-line" />
                      {thread.replies.length} {thread.replies.length === 1 ? "reply" : "replies"}
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  ) : null
                }
              />
              {activity.map((a) => (
                <GroupTypingRow key={a.member_id} activity={a} member={byId.get(a.member_id)} />
              ))}
            </>
          ) : room.loading || room.sending || working ? (
            <div className="flex items-center justify-center gap-2 py-20 text-[12.5px] text-ink-faint">
              <SpinnerGapIcon size={16} className="animate-spin text-imsg-blue" />
              Loading thread…
            </div>
          ) : (
            <p className="py-16 text-center text-xs text-ink-faint">This thread has no messages yet.</p>
          )}
        </div>
      </div>

      <div className="shrink-0 bg-white px-5 pb-3 pt-2 max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-3xl">
          <Composer
            members={members}
            disabled={!room.room}
            working={working}
            sending={room.sending}
            canAttach={offers("groups.attachment.upload")}
            reply={reply}
            onClearReply={() => setReply(null)}
            placeholder={`Reply in ${room.room?.name ?? "thread"}…`}
            onSend={async (text, attachments) => {
              stick.current = true;
              const sentThreadId = await room.send(text, attachments, threadId);
              if (sentThreadId) {
                setReply(null);
                return true;
              }
              return false;
            }}
            onUpload={room.upload}
            onStop={() => void room.stop()}
          />
        </div>
      </div>
    </>
  );
}
