import { useCallback, useEffect, useMemo, useState } from "react";
import { createLocalCanvasClient, createServerCanvasClient, type CanvasClient } from "@/hermes/canvasClient";
import { layoutCanvasBoard } from "@/hermes/canvasLayout";
import type {
  CanvasBoardSummary,
  CanvasCreateBoardInput,
  CanvasMcpStatus,
} from "@/hermes/canvasTypes";

const LAST_BOARD_KEY = "hermaxx.canvas.lastBoard";

let singletonClient: CanvasClient | null = null;

export function getCanvasClient(): CanvasClient {
  if (!singletonClient) {
    const local = createLocalCanvasClient(layoutCanvasBoard);
    singletonClient = createServerCanvasClient(local);
  }
  return singletonClient;
}

export function useCanvasBoards() {
  const client = useMemo(() => getCanvasClient(), []);
  const [boards, setBoards] = useState<CanvasBoardSummary[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_BOARD_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [mcpStatus, setMcpStatus] = useState<CanvasMcpStatus | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [list, status] = await Promise.all([client.listBoards(), client.getMcpStatus()]);
      setBoards(list);
      setMcpStatus(status);
      setActiveBoardId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const selectBoard = useCallback(
    async (id: string | null) => {
      setActiveBoardId(id);
      try {
        if (id) localStorage.setItem(LAST_BOARD_KEY, id);
        else localStorage.removeItem(LAST_BOARD_KEY);
      } catch {
      }
      await client.setActiveBoard(id).catch(() => {});
    },
    [client],
  );

  const createBoard = useCallback(
    async (input?: CanvasCreateBoardInput) => {
      const created = await client.createBoard(input);
      await selectBoard(created.id);
      await reload();
      return created;
    },
    [client, reload, selectBoard],
  );

  const renameBoard = useCallback(
    async (id: string, title: string) => {
      await client.renameBoard(id, title);
      await reload();
    },
    [client, reload],
  );

  const duplicateBoard = useCallback(
    async (id: string) => {
      const copy = await client.duplicateBoard(id);
      await selectBoard(copy.id);
      await reload();
      return copy;
    },
    [client, reload, selectBoard],
  );

  const deleteBoard = useCallback(
    async (id: string) => {
      await client.deleteBoard(id);
      if (activeBoardId === id) {
        setActiveBoardId(null);
      }
      await reload();
    },
    [activeBoardId, client, reload],
  );

  const refreshStatus = useCallback(async () => {
    const status = await client.getMcpStatus().catch(() => null);
    if (status) setMcpStatus(status);
    return status;
  }, [client]);

  return {
    client,
    boards,
    activeBoardId,
    loading,
    mcpStatus,
    reload,
    refreshStatus,
    selectBoard,
    createBoard,
    renameBoard,
    duplicateBoard,
    deleteBoard,
  };
}
