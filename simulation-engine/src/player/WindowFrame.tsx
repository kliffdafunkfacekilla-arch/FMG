import React, { useRef } from "react";
import type { WindowId, WindowRect } from "./useWindowManager";

export function WindowFrame({
  id,
  title,
  rect,
  onFocus,
  onMinimize,
  onClose,
  onMoveOrResize,
  headerExtra,
  children,
}: {
  id: WindowId;
  title: string;
  rect: WindowRect;
  onFocus: (id: WindowId) => void;
  onMinimize: (id: WindowId) => void;
  onClose: (id: WindowId) => void;
  onMoveOrResize: (id: WindowId, patch: Partial<Pick<WindowRect, "x" | "y" | "w" | "h">>) => void;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const dragRef = useRef<{
    mode: "drag" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (!rect.open) return null;

  const startDrag = (e: React.PointerEvent, mode: "drag" | "resize") => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    onFocus(id);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.x,
      origY: rect.y,
      origW: rect.w,
      origH: rect.h,
    };

    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = ev.clientX - d.startX;
      const dy = ev.clientY - d.startY;
      if (d.mode === "drag") {
        onMoveOrResize(id, { x: d.origX + dx, y: d.origY + dy });
      } else {
        onMoveOrResize(id, { w: d.origW + dx, h: d.origH + dy });
      }
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      onPointerDown={() => onFocus(id)}
      style={{
        ...wfStyles.frame,
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.minimized ? "auto" : rect.h,
        zIndex: rect.z,
      }}
    >
      <div onPointerDown={(e) => startDrag(e, "drag")} style={wfStyles.titleBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={wfStyles.titleText}>{title}</span>
          {headerExtra}
        </div>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          <button
            onClick={() => onMinimize(id)}
            title={rect.minimized ? "Restore" : "Minimize"}
            style={wfStyles.ctrlBtn}
          >
            {rect.minimized ? "□" : "—"}
          </button>
          <button onClick={() => onClose(id)} title="Close" style={wfStyles.ctrlBtn}>
            ×
          </button>
        </div>
      </div>

      {!rect.minimized && (
        <>
          <div style={wfStyles.body}>{children}</div>
          <div
            onPointerDown={(e) => startDrag(e, "resize")}
            title="Resize"
            style={wfStyles.resizeHandle}
          />
        </>
      )}
    </div>
  );
}

const wfStyles: Record<string, React.CSSProperties> = {
  frame: {
    position: "fixed",
    background: "#0f172a",
    border: "1px solid #334155",
    borderRadius: 8,
    boxShadow: "0 10px 28px rgba(0,0,0,0.55)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  titleBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 10px",
    background: "#111827",
    borderBottom: "1px solid #1e293b",
    cursor: "grab",
    userSelect: "none",
    gap: 8,
  },
  titleText: {
    fontWeight: 800,
    fontSize: 11,
    letterSpacing: 0.4,
    color: "#38bdf8",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  ctrlBtn: {
    background: "#1e293b",
    color: "#cbd5e1",
    border: "1px solid #334155",
    borderRadius: 3,
    width: 20,
    height: 20,
    lineHeight: "16px",
    fontSize: 12,
    cursor: "pointer",
    padding: 0,
    textAlign: "center",
  },
  body: {
    flex: 1,
    overflow: "auto",
    padding: 10,
    minHeight: 0,
  },
  resizeHandle: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 12,
    height: 12,
    cursor: "nwse-resize",
    background:
      "linear-gradient(135deg, transparent 50%, #475569 50%, #475569 65%, transparent 65%, transparent 80%, #64748b 80%)",
  },
};
