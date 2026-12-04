import React, { useCallback, useEffect, useRef, useState } from "react";
import { WindowFrame } from "./WindowFrame";
import { useWindowManager, type WindowId } from "./useWindowManager";
import { MapWindow, type SelectedNpcRef } from "./windows/MapWindow";
import { GmSystemWindow } from "./windows/GmSystemWindow";
import { NpcDialogueWindow } from "./windows/NpcDialogueWindow";
import { CharacterWindow } from "./windows/CharacterWindow";
import { JournalWindow } from "./windows/JournalWindow";
import type {
  CompassDir,
  PlayerCharacter,
  RegionalScene,
  SaveSlotSummary,
  StartingBurgOption,
} from "./types";

type Stage = "ROSTER_AND_CREATE" | "CAMPAIGN_ENTRY" | "WORLD_VIEW";

const WINDOW_LABELS: Array<{ id: WindowId; label: string }> = [
  { id: "map", label: "Map" },
  { id: "gm", label: "BrutalGM" },
  { id: "npc", label: "Dialogue" },
  { id: "character", label: "Character" },
  { id: "journal", label: "Journal" },
];

export function PlayerApp() {
  const [stage, setStage] = useState<Stage>("ROSTER_AND_CREATE");
  const [saves, setSaves] = useState<SaveSlotSummary[]>([]);
  const [startingBurgs, setStartingBurgs] = useState<StartingBurgOption[]>([]);
  const [options, setOptions] = useState<{
    kingdoms: string[];
    lineages: string[];
    institutions: string[];
    powerNullTracks: string[];
  }>({
    kingdoms: ["Mammal", "Avian", "Reptile", "Insect", "Aquatic"],
    lineages: ["Ursine", "Corvid", "Vulpes", "Lupine"],
    institutions: ["Mass", "Thermal", "Kinetic", "Null"],
    powerNullTracks: ["Null Track", "Mass Track", "Flux Track"],
  });

  // Creator form state
  const [charName, setCharName] = useState("Vaelen Ash-Strider");
  const [kingdom, setKingdom] = useState("Mammal");
  const [lineage, setLineage] = useState("Ursine");
  const [species, setSpecies] = useState("Bear-Folk");
  const [resonance, setResonance] = useState<"NULL" | "ATTUNED">("NULL");
  const [institution, setInstitution] = useState("Null");
  const [startCellId, setStartCellId] = useState<number>(30627);
  const [rolledPreview, setRolledPreview] = useState<any>(null);

  const [character, setCharacter] = useState<PlayerCharacter | null>(null);
  const [scene, setScene] = useState<RegionalScene | null>(null);
  const [playerRx, setPlayerRx] = useState(50);
  const [playerRy, setPlayerRy] = useState(50);
  const [selectedNpc, setSelectedNpc] = useState<SelectedNpcRef | null>(null);
  const [queuedGmCmd, setQueuedGmCmd] = useState<{ id: number; text: string } | null>(null);
  const [chronicle, setChronicle] = useState<Array<{ id: number; text: string }>>([]);

  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sceneCache = useRef<Map<number, RegionalScene>>(new Map());

  const wm = useWindowManager();

  const appendChronicle = useCallback(
    (text: string) => {
      setChronicle((prev) => [{ id: Date.now() + Math.random(), text }, ...prev].slice(0, 30));
      wm.markUnread("journal");
    },
    [wm]
  );

  const loadRosterData = useCallback(async () => {
    try {
      const [savesRes, burgsRes, optRes] = await Promise.all([
        fetch("/api/dm/saves"),
        fetch("/api/dm/starting_burgs"),
        fetch("/api/dm/character/options"),
      ]);
      if (savesRes.ok) {
        const d = await savesRes.json();
        setSaves(Array.isArray(d.saves) ? d.saves : []);
      }
      if (burgsRes.ok) {
        const d = await burgsRes.json();
        if (Array.isArray(d.burgs) && d.burgs.length > 0) {
          setStartingBurgs(d.burgs);
          setStartCellId(Number(d.burgs[0].cell_id) || 30627);
        }
      }
      if (optRes.ok) {
        const d = await optRes.json();
        setOptions((prev) => ({
          kingdoms: Array.isArray(d.kingdoms) ? d.kingdoms : prev.kingdoms,
          lineages: Array.isArray(d.lineages) ? d.lineages : prev.lineages,
          institutions: Array.isArray(d.institutions) ? d.institutions : prev.institutions,
          powerNullTracks: Array.isArray(d.powerNullTracks) ? d.powerNullTracks : prev.powerNullTracks,
        }));
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load character roster");
    }
  }, []);

  useEffect(() => {
    loadRosterData();
  }, [loadRosterData]);

  const rollPreview = async () => {
    setError(null);
    try {
      const res = await fetch("/api/dm/character/roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: charName,
          kingdom,
          lineage,
          species,
          institution: resonance === "NULL" ? "Null" : institution,
          powerNullTrack: resonance === "NULL" ? "Null Track" : `${institution} Track`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setRolledPreview(data);
    } catch (err: any) {
      setError(err?.message || "Roll failed");
    }
  };

  const enterCampaignCell = async (charObj: PlayerCharacter, cellId: number, rx = 50, ry = 50) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/regional/scene/${cellId}?rx=${rx}&ry=${ry}&playerId=${charObj.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      sceneCache.current.set(cellId, data);
      setCharacter(charObj);
      setScene(data);
      setPlayerRx(rx);
      setPlayerRy(ry);
      setSelectedNpc(null);
      setStage("CAMPAIGN_ENTRY");
    } catch (err: any) {
      setError(err?.message || "Failed to load regional scene");
    } finally {
      setBusy(false);
    }
  };

  const createAndEnter = async () => {
    setBusy(true);
    setError(null);
    try {
      const base = rolledPreview || {};
      const createRes = await fetch("/api/dm/character/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...base,
          name: charName,
          kingdom,
          lineage,
          species,
          institution: resonance === "NULL" ? "Null" : institution,
          powerNullTrack: resonance === "NULL" ? "Null Track" : `${institution} Track`,
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok) throw new Error(created?.error || `HTTP ${createRes.status}`);
      const charObj: PlayerCharacter = created.character;

      await fetch("/api/dm/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotName: `${charObj.name} (Start)`,
          characterData: charObj,
          worldPos: { cellId: startCellId, rx: 50, ry: 50, z: 0 },
          storyState: {},
        }),
      });

      await enterCampaignCell(charObj, startCellId, 50, 50);
    } catch (err: any) {
      setError(err?.message || "Character creation failed");
      setBusy(false);
    }
  };

  const loadSaveSlot = async (slot: SaveSlotSummary) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dm/load/${slot.id}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const wp = data.worldPos || slot.world_pos || {};
      const cellId = Number(wp.cellId) || 30627;
      const rx = Number.isFinite(Number(wp.rx)) ? Number(wp.rx) : 50;
      const ry = Number.isFinite(Number(wp.ry)) ? Number(wp.ry) : 50;
      await enterCampaignCell(data.character, cellId, rx, ry);
    } catch (err: any) {
      setError(err?.message || "Failed to load save");
      setBusy(false);
    }
  };

  const deleteSaveSlot = async (id: number) => {
    try {
      await fetch(`/api/dm/saves/${id}`, { method: "DELETE" });
      await loadRosterData();
    } catch {}
  };

  const handleStepTo = useCallback(
    async (nextRx: number, nextRy: number, explicitDir?: CompassDir) => {
      if (!scene || !character || moving) return;
      if (!explicitDir && nextRx >= 0 && nextRx < 100 && nextRy >= 0 && nextRy < 100) {
        setPlayerRx(nextRx);
        setPlayerRy(nextRy);
        return;
      }
      setMoving(true);
      setError(null);
      try {
        const res = await fetch("/api/regional/move", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cellId: scene.cellId,
            rx: nextRx,
            ry: nextRy,
            dir: explicitDir,
            playerId: character.id,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        if (data.scene) {
          sceneCache.current.set(data.cellId, data.scene);
          setScene(data.scene);
        }
        setPlayerRx(Number(data.rx) || 0);
        setPlayerRy(Number(data.ry) || 0);
        setSelectedNpc(null);
        appendChronicle(`Crossed ${data.dir || ""} border into Cell #${data.cellId}`);
      } catch (err: any) {
        setError(err?.message || "Border crossing failed");
      } finally {
        setMoving(false);
      }
    },
    [scene, character, moving, appendChronicle]
  );

  const handleSaveGame = async () => {
    if (!character || !scene) return;
    setSaving(true);
    try {
      await fetch("/api/dm/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotName: `${character.name} — Cell #${scene.cellId}`,
          characterData: character,
          worldPos: { cellId: scene.cellId, rx: playerRx, ry: playerRy, z: 0 },
          storyState: {},
        }),
      });
      appendChronicle(`Saved game in Cell #${scene.cellId} (${playerRx}, ${playerRy})`);
    } finally {
      setSaving(false);
    }
  };

  const refreshPlayer = async () => {
    const pRes = await fetch("/api/dm/player");
    if (pRes.ok) setCharacter(await pRes.json());
  };

  const queueGmAction = (text: string) => {
    setQueuedGmCmd({ id: Date.now(), text });
    wm.bringToFront("gm");
  };

  return (
    <div style={pStyles.root}>
      {/* Compact Top Workspace Bar */}
      <div style={pStyles.topBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 14, color: "#f8fafc" }}>OSTRAKA</strong>
          {stage === "WORLD_VIEW" && character && scene && (
            <>
              <span style={pStyles.badge}>
                <strong>{character.name}</strong> • HP <span style={{ color: "#4ade80" }}>{character.current_hp}/{character.max_hp}</span> • Comp{" "}
                <span style={{ color: "#38bdf8" }}>{character.composure}/{character.max_composure}</span> •{" "}
                <span style={{ color: "#fbbf24" }}>{character.gold}g</span>
              </span>
              <span style={pStyles.badge}>
                Cell #{scene.cellId} ({scene.atmosphere.biome}) • <span style={{ color: "#38bdf8" }}>{scene.atmosphere.loreDate}</span>
              </span>
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {stage === "WORLD_VIEW" && (
            <>
              {WINDOW_LABELS.map((w) => {
                const isOpen = wm.layout[w.id].open && !wm.layout[w.id].minimized;
                const badge = wm.unread[w.id];
                return (
                  <button
                    key={w.id}
                    onClick={() => wm.toggleWindow(w.id)}
                    style={{
                      ...pStyles.winPill,
                      background: isOpen ? "#1e3a8a" : "#1e293b",
                      borderColor: isOpen ? "#3b82f6" : "#334155",
                      color: isOpen ? "#fff" : "#94a3b8",
                    }}
                  >
                    {w.label}
                    {badge > 0 && <span style={pStyles.unreadDot}>{badge}</span>}
                  </button>
                );
              })}
              <button onClick={handleSaveGame} disabled={saving} style={pStyles.btnSec}>
                {saving ? "Saving..." : "Save Game"}
              </button>
              <button onClick={wm.resetLayout} style={pStyles.btnSec}>
                Reset Layout
              </button>
              <button
                onClick={() => {
                  loadRosterData();
                  setStage("ROSTER_AND_CREATE");
                }}
                style={pStyles.btnSec}
              >
                Switch Character
              </button>
            </>
          )}
          <a href="/" style={{ color: "#94a3b8", fontSize: 11, textDecoration: "none", marginLeft: 4 }}>
            Diagnostics
          </a>
        </div>
      </div>

      {error && <div style={pStyles.errBanner}>{error}</div>}

      {stage === "ROSTER_AND_CREATE" && (
        <div style={pStyles.twoCol}>
          {/* Roster & Saves */}
          <div style={pStyles.card}>
            <h3 style={pStyles.h3}>SAVED CAMPAIGNS &amp; ROSTER</h3>
            {saves.length === 0 ? (
              <div style={{ color: "#64748b", fontSize: 12 }}>No saved campaigns yet. Create a character on the right.</div>
            ) : (
              saves.map((s) => (
                <div key={s.id} style={pStyles.saveRow}>
                  <div>
                    <div style={{ fontWeight: 700, color: "#f8fafc" }}>{s.player_name || s.slot_name}</div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>
                      {s.slot_name} • Cell #{s.world_pos?.cellId ?? 30627} • HP {s.player_hp}/{s.player_max_hp} • {s.player_gold}g
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => loadSaveSlot(s)} disabled={busy} style={pStyles.btnPri}>
                      Enter World
                    </button>
                    <button onClick={() => deleteSaveSlot(s.id)} style={pStyles.btnSec}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Character Creator */}
          <div style={pStyles.card}>
            <h3 style={pStyles.h3}>CREATE NEW ADVENTURER</h3>
            <div style={pStyles.formGrid}>
              <label style={pStyles.label}>
                Name
                <input value={charName} onChange={(e) => setCharName(e.target.value)} style={pStyles.input} />
              </label>
              <label style={pStyles.label}>
                Kingdom
                <select value={kingdom} onChange={(e) => setKingdom(e.target.value)} style={pStyles.input}>
                  {options.kingdoms.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </label>
              <label style={pStyles.label}>
                Lineage / Ancestry
                <select value={lineage} onChange={(e) => setLineage(e.target.value)} style={pStyles.input}>
                  {options.lineages.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
              <label style={pStyles.label}>
                Species
                <input value={species} onChange={(e) => setSpecies(e.target.value)} style={pStyles.input} />
              </label>
              <label style={pStyles.label}>
                Resonance
                <select value={resonance} onChange={(e) => setResonance(e.target.value as "NULL" | "ATTUNED")} style={pStyles.input}>
                  <option value="NULL">True Null (Chaos-Resistant)</option>
                  <option value="ATTUNED">Sparkborn Attuned</option>
                </select>
              </label>
              {resonance === "ATTUNED" && (
                <label style={pStyles.label}>
                  Institution
                  <select value={institution} onChange={(e) => setInstitution(e.target.value)} style={pStyles.input}>
                    {options.institutions.map((i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </label>
              )}
              <label style={{ ...pStyles.label, gridColumn: "1 / -1" }}>
                Starting Burg / Region
                <select value={startCellId} onChange={(e) => setStartCellId(Number(e.target.value))} style={pStyles.input}>
                  {startingBurgs.length === 0 ? (
                    <option value={30627}>Excelsis Citadel (Cell #30627)</option>
                  ) : (
                    startingBurgs.map((b) => (
                      <option key={b.burg_id} value={b.cell_id}>
                        {b.name} — {b.faction_name} (Tier {b.urban_tier}, Pop {b.pop.toLocaleString()})
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            {rolledPreview && (
              <div style={pStyles.previewBox}>
                <div>
                  <strong>Gear:</strong> {rolledPreview.equippedWeapon} | {rolledPreview.equippedArmor}
                </div>
                <div>
                  <strong>Stats:</strong> MGT {rolledPreview.might} END {rolledPreview.endurance} FIN {rolledPreview.finesse} REF {rolledPreview.reflex} VIT {rolledPreview.vitality} WIL {rolledPreview.willpower}
                </div>
                {Array.isArray(rolledPreview.passiveTraits) && (
                  <div style={{ color: "#c084fc" }}>Traits: {rolledPreview.passiveTraits.join(", ")}</div>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={rollPreview} style={pStyles.btnSec}>Roll Stats &amp; Gear</button>
              <button onClick={createAndEnter} disabled={busy || !charName.trim()} style={pStyles.btnPri}>
                {busy ? "Entering..." : "Create & Enter World"}
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === "CAMPAIGN_ENTRY" && scene && character && (
        <div style={{ ...pStyles.card, maxWidth: 640, margin: "24px auto" }}>
          <h3 style={pStyles.h3}>ARRIVAL BRIEFING — CELL #{scene.cellId}</h3>
          <div style={{ fontSize: 13, marginBottom: 8 }}>
            <strong>{character.name}</strong> arrives in <strong>{scene.atmosphere.biome}</strong> on{" "}
            <span style={{ color: "#38bdf8" }}>{scene.atmosphere.loreDate}</span> ({scene.atmosphere.season}, {scene.atmosphere.currentTemp}°C).
          </div>
          {scene.atmosphere.tags.length > 0 && (
            <div style={{ fontSize: 12, color: "#c084fc", marginBottom: 8 }}>
              Active Conditions: {scene.atmosphere.tags.join(" ")}
            </div>
          )}
          {scene.rumors.length > 0 && (
            <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>
              <div style={{ fontWeight: 700, color: "#cbd5e1", marginBottom: 4 }}>Regional Rumors:</div>
              {scene.rumors.slice(0, 3).map((r) => (
                <div key={r.id}>• {r.message}</div>
              ))}
            </div>
          )}
          <button onClick={() => setStage("WORLD_VIEW")} style={pStyles.btnPri}>
            Enter Regional Workspace
          </button>
        </div>
      )}

      {stage === "WORLD_VIEW" && scene && character && (
        <div style={{ position: "relative", flex: 1 }}>
          <WindowFrame
            id="map"
            title={`REGIONAL MAP — CELL #${scene.cellId}`}
            rect={wm.layout.map}
            onFocus={wm.bringToFront}
            onMinimize={wm.toggleMinimize}
            onClose={wm.closeWindow}
            onMoveOrResize={wm.moveOrResize}
          >
            <MapWindow
              scene={scene}
              playerRx={playerRx}
              playerRy={playerRy}
              moving={moving}
              onStepTo={handleStepTo}
              onSelectNpc={(npc) => {
                setSelectedNpc(npc);
                wm.bringToFront("npc");
              }}
              onSelectFacility={(label) => queueGmAction(`Inspect ${label}`)}
            />
          </WindowFrame>

          <WindowFrame
            id="gm"
            title="BRUTAL GM & SYSTEM"
            rect={wm.layout.gm}
            onFocus={wm.bringToFront}
            onMinimize={wm.toggleMinimize}
            onClose={wm.closeWindow}
            onMoveOrResize={wm.moveOrResize}
          >
            <GmSystemWindow
              character={character}
              playerRx={playerRx}
              playerRy={playerRy}
              queuedCommand={queuedGmCmd}
              onClearQueued={() => setQueuedGmCmd(null)}
              onAfterAction={refreshPlayer}
              onChronicle={appendChronicle}
            />
          </WindowFrame>

          <WindowFrame
            id="npc"
            title="NPC DIALOGUE"
            rect={wm.layout.npc}
            onFocus={wm.bringToFront}
            onMinimize={wm.toggleMinimize}
            onClose={wm.closeWindow}
            onMoveOrResize={wm.moveOrResize}
          >
            <NpcDialogueWindow
              character={character}
              scene={scene}
              playerRx={playerRx}
              playerRy={playerRy}
              selectedNpc={selectedNpc}
              onSelectNpc={setSelectedNpc}
              onChronicle={appendChronicle}
            />
          </WindowFrame>

          <WindowFrame
            id="character"
            title="CHARACTER & GEAR"
            rect={wm.layout.character}
            onFocus={wm.bringToFront}
            onMinimize={wm.toggleMinimize}
            onClose={wm.closeWindow}
            onMoveOrResize={wm.moveOrResize}
          >
            <CharacterWindow
              character={character}
              scene={scene}
              onUseOrEquipItem={(label, verb) => queueGmAction(`${verb} ${label}`)}
            />
          </WindowFrame>

          <WindowFrame
            id="journal"
            title="JOURNAL, HOOKS & RUMORS"
            rect={wm.layout.journal}
            onFocus={wm.bringToFront}
            onMinimize={wm.toggleMinimize}
            onClose={wm.closeWindow}
            onMoveOrResize={wm.moveOrResize}
          >
            <JournalWindow
              scene={scene}
              chronicle={chronicle}
              onPursueHook={(q) => queueGmAction(q)}
            />
          </WindowFrame>
        </div>
      )}
    </div>
  );
}

const pStyles: Record<string, React.CSSProperties> = {
  root: {
    minHeight: "100vh",
    background: "#070b12",
    color: "#e2e8f0",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: 12,
    padding: 8,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: 8,
    padding: "6px 10px",
    flexWrap: "wrap",
    gap: 8,
    zIndex: 100,
  },
  badge: {
    background: "#111827",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "3px 8px",
    fontSize: 11,
  },
  winPill: {
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "3px 8px",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  unreadDot: {
    background: "#ef4444",
    color: "#fff",
    borderRadius: 8,
    padding: "0 5px",
    fontSize: 10,
  },
  errBanner: {
    background: "#7f1d1d",
    border: "1px solid #ef4444",
    color: "#fecaca",
    borderRadius: 6,
    padding: "8px 12px",
    zIndex: 100,
  },
  twoCol: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
    gap: 14,
    padding: 6,
  },
  card: {
    background: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: 8,
    padding: 14,
  },
  h3: {
    margin: "0 0 10px 0",
    fontSize: 13,
    color: "#38bdf8",
  },
  saveRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #1e293b",
    padding: "8px 0",
    gap: 8,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8,
  },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: 11,
    color: "#94a3b8",
  },
  input: {
    background: "#020617",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "6px 8px",
    fontSize: 12,
  },
  previewBox: {
    marginTop: 10,
    background: "#020617",
    border: "1px solid #334155",
    borderRadius: 6,
    padding: 8,
    fontSize: 11,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  btnPri: {
    background: "#2563eb",
    color: "#fff",
    border: "1px solid #3b82f6",
    borderRadius: 4,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnSec: {
    background: "#1e293b",
    color: "#cbd5e1",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "4px 9px",
    fontSize: 11,
    cursor: "pointer",
  },
};
