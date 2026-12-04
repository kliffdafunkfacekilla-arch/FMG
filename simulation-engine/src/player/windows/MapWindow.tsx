import React from "react";
import { RegionalCanvas } from "../RegionalCanvas";
import type { CompassDir, RegionalScene } from "../types";

export interface SelectedNpcRef {
  key: string;
  kind: "PARAGON" | "AGENT";
  name: string;
  role: string;
  faction?: string;
  tags: string[];
  detail: string;
}

export function MapWindow({
  scene,
  playerRx,
  playerRy,
  moving,
  onStepTo,
  onSelectNpc,
  onSelectFacility,
}: {
  scene: RegionalScene;
  playerRx: number;
  playerRy: number;
  moving: boolean;
  onStepTo: (nextRx: number, nextRy: number, dir?: CompassDir) => void;
  onSelectNpc: (npc: SelectedNpcRef) => void;
  onSelectFacility: (label: string) => void;
}) {
  const { atmosphere, entities } = scene;
  const priceEntries = Object.entries(atmosphere.marketPrices || {});

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* Local Atmosphere, Weather & Market Strip */}
      <div style={mStyles.strip}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ color: "#38bdf8", fontWeight: 700 }}>{atmosphere.loreDate}</span>
          <span>{atmosphere.season} • {atmosphere.currentTemp}°C</span>
          <span>Unrest: <strong style={{ color: atmosphere.unrest >= 60 ? "#f87171" : "#e2e8f0" }}>{atmosphere.unrest}</strong></span>
          <span>Crime: <strong>{atmosphere.crimeRate}</strong></span>
        </div>
        {priceEntries.length > 0 && (
          <div style={{ color: "#fbbf24", fontSize: 11 }}>
            {priceEntries.map(([k, v]) => `${k} ${v}g`).join(" | ")}
          </div>
        )}
        {atmosphere.tags.length > 0 && (
          <div style={{ color: "#c084fc", fontSize: 11 }}>
            {atmosphere.tags.join(" ")}
          </div>
        )}
      </div>

      {/* Quick Paragon / Agent Selector Chips */}
      {(entities.paragons.length > 0 || entities.agents.length > 0) && (
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          {entities.paragons.slice(0, 4).map((p) => (
            <button
              key={`p-${p.id}`}
              onClick={() =>
                onSelectNpc({
                  key: `paragon:${p.id}`,
                  kind: "PARAGON",
                  name: p.name,
                  role: p.title,
                  tags: [],
                  detail: `Sitting Paragon (${p.title}) in Cell #${scene.cellId}`,
                })
              }
              style={mStyles.paragonChip}
            >
              ★ {p.name}
            </button>
          ))}
          {entities.agents.slice(0, 5).map((a) => (
            <button
              key={`a-${a.id}`}
              onClick={() =>
                onSelectNpc({
                  key: `agent:${a.id}`,
                  kind: "AGENT",
                  name: a.speciesName || a.type,
                  role: a.category || a.type,
                  tags: [],
                  detail: `${a.category || a.type} at (${a.rx}, ${a.ry})`,
                })
              }
              style={mStyles.agentChip}
            >
              • {a.speciesName || a.type}
            </button>
          ))}
        </div>
      )}

      <RegionalCanvas
        scene={scene}
        playerRx={playerRx}
        playerRy={playerRy}
        moving={moving}
        onStepTo={onStepTo}
        onSelectEntity={(ent) => {
          if (ent.kind === "PARAGON" || ent.kind === "AGENT") {
            onSelectNpc({
              key: `${ent.kind.toLowerCase()}:${ent.label}`,
              kind: ent.kind,
              name: ent.label,
              role: ent.kind,
              tags: [],
              detail: ent.detail,
            });
          } else {
            onSelectFacility(ent.label);
          }
        }}
      />
    </div>
  );
}

const mStyles: Record<string, React.CSSProperties> = {
  strip: {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: "6px 8px",
    fontSize: 11,
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  paragonChip: {
    background: "#2e1065",
    color: "#f5d0fe",
    border: "1px solid #a855f7",
    borderRadius: 4,
    padding: "2px 7px",
    fontSize: 11,
    cursor: "pointer",
  },
  agentChip: {
    background: "#1e293b",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "2px 7px",
    fontSize: 11,
    cursor: "pointer",
  },
};
