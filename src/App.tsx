import { useEffect, useState } from "react";
import { HermesProvider, useHermes } from "@/context/HermesContext";
import type { CronJob } from "@/hermes/types";
import { useBotChat } from "@/hooks/useBotChat";
import { useBotRoutines } from "@/hooks/useBotRoutines";
import { useBotSessions } from "@/hooks/useBotSessions";
import { useIsMobile } from "@/hooks/useIsMobile";
import { ChatPane } from "@/components/chat/ChatPane";
import { BotInspector } from "@/components/inspector/BotInspector";
import { BotSettingsModal, type BotSettingsTab } from "@/components/modals/BotSettingsModal";
import { ConnectionModal } from "@/components/modals/ConnectionModal";
import { NewBotModal } from "@/components/modals/NewBotModal";
import { RoutineModal } from "@/components/modals/RoutineModal";
import { ToastStack } from "@/components/modals/ToastStack";
import { MobileTabBar } from "@/components/nav/MobileTabBar";
import { NavRail, type AppView } from "@/components/nav/NavRail";
import { LibraryPage } from "@/components/pages/LibraryPage";
import { ALL_BOTS } from "@/components/pages/PageShell";
import { PluginsPage } from "@/components/pages/PluginsPage";
import { RoutinesPage } from "@/components/pages/RoutinesPage";
import { SystemPage } from "@/components/pages/SystemPage";
import { BotSidebar } from "@/components/sidebar/BotSidebar";

const RAIL_KEY = "hermaxx.navRailExpanded";
const VIEW_KEY = "hermaxx.view";
const VIEWS: readonly AppView[] = ["chats", "library", "plugins", "routines", "system"];

function loadView(): AppView {
  const saved = localStorage.getItem(VIEW_KEY);
  return VIEWS.includes(saved as AppView) ? (saved as AppView) : "chats";
}

