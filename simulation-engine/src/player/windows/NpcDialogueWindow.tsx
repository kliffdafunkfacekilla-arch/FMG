import React, { useMemo, useState } from "react";
import type { PlayerCharacter, RegionalScene } from "../types";
import type { SelectedNpcRef } from "./MapWindow";

interface DialogueLine {
  speaker: "YOU" | "NPC";
  text: string;
}

export function NpcDialogueWindow({
  character,
  scene,
  playerRx,
  playerRy,
  selectedNpc,
  onSelectNpc,
  onChronicle,
}: {
  character: PlayerCharacter;
  scene: RegionalScene;
  playerRx: number;
  playerRy: number;
  selectedNpc: SelectedNpcRef | null;
  onSelectNpc: (npc: SelectedNpcRef) => void;
  onChronicle: (entry: string) => void;
}) {
  const [speech, setSpeech] = useState("");
  const [talking, setTalking] = useState(false);
  const [transcripts, setTranscripts] = useState<Record<string, DialogueLine[]>>({});

  const nearbyOptions = useMemo<SelectedNpcRef[]>(() => {
    const out: SelectedNpcRef[] = [];
    for (const p of scene.entities.paragons) {
      out.push({
        key: `paragon:${p.id}`,
        kind: "PARAGON",
        name: p.name,
        role: p.title,
        tags: [],
        detail: `Sitting Paragon (${p.title})`,
      });
    }
    for (const a of scene.entities.agents) {
      out.push({
        key: `agent:${a.id}`,
        kind: "AGENT",
        name: a.speciesName || a.type,
        role: a.category || a.type,
        tags: [],
        detail: `${a.category || a.type} at (${a.rx}, ${a.ry})`,
      });
    }
    return out;
  }, [scene.entities]);

  const activeNpc = selectedNpc || nearbyOptions[0] || null;
  const activeLines = activeNpc ? transcripts[activeNpc.key] || [] : [];

  const sendDialogue = async (topicOrSpeech: string) => {
    if (!activeNpc || talking) return;
    const trimmed = topicOrSpeech.trim();
    if (!trimmed) return;
    setTalking(true);
    try {
      const res = await fetch("/api/dm/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionText: `Speak to ${activeNpc.name}: "${trimmed}"`,
          npcTargetName: activeNpc.name,
          playerId: character.id,
          playerPos: [playerRx, playerRy],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const reply = String(data.dialogue || data.narrativeResponse || "They nod slowly in response.");
      setTranscripts((prev) => ({
        ...prev,
        [activeNpc.key]: [
          ...(prev[activeNpc.key] || []),
          { speaker: "YOU" as const, text: trimmed },
          { speaker: "NPC" as const, text: reply },
        ].slice(-24),
      }));
      onChronicle(`Spoke with ${activeNpc.name}: ${trimmed}`);
      setSpeech("");
    } catch (err: any) {
      setTranscripts((prev) => ({
        ...prev,
        [activeNpc.key]: [
          ...(prev[activeNpc.key] || []),
          { speaker: "NPC" as const, text: `[Error: ${err?.message || "Dialogue failed"}]` },
        ],
      }));
    } finally {
      setTalking(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <select
          value={activeNpc?.key || ""}
          onChange={(e) => {
            const found = nearbyOptions.find((o) => o.key === e.target.value);
            if (found) onSelectNpc(found);
          }}
          style={nStyles.select}
        >
          {nearbyOptions.length === 0 ? (
            <option value="">No nearby NPCs in this cell</option>
          ) : (
            nearbyOptions.map((o) => (
              <option key={o.key} value={o.key}>
                {o.kind === "PARAGON" ? "★ " : "• "}
                {o.name} ({o.role})
              </option>
            ))
          )}
        </select>
      </div>

      {activeNpc && (
        <div style={nStyles.card}>
          <div style={{ fontWeight: 700, color: "#f5d0fe" }}>
            {activeNpc.name} <span style={{ color: "#94a3b8", fontWeight: 400 }}>— {activeNpc.role}</span>
          </div>
          <div style={{ fontSize: 11, color: "#94a3b8" }}>{activeNpc.detail}</div>
          {activeNpc.tags.length > 0 && (
            <div style={{ fontSize: 11, color: "#c084fc", marginTop: 2 }}>{activeNpc.tags.join(" ")}</div>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        {["Rumors & Trouble", "Local Trade & Prices", "Faction Standing", "Offer Help"].map((topic) => (
          <button
            key={topic}
            onClick={() => sendDialogue(topic)}
            disabled={!activeNpc || talking}
            style={nStyles.topicBtn}
          >
            {topic}
          </button>
        ))}
      </div>

      <div style={nStyles.transcript}>
        {!activeNpc ? (
          <div style={{ color: "#64748b", fontSize: 11 }}>Select a Paragon or Agent from the map or dropdown.</div>
        ) : activeLines.length === 0 ? (
          <div style={{ color: "#64748b", fontSize: 11 }}>Start a conversation with {activeNpc.name}...</div>
        ) : (
          activeLines.map((line, idx) => (
            <div key={idx} style={{ marginBottom: 6, fontSize: 12 }}>
              <strong style={{ color: line.speaker === "YOU" ? "#38bdf8" : "#f5d0fe" }}>
                {line.speaker === "YOU" ? "You" : activeNpc.name}:
              </strong>{" "}
              <span style={{ color: "#e2e8f0" }}>{line.text}</span>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendDialogue(speech);
        }}
        style={{ display: "flex", gap: 6 }}
      >
        <input
          value={speech}
          onChange={(e) => setSpeech(e.target.value)}
          disabled={!activeNpc || talking}
          placeholder={activeNpc ? `Say something to ${activeNpc.name}...` : "No NPC selected"}
          style={nStyles.input}
        />
        <button type="submit" disabled={!activeNpc || talking || !speech.trim()} style={nStyles.sendBtn}>
          {talking ? "..." : "Speak"}
        </button>
      </form>
    </div>
  );
}

const nStyles: Record<string, React.CSSProperties> = {
  select: {
    flex: 1,
    background: "#020617",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "5px 8px",
    fontSize: 11,
  },
  card: {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: "6px 8px",
    fontSize: 12,
  },
  topicBtn: {
    background: "#1e293b",
    color: "#cbd5e1",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "3px 7px",
    fontSize: 10,
    cursor: "pointer",
  },
  transcript: {
    flex: 1,
    overflow: "auto",
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: 8,
    minHeight: 110,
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
    background: "#7e22ce",
    color: "#fff",
    border: "1px solid #a855f7",
    borderRadius: 4,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
};
