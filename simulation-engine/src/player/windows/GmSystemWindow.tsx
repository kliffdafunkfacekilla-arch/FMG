import React, { useEffect, useState } from "react";
import type { PlayerCharacter } from "../types";

export interface GmLogEntry {
  id: number;
  command: string;
  systemLog: string;
  narrative: string;
  rollSummary?: string | undefined;
  deltaSummary?: string | undefined;
  alert?: string | undefined;
}

export function GmSystemWindow({
  character,
  playerRx,
  playerRy,
  queuedCommand,
  onClearQueued,
  onAfterAction,
  onChronicle,
}: {
  character: PlayerCharacter;
  playerRx: number;
  playerRy: number;
  queuedCommand: { id: number; text: string } | null;
  onClearQueued: () => void;
  onAfterAction: () => Promise<void>;
  onChronicle: (entry: string) => void;
}) {
  const [input, setInput] = useState("");
  const [acting, setActing] = useState(false);
  const [logs, setLogs] = useState<GmLogEntry[]>([]);

  const executeGmAction = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || acting) return;
    setActing(true);
    try {
      const res = await fetch("/api/dm/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionText: trimmed,
          playerId: character.id,
          playerPos: [playerRx, playerRy],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

      const r = data.rollOutcome;
      const rollSummary = r
        ? `Roll ${r.playerRoll} + ${r.playerStatVal} vs ${r.dcOrDefenderRoll} (${r.hit ? "HIT" : "MISS"}, Δ${r.difference})`
        : undefined;
      const wd = data.worldDelta;
      const deltaSummary =
        wd && (wd.propsDestroyed > 0 || wd.npcsDefeated > 0)
          ? `Props destroyed: ${wd.propsDestroyed}, NPCs defeated: ${wd.npcsDefeated}`
          : undefined;
      const alert = data.foeStackState?.alert || data.playerInjuryState?.status || undefined;

      const entry: GmLogEntry = {
        id: Date.now(),
        command: trimmed,
        systemLog: String(data.systemLog || "Action resolved"),
        narrative: String(data.narrativeResponse || ""),
        rollSummary,
        deltaSummary,
        alert,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 20));
      onChronicle(`${trimmed} → ${entry.systemLog}`);
      setInput("");
      await onAfterAction();
    } catch (err: any) {
      setLogs((prev) => [
        {
          id: Date.now(),
          command: trimmed,
          systemLog: "Error",
          narrative: err?.message || "Failed to execute GM action",
        },
        ...prev,
      ].slice(0, 20));
    } finally {
      setActing(false);
    }
  };

  useEffect(() => {
    if (queuedCommand) {
      executeGmAction(queuedCommand.text);
      onClearQueued();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedCommand?.id]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button onClick={() => executeGmAction("Scout Area")} disabled={acting} style={gStyles.quickBtn}>
          Scout Area
        </button>
        <button onClick={() => executeGmAction("Rest & Tend Wounds")} disabled={acting} style={gStyles.quickBtn}>
          Rest &amp; Tend Wounds
        </button>
        <button onClick={() => executeGmAction("Search Surroundings")} disabled={acting} style={gStyles.quickBtn}>
          Search Surroundings
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeGmAction(input);
        }}
        style={{ display: "flex", gap: 6 }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter BrutalGM command..."
          style={gStyles.input}
        />
        <button type="submit" disabled={acting || !input.trim()} style={gStyles.sendBtn}>
          {acting ? "..." : "Send"}
        </button>
      </form>

      <div style={gStyles.logScroll}>
        {logs.length === 0 ? (
          <div style={{ color: "#64748b", fontSize: 11 }}>
            No GM actions yet. Use a quick action or type a command above.
          </div>
        ) : (
          logs.map((l) => (
            <div key={l.id} style={gStyles.entry}>
              <div style={{ fontSize: 10, color: "#94a3b8" }}>&gt; {l.command}</div>
              <div style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}>{l.systemLog}</div>
              {l.rollSummary && <div style={{ fontSize: 10, color: "#fbbf24" }}>{l.rollSummary}</div>}
              {l.deltaSummary && <div style={{ fontSize: 10, color: "#c084fc" }}>{l.deltaSummary}</div>}
              {l.alert && <div style={{ fontSize: 10, color: "#f87171" }}>Alert: {l.alert}</div>}
              <div style={{ fontSize: 12, color: "#e2e8f0", marginTop: 3 }}>{l.narrative}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const gStyles: Record<string, React.CSSProperties> = {
  quickBtn: {
    background: "#1e293b",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "4px 8px",
    fontSize: 11,
    cursor: "pointer",
  },
  input: {
    flex: 1,
    background: "#020617",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "6px 8px",
    fontSize: 12,
  },
  sendBtn: {
    background: "#2563eb",
    color: "#fff",
    border: "1px solid #3b82f6",
    borderRadius: 4,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
  logScroll: {
    flex: 1,
    overflow: "auto",
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: 8,
    minHeight: 120,
  },
  entry: {
    borderBottom: "1px solid #1e293b",
    paddingBottom: 6,
    marginBottom: 6,
  },
};
