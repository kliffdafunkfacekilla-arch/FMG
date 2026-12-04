import React, { useState } from "react";
import type { RegionalScene } from "../types";

export function JournalWindow({
  scene,
  chronicle,
  onPursueHook,
}: {
  scene: RegionalScene;
  chronicle: Array<{ id: number; text: string }>;
  onPursueHook: (hookQuestion: string) => void;
}) {
  const [tab, setTab] = useState<"THREADS" | "HOOKS" | "RUMORS">("THREADS");
  const { openThreads, proposals } = scene.storyStage;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <button
          onClick={() => setTab("THREADS")}
          style={{ ...jStyles.tab, background: tab === "THREADS" ? "#1e3a8a" : "#1e293b", color: tab === "THREADS" ? "#fff" : "#94a3b8" }}
        >
          Active Threads ({openThreads.length})
        </button>
        <button
          onClick={() => setTab("HOOKS")}
          style={{ ...jStyles.tab, background: tab === "HOOKS" ? "#1e3a8a" : "#1e293b", color: tab === "HOOKS" ? "#fff" : "#94a3b8" }}
        >
          Local Hooks ({proposals.length})
        </button>
        <button
          onClick={() => setTab("RUMORS")}
          style={{ ...jStyles.tab, background: tab === "RUMORS" ? "#1e3a8a" : "#1e293b", color: tab === "RUMORS" ? "#fff" : "#94a3b8" }}
        >
          Rumors &amp; Log ({scene.rumors.length})
        </button>
      </div>

      {tab === "THREADS" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {openThreads.length === 0 ? (
            <div style={{ color: "#64748b", fontSize: 11 }}>No active threads in this region.</div>
          ) : (
            openThreads.map((t) => (
              <div key={t.id} style={jStyles.item}>
                <div style={{ fontWeight: 700, color: "#fbbf24" }}>
                  [Thread #{t.id}] {t.question}
                </div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>{t.stakes}</div>
                {t.clockMax !== undefined && (
                  <div style={{ fontSize: 10, color: "#38bdf8", marginTop: 2 }}>
                    Clock: {t.clock ?? 0} / {t.clockMax}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "HOOKS" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {proposals.length === 0 ? (
            <div style={{ color: "#64748b", fontSize: 11 }}>No local hooks staged for this cell yet.</div>
          ) : (
            proposals.map((p) => (
              <div key={p.id} style={jStyles.item}>
                <div style={{ fontWeight: 700, color: "#c084fc" }}>{p.question}</div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>{p.stakes}</div>
                <button
                  onClick={() => onPursueHook(`Investigate and pursue: ${p.question}`)}
                  style={jStyles.pursueBtn}
                >
                  Pursue Hook
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "RUMORS" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 4 }}>REGIONAL RUMORS</div>
            {scene.rumors.length === 0 ? (
              <div style={{ color: "#64748b", fontSize: 11 }}>No distant rumors heard yet.</div>
            ) : (
              scene.rumors.map((r) => (
                <div key={r.id} style={jStyles.item}>
                  <span style={{ color: "#38bdf8", fontSize: 10 }}>[{r.loreDate || `T${r.tick}`}]</span>{" "}
                  <span>{r.message}</span>
                </div>
              ))
            )}
          </div>

          {chronicle.length > 0 && (
            <div>
              <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 4 }}>SESSION CHRONICLE</div>
              {chronicle.map((c) => (
                <div key={c.id} style={{ fontSize: 11, color: "#cbd5e1", borderBottom: "1px solid #1e293b", padding: "3px 0" }}>
                  • {c.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const jStyles: Record<string, React.CSSProperties> = {
  tab: {
    flex: 1,
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "4px 8px",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
  },
  item: {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: "6px 8px",
    fontSize: 11,
    color: "#e2e8f0",
  },
  pursueBtn: {
    marginTop: 6,
    background: "#0f766e",
    color: "#fff",
    border: "1px solid #14b8a6",
    borderRadius: 4,
    padding: "3px 8px",
    fontSize: 10,
    fontWeight: 700,
    cursor: "pointer",
  },
};
