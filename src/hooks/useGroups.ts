import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import { createGroupsApi } from "@/hermes/groups";
import type { GroupRoom } from "@/hermes/groupTypes";

export function useGroups() {
  const { gateway, wsState } = useHermes();
  const api = useMemo(() => createGroupsApi(gateway), [gateway]);
  const [supported, setSupported] = useState(false);
  const [methods, setMethods] = useState<string[] | null>(null);
  const [rooms, setRooms] = useState<GroupRoom[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number | null>(null);

  const reload = useCallback(async () => {
    try {
      const list = await api.listAll();
      setRooms(
        list
          .filter((r) => !r.disbanded_at)
          .sort((a, b) => (b.updated_at ?? 0) - (a.updated_at ?? 0)),
      );
    } catch {
      setRooms([]);
    }
  }, [api]);

  useEffect(() => {
    if (wsState !== "open") return;
    let alive = true;
    setLoading(true);
    api
      .capabilities()
      .then((caps) => {
        if (!alive) return;
        const ok =
          caps.driver === true ||
          Boolean(caps.methods?.includes("groups.create")) ||
          "protocol_version" in caps ||
          "authority_gateway_id" in caps;
        setSupported(ok);
        setMethods(caps.methods ?? null);
        if (ok) return reload();
      })
      .catch(() => alive && setSupported(false))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [api, wsState, reload]);

  useEffect(() => {
    const off = gateway.on("groups.changed", () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void reload(), 400);
    });
    return () => {
      off();
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [gateway, reload]);

  return { api, supported, methods, rooms, loading, reload };
}

export type GroupsHandle = ReturnType<typeof useGroups>;
