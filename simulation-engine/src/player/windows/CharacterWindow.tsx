import React, { useState } from "react";
import type { PlayerCharacter, RegionalScene } from "../types";

export function CharacterWindow({
  character,
  scene,
  onUseOrEquipItem,
}: {
  character: PlayerCharacter;
  scene: RegionalScene;
  onUseOrEquipItem: (itemLabel: string, verb: "Equip" | "Use") => void;
}) {
  const [tab, setTab] = useState<"SHEET" | "INVENTORY">("SHEET");

  const hpPct = Math.max(0, Math.min(100, (character.current_hp / Math.max(1, character.max_hp)) * 100));
  const compPct = Math.max(0, Math.min(100, (character.composure / Math.max(1, character.max_composure)) * 100));

  const attrs = [
    ["MGT", character.might],
    ["END", character.endurance],
    ["FIN", character.finesse],
    ["REF", character.reflex],
    ["VIT", character.vitality],
    ["FRT", character.fortitude],
    ["KNW", character.knowledge],
    ["LOG", character.logic],
    ["AWR", character.awareness],
    ["INT", character.intuition],
    ["CHM", character.charm],
    ["WIL", character.willpower],
  ] as const;

  const inventory = Array.isArray(character.inventory) ? character.inventory : [];
  const traits = Array.isArray(character.passive_traits) ? character.passive_traits : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <button
          onClick={() => setTab("SHEET")}
          style={{ ...cwStyles.tab, background: tab === "SHEET" ? "#1e3a8a" : "#1e293b", color: tab === "SHEET" ? "#fff" : "#94a3b8" }}
        >
          Character Sheet
        </button>
        <button
          onClick={() => setTab("INVENTORY")}
          style={{ ...cwStyles.tab, background: tab === "INVENTORY" ? "#1e3a8a" : "#1e293b", color: tab === "INVENTORY" ? "#fff" : "#94a3b8" }}
        >
          Inventory &amp; Gear ({inventory.length})
        </button>
      </div>

      {tab === "SHEET" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={cwStyles.card}>
            <div style={{ fontWeight: 700, color: "#f8fafc" }}>
              {character.name} <span style={{ color: "#94a3b8", fontWeight: 400 }}>Lv {character.level ?? 1} {character.species}</span>
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>
              {character.kingdom} / {character.lineage} • {character.power_null_track || "Null Track"}
            </div>
            <div style={{ fontSize: 11, color: "#fbbf24", marginTop: 3 }}>
              Purse: <strong>{character.gold}g</strong> | XP: <strong>{character.xp ?? 0}</strong> | Chaos Exposure:{" "}
              <strong>{scene.atmosphere.tags.some((t) => t.includes("Chaos")) ? "Elevated" : "Low"}</strong>
            </div>
          </div>

          <div style={cwStyles.card}>
            <div style={cwStyles.barLabel}>
              <span>HP</span>
              <span>{character.current_hp} / {character.max_hp}</span>
            </div>
            <div style={cwStyles.barBg}>
              <div style={{ ...cwStyles.barFill, width: `${hpPct}%`, background: "#22c55e" }} />
            </div>

            <div style={{ ...cwStyles.barLabel, marginTop: 6 }}>
              <span>Composure</span>
              <span>{character.composure} / {character.max_composure}</span>
            </div>
            <div style={cwStyles.barBg}>
              <div style={{ ...cwStyles.barFill, width: `${compPct}%`, background: "#38bdf8" }} />
            </div>
          </div>

          <div style={cwStyles.attrGrid}>
            {attrs.map(([k, v]) => (
              <div key={k} style={cwStyles.attrCell}>
                <span style={{ color: "#94a3b8", fontSize: 10 }}>{k}</span>
                <strong style={{ color: "#f8fafc", fontSize: 13 }}>{v}</strong>
              </div>
            ))}
          </div>

          {traits.length > 0 && (
            <div style={cwStyles.card}>
              <div style={{ color: "#94a3b8", fontSize: 10, marginBottom: 3 }}>ACTIVE TRAITS &amp; TAGS</div>
              <div style={{ color: "#c084fc", fontSize: 11 }}>{traits.join(", ")}</div>
            </div>
          )}
        </div>
      )}

      {tab === "INVENTORY" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={cwStyles.card}>
            <div style={{ color: "#94a3b8", fontSize: 10, marginBottom: 4 }}>EQUIPPED SLOTS</div>
            <div>Weapon: <strong style={{ color: "#f8fafc" }}>{character.equipped_weapon || "None"}</strong></div>
            <div>Armor: <strong style={{ color: "#f8fafc" }}>{character.equipped_armor || "None"}</strong></div>
            <div>Gold Purse: <strong style={{ color: "#fbbf24" }}>{character.gold}g</strong></div>
          </div>

          <div style={cwStyles.card}>
            <div style={{ color: "#94a3b8", fontSize: 10, marginBottom: 6 }}>PACK &amp; SUPPLIES</div>
            {inventory.length === 0 ? (
              <div style={{ color: "#64748b", fontSize: 11 }}>Inventory is empty.</div>
            ) : (
              inventory.map((it, idx) => {
                const label = typeof it === "string" ? it : it?.name || `Item #${idx + 1}`;
                return (
                  <div key={idx} style={cwStyles.invRow}>
                    <span style={{ color: "#e2e8f0" }}>{label}</span>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button onClick={() => onUseOrEquipItem(label, "Equip")} style={cwStyles.smBtn}>Equip</button>
                      <button onClick={() => onUseOrEquipItem(label, "Use")} style={cwStyles.smBtn}>Use</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const cwStyles: Record<string, React.CSSProperties> = {
  tab: {
    flex: 1,
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "5px 8px",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
  },
  card: {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 6,
    padding: 8,
    fontSize: 12,
  },
  barLabel: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 11,
    color: "#cbd5e1",
    marginBottom: 2,
  },
  barBg: {
    height: 8,
    background: "#1e293b",
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 4,
  },
  attrGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: 6,
  },
  attrCell: {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: 4,
    padding: "4px 6px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  invRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #1e293b",
    padding: "4px 0",
    fontSize: 11,
  },
  smBtn: {
    background: "#1e293b",
    color: "#cbd5e1",
    border: "1px solid #334155",
    borderRadius: 3,
    padding: "2px 6px",
    fontSize: 10,
    cursor: "pointer",
  },
};
