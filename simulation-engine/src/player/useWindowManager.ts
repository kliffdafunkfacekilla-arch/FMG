import { useCallback, useEffect, useState } from "react";

export type WindowId = "map" | "gm" | "npc" | "character" | "journal";

export interface WindowRect {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  open: boolean;
  minimized: boolean;
}

export type WindowLayoutState = Record<WindowId, WindowRect>;

const STORAGE_KEY = "ostraka_player_layout_v1";

function clampToViewport(rect: WindowRect): WindowRect {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const minW = 260;
  const minH = 180;
  const w = Math.max(minW, Math.min(rect.w, Math.max(minW, vw - 16)));
  const h = Math.max(minH, Math.min(rect.h, Math.max(minH, vh - 64)));
  const x = Math.max(8, Math.min(rect.x, Math.max(8, vw - w - 8)));
  const y = Math.max(52, Math.min(rect.y, Math.max(52, vh - 48)));
  return { ...rect, x, y, w, h };
}

export function getDefaultLayout(): WindowLayoutState {
  const vw = typeof window !== "undefined" ? Math.max(960, window.innerWidth) : 1440;
  const vh = typeof window !== "undefined" ? Math.max(680, window.innerHeight) : 900;
  const usableH = vh - 64;
  const leftW = Math.round(vw * 0.44);
  const midW = Math.round(vw * 0.28);
  const rightW = Math.max(280, vw - leftW - midW - 32);

  return {
    map: clampToViewport({
      x: 8,
      y: 54,
      w: leftW,
      h: Math.round(usableH * 0.68),
      z: 10,
      open: true,
      minimized: false,
    }),
    journal: clampToViewport({
      x: 8,
      y: 54 + Math.round(usableH * 0.68) + 8,
      w: leftW,
      h: Math.max(190, usableH - Math.round(usableH * 0.68) - 12),
      z: 11,
      open: true,
      minimized: false,
    }),
    gm: clampToViewport({
      x: leftW + 16,
      y: 54,
      w: midW,
      h: Math.round(usableH * 0.56),
      z: 12,
      open: true,
      minimized: false,
    }),
    npc: clampToViewport({
      x: leftW + 16,
      y: 54 + Math.round(usableH * 0.56) + 8,
      w: midW,
      h: Math.max(200, usableH - Math.round(usableH * 0.56) - 12),
      z: 13,
      open: true,
      minimized: false,
    }),
    character: clampToViewport({
      x: leftW + midW + 24,
      y: 54,
      w: rightW,
      h: usableH - 4,
      z: 14,
      open: true,
      minimized: false,
    }),
  };
}

function loadSavedLayout(): WindowLayoutState {
  const def = getDefaultLayout();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);
    const out: any = {};
    for (const id of Object.keys(def) as WindowId[]) {
      const r = parsed?.[id];
      if (r && typeof r.x === "number" && typeof r.y === "number" && typeof r.w === "number" && typeof r.h === "number") {
        out[id] = clampToViewport({
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
          z: Number(r.z) || def[id].z,
          open: r.open !== false,
          minimized: Boolean(r.minimized),
        });
      } else {
        out[id] = def[id];
      }
    }
    return out as WindowLayoutState;
  } catch {
    return def;
  }
}

export function useWindowManager() {
  const [layout, setLayout] = useState<WindowLayoutState>(() => loadSavedLayout());
  const [unread, setUnread] = useState<Record<WindowId, number>>({
    map: 0,
    gm: 0,
    npc: 0,
    character: 0,
    journal: 0,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {}
  }, [layout]);

  const bringToFront = useCallback((id: WindowId) => {
    setLayout((prev) => {
      const maxZ = Math.max(...Object.values(prev).map((w) => w.z), 10);
      if (prev[id].z === maxZ && prev[id].open && !prev[id].minimized) return prev;
      return {
        ...prev,
        [id]: { ...prev[id], z: maxZ + 1, open: true, minimized: false },
      };
    });
    setUnread((u) => (u[id] > 0 ? { ...u, [id]: 0 } : u));
  }, []);

  const toggleWindow = useCallback((id: WindowId) => {
    setLayout((prev) => {
      const cur = prev[id];
      const maxZ = Math.max(...Object.values(prev).map((w) => w.z), 10);
      if (!cur.open || cur.minimized) {
        return { ...prev, [id]: { ...cur, open: true, minimized: false, z: maxZ + 1 } };
      }
      return { ...prev, [id]: { ...cur, open: false } };
    });
    setUnread((u) => (u[id] > 0 ? { ...u, [id]: 0 } : u));
  }, []);

  const toggleMinimize = useCallback((id: WindowId) => {
    setLayout((prev) => ({
      ...prev,
      [id]: { ...prev[id], minimized: !prev[id].minimized },
    }));
  }, []);

  const closeWindow = useCallback((id: WindowId) => {
    setLayout((prev) => ({
      ...prev,
      [id]: { ...prev[id], open: false },
    }));
  }, []);

  const moveOrResize = useCallback((id: WindowId, patch: Partial<Pick<WindowRect, "x" | "y" | "w" | "h">>) => {
    setLayout((prev) => ({
      ...prev,
      [id]: clampToViewport({ ...prev[id], ...patch }),
    }));
  }, []);

  const resetLayout = useCallback(() => {
    const def = getDefaultLayout();
    setLayout(def);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(def));
    } catch {}
  }, []);

  const markUnread = useCallback(
    (id: WindowId) => {
      setUnread((u) => {
        if (layout[id].open && !layout[id].minimized) return u;
        return { ...u, [id]: u[id] + 1 };
      });
    },
    [layout]
  );

  return {
    layout,
    unread,
    bringToFront,
    toggleWindow,
    toggleMinimize,
    closeWindow,
    moveOrResize,
    resetLayout,
    markUnread,
  };
}
