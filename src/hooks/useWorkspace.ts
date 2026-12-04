import { useCallback, useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { CronJob } from "@/hermes/types";
import type { BotSettingsTab } from "@/components/modals/BotSettingsModal";
import { ALL_BOTS } from "@/components/pages/PageShell";
import { loadView, saveView, type AppView } from "@/lib/views";
import { useBotChat } from "./useBotChat";
import { useBotRoutines } from "./useBotRoutines";
import { useBotSessions } from "./useBotSessions";
import { useGroupRoom } from "./useGroupRoom";
import { useGroups } from "./useGroups";

export function useWorkspace() {
  const { activeBot } = useHermes();

  const [view, setView] = useState<AppView>(loadView);
  const [pluginsBot, setPluginsBot] = useState("");
  const [routinesFilter, setRoutinesFilter] = useState(ALL_BOTS);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [newBotOpen, setNewBotOpen] = useState(false);
  const [botSettingsOpen, setBotSettingsOpen] = useState(false);
  const [botSettingsTab, setBotSettingsTab] = useState<BotSettingsTab>("avatar");
  /** Bumped when SOUL.md is saved so the inspector's Persona preview reloads. */
  const [soulVersion, setSoulVersion] = useState(0);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [draftNewSession, setDraftNewSession] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupInspectorOpen, setGroupInspectorOpen] = useState(false);
  const [groupThreadId, setGroupThreadId] = useState<string | null>(null);
  const [routineModal, setRoutineModal] = useState<{ open: boolean; job: CronJob | null }>({
    open: false,
    job: null,
  });

  useEffect(() => {
    saveView(view);
  }, [view]);

  // Reset session selection to the bot's canonical "Bot Chat" when switching bots
  useEffect(() => {
    setSelectedSessionId(null);
    setDraftNewSession(false);
    setGroupId(null);
  }, [activeBot?.name]);

  const botSessions = useBotSessions(activeBot?.name);
  const routines = useBotRoutines(activeBot?.name);
  const groups = useGroups();
  const closeGroup = useCallback(() => setGroupId(null), []);
  const groupRoom = useGroupRoom(groups.api, groupId, closeGroup);
  const openThread = useCallback((id: string) => setGroupThreadId(id), []);
  const closeThread = useCallback(() => setGroupThreadId(null), []);

  useEffect(() => {
    setGroupThreadId(null);
    setGroupInspectorOpen(false);
  }, [groupId]);

  const chat = useBotChat(() => setConnectionOpen(true), {
    overrideSessionId: selectedSessionId,
    draftNewSession,
    onSessionCreated: (id) => {
      setDraftNewSession(false);
      setSelectedSessionId(id);
      void botSessions.reload();
    },
    onTurnComplete: () => void botSessions.reload(),
  });

  const openView = (next: AppView, bot?: string) => {
    if (bot) {
      setPluginsBot(bot);
      setRoutinesFilter(bot);
    }
    setView(next);
  };

  const openBotSettings = (tab: BotSettingsTab = "avatar") => {
    setBotSettingsTab(tab);
    setBotSettingsOpen(true);
  };

  const openBotChat = () => {
    setGroupId(null);
    setSelectedSessionId(null);
    setDraftNewSession(false);
  };
  const selectSession = (sid: string) => {
    setGroupId(null);
    setDraftNewSession(false);
    setSelectedSessionId(sid);
  };
  const startNewSession = () => {
    setGroupId(null);
    setSelectedSessionId(null);
    setDraftNewSession(true);
  };

  return {
    activeBot,
    view,
    openView,
    pluginsBot,
    setPluginsBot,
    routinesFilter,
    setRoutinesFilter,
    chat,
    botSessions,
    routines,
    draftNewSession,
    hasSession: Boolean(chat.sessionId) && !draftNewSession,
    activeSessionId: draftNewSession ? null : chat.sessionId,
    openBotChat,
    selectSession,
    startNewSession,
    groups,
    groupId,
    groupRoom,
    openGroup: (id: string) => setGroupId(id),
    closeGroup,
    groupThreadId,
    openThread,
    closeThread,
    groupInspectorOpen,
    openGroupInspector: () => setGroupInspectorOpen(true),
    closeGroupInspector: () => setGroupInspectorOpen(false),
    newGroupOpen,
    openNewGroup: () => setNewGroupOpen(true),
    closeNewGroup: () => setNewGroupOpen(false),
    soulVersion,
    bumpSoulVersion: () => setSoulVersion((v) => v + 1),
    connectionOpen,
    openConnection: () => setConnectionOpen(true),
    closeConnection: () => setConnectionOpen(false),
    newBotOpen,
    openNewBot: () => setNewBotOpen(true),
    closeNewBot: () => setNewBotOpen(false),
    botSettingsOpen,
    botSettingsTab,
    openBotSettings,
    closeBotSettings: () => setBotSettingsOpen(false),
    routineModal,
    openRoutine: (job: CronJob | null) => setRoutineModal({ open: true, job }),
    closeRoutine: () => setRoutineModal({ open: false, job: null }),
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