function BotWorkspace() {
  const { activeBot, toasts, dismissToast } = useHermes();

  const isMobile = useIsMobile();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [newBotOpen, setNewBotOpen] = useState(false);
  const [view, setView] = useState<AppView>(loadView);
  const [railExpanded, setRailExpanded] = useState(
    () => localStorage.getItem(RAIL_KEY) === "1",
  );
  const [pluginsBot, setPluginsBot] = useState("");
  const [routinesFilter, setRoutinesFilter] = useState(ALL_BOTS);

  useEffect(() => {
    localStorage.setItem(RAIL_KEY, railExpanded ? "1" : "0");
  }, [railExpanded]);
  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);
  const [botSettingsOpen, setBotSettingsOpen] = useState(false);
  const [botSettingsTab, setBotSettingsTab] = useState<BotSettingsTab>("avatar");
  /** Bumped when SOUL.md is saved so the inspector's Persona preview reloads. */
  const [soulVersion, setSoulVersion] = useState(0);
  const openBotSettings = (tab: BotSettingsTab = "avatar") => {
    setBotSettingsTab(tab);
    setBotSettingsOpen(true);
  };
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [draftNewSession, setDraftNewSession] = useState(false);
  const [routineModal, setRoutineModal] = useState<{ open: boolean; job: CronJob | null }>({
    open: false,
    job: null,
  });

  // Reset session selection to the bot's canonical "Bot Chat" when switching bots
  useEffect(() => {
    setSelectedSessionId(null);
    setDraftNewSession(false);
    setSheetOpen(false);
  }, [activeBot?.name]);

  useEffect(() => {
    const onPop = () => {
      setMobileChatOpen(false);
      setSheetOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openMobileChat = () => {
    if (!isMobile) return;
    setMobileChatOpen(true);
    if (!history.state?.hermaxxChat) history.pushState({ hermaxxChat: true }, "");
  };
  const closeMobileChat = () => {
    setSheetOpen(false);
    if (history.state?.hermaxxChat) history.back();
    else setMobileChatOpen(false);
  };

  const botSessions = useBotSessions(activeBot?.name);
  const routines = useBotRoutines(activeBot?.name);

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
    setSheetOpen(false);
  };

  const showInspector = isMobile ? sheetOpen : inspectorOpen;
  const toggleInspector = () =>
    isMobile ? setSheetOpen((v) => !v) : setInspectorOpen((v) => !v);
  const chatScreen = !isMobile || mobileChatOpen;

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-white text-ink">
      {isMobile ? (
        <MobileTabBar
          view={view}
          hidden={view === "chats" && mobileChatOpen}
          onChangeView={(v) => openView(v)}
        />
      ) : (
        <NavRail
          view={view}
          expanded={railExpanded}
          onChangeView={(v) => openView(v)}
          onToggleExpanded={() => setRailExpanded((v) => !v)}
          onOpenConnection={() => setConnectionOpen(true)}
        />
      )}

      {view === "library" && <LibraryPage />}
      {view === "plugins" && (
        <PluginsPage bot={pluginsBot || activeBot?.name || ""} onChangeBot={setPluginsBot} />
      )}
      {view === "routines" && (
        <RoutinesPage filter={routinesFilter} onChangeFilter={setRoutinesFilter} />
      )}
      {view === "system" && <SystemPage />}

      {view === "chats" && (
      <>
      {(!isMobile || !mobileChatOpen) && (
      <BotSidebar
        mobile={isMobile}
        onOpenChat={() => {
          setSelectedSessionId(null);
          setDraftNewSession(false);
          openMobileChat();
        }}
        onOpenConnection={() => setConnectionOpen(true)}
        activeAvatarState={chat.avatarState}
        activeSessionId={draftNewSession ? null : chat.sessionId}
        sessions={botSessions.sessions}
        loadingSessions={botSessions.loading}
        onSelectSession={(sid) => {
          setDraftNewSession(false);
          setSelectedSessionId(sid);
          openMobileChat();
        }}
        onNewSession={() => {
          setSelectedSessionId(null);
          setDraftNewSession(true);
          openMobileChat();
        }}
        onNewBot={() => setNewBotOpen(true)}
      />
      )}

      {chatScreen && (
      <ChatPane
        messages={chat.messages}
        loading={chat.loading}
        streaming={chat.streaming}
        avatarState={chat.avatarState}
        activeRequests={chat.activeRequests}
        inspectorOpen={showInspector}
        onToggleInspector={toggleInspector}
        onBack={isMobile ? closeMobileChat : undefined}
        onSend={(text) => void chat.sendMessage(text)}
        onStop={() => void chat.interrupt()}
        sessionModel={chat.sessionModel}
        onSwitchModel={chat.switchModel}
        hasSession={Boolean(chat.sessionId) && !draftNewSession}
        contextUsage={chat.contextUsage}
        onStartFresh={() => {
          setSelectedSessionId(null);
          setDraftNewSession(true);
        }}
        onOpenBotSettings={() => openBotSettings()}
        onOpenConnection={() => setConnectionOpen(true)}
      />
      )}

      <BotInspector
          open={showInspector}
          variant={isMobile ? "sheet" : "panel"}
          bot={activeBot}
          avatarState={chat.avatarState}
          jobs={routines.jobs}
          loadingJobs={routines.loading}
          onClose={() => (isMobile ? setSheetOpen(false) : setInspectorOpen(false))}
          onOpenSettings={() => openBotSettings()}
          onAddRoutine={() => setRoutineModal({ open: true, job: null })}
          onEditRoutine={(job) => setRoutineModal({ open: true, job })}
          onToggleRoutine={routines.toggle}
          onTriggerRoutine={routines.trigger}
          onDeleteRoutine={routines.remove}
          onOpenSkills={() => openView("plugins", activeBot?.name)}
          onOpenRoutines={() => openView("routines", activeBot?.name)}
          soulVersion={soulVersion}
          onEditPersona={() => openBotSettings("persona")}
          sessionModel={chat.sessionModel}
          onSwitchModel={chat.switchModel}
          hasSession={Boolean(chat.sessionId) && !draftNewSession}
        />
      </>
      )}

      <ConnectionModal open={connectionOpen} onClose={() => setConnectionOpen(false)} />
      <NewBotModal open={newBotOpen} onClose={() => setNewBotOpen(false)} />
      <BotSettingsModal
        open={botSettingsOpen}
        bot={activeBot}
        initialTab={botSettingsTab}
        onClose={() => setBotSettingsOpen(false)}
        onPersonaSaved={() => setSoulVersion((v) => v + 1)}
      />
      <RoutineModal
        open={routineModal.open}
        job={routineModal.job}
        targets={routines.targets}
        onClose={() => setRoutineModal({ open: false, job: null })}
        onSave={routines.save}
      />
      <ToastStack items={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export function App() {
  return (
    <HermesProvider>
      <BotWorkspace />
    </HermesProvider>
  );
}

export default App;
