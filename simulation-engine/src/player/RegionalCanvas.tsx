import React, { useEffect, useMemo, useRef } from "react";
import type { CompassDir, RegionalNeighborPortal, RegionalScene } from "./types";

const TILE_PAD = 12; // Ring-1 neighbor edge strip width in tiles
const GRID_W = 100;
const GRID_H = 100;
const CANVAS_TILES = GRID_W + TILE_PAD * 2; // 124x124 rendered tile space
const PIXEL_SIZE = 620; // 5px per tile

function groundColor(code: number, biome: number): string {
  if (code === 3) return "#1d4ed8"; // Water / River
  if (code === 4) return "#94a3b8"; // Burg settlement stone
  if (code === 5) return "#a8a29e"; // Road
  if (code === 6) return "#78716c"; // Rustic trail
  if (code === 7) return "#c084fc"; // Chaos / Shrine
  if (code === 8) return "#475569"; // Crags
  if (code === 9) return "#ca8a04"; // Farmstead / Cropland
  if (code === 10) return "#166534"; // Logging camp
  if (code === 11) return "#64748b"; // Mine / Quarry
  if (code === 12) return "#cbd5e1"; // Watchtower
  if (code === 2) return "#14532d"; // Forest
  if (code === 1) return "#15803d"; // Light woods
  // Open ground tinted lightly by biome
  if (biome === 1 || biome === 2) return "#d97706"; // Desert / Savanna
  if (biome === 10 || biome === 11) return "#cbd5e1"; // Tundra / Glacier
  if (biome === 12) return "#365314"; // Wetland
  if (biome === 14) return "#581c87"; // Chaos
  return "#1e5128";
}

function agentColor(category?: string, type?: string): string {
  const c = String(category || type || "").toUpperCase();
  if (c.includes("WARDEN")) return "#38bdf8";
  if (c.includes("OUTLAW") || c.includes("CRIMINAL") || c.includes("BANDIT")) return "#ef4444";
  if (c.includes("MERCHANT") || c.includes("CARAVAN")) return "#fbbf24";
  if (c.includes("GUARD") || c.includes("PATROL")) return "#60a5fa";
  return "#a3e635";
}

export function RegionalCanvas({
  scene,
  playerRx,
  playerRy,
  moving,
  onStepTo,
  onSelectEntity,
}: {
  scene: RegionalScene;
  playerRx: number;
  playerRy: number;
  moving: boolean;
  onStepTo: (nextRx: number, nextRy: number, dir?: CompassDir) => void;
  onSelectEntity: (ent: { kind: "PARAGON" | "AGENT" | "FACILITY"; label: string; detail: string }) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const neighborByDir = useMemo(() => {
    const map = new Map<CompassDir, RegionalNeighborPortal>();
    for (const n of scene.neighbors) map.set(n.dir, n);
    return map;
  }, [scene.neighbors]);

  // Keyboard WASD / Arrow movement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (moving) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") dy = -1;
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") dy = 1;
      else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") dx = -1;
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") dx = 1;
      else return;
      e.preventDefault();
      onStepTo(playerRx + dx, playerRy + dy);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playerRx, playerRy, moving, onStepTo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const tilePx = PIXEL_SIZE / CANVAS_TILES;
    ctx.fillStyle = "#05080f";
    ctx.fillRect(0, 0, PIXEL_SIZE, PIXEL_SIZE);

    // 1. Draw Ring-1 neighbor 12-tile edge strips around the 100x100 border
    const drawStrip = (nb: RegionalNeighborPortal | undefined, ox: number, oy: number) => {
      if (!nb?.edgeStrip) return;
      const { width, height, ground, biome } = nb.edgeStrip;
      ctx.globalAlpha = 0.55;
      for (let sy = 0; sy < height; sy++) {
        for (let sx = 0; sx < width; sx++) {
          const i = sy * width + sx;
          ctx.fillStyle = groundColor(ground[i] ?? 0, biome[i] ?? 4);
          ctx.fillRect((ox + sx) * tilePx, (oy + sy) * tilePx, Math.ceil(tilePx), Math.ceil(tilePx));
        }
      }
      ctx.globalAlpha = 1;
    };

    drawStrip(neighborByDir.get("N"), TILE_PAD, 0);
    drawStrip(neighborByDir.get("S"), TILE_PAD, TILE_PAD + GRID_H);
    drawStrip(neighborByDir.get("W"), 0, TILE_PAD);
    drawStrip(neighborByDir.get("E"), TILE_PAD + GRID_W, TILE_PAD);
    drawStrip(neighborByDir.get("NW"), 0, 0);
    drawStrip(neighborByDir.get("NE"), TILE_PAD + GRID_W, 0);
    drawStrip(neighborByDir.get("SW"), 0, TILE_PAD + GRID_H);
    drawStrip(neighborByDir.get("SE"), TILE_PAD + GRID_W, TILE_PAD + GRID_H);

    // 2. Draw Ring-0 active 100x100 ground & infra
    const { mapData, biomeMap, infraMap, facilities } = scene.terrain;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const idx = y * GRID_W + x;
        const g = mapData[idx] ?? 0;
        const b = biomeMap[idx] ?? 4;
        ctx.fillStyle = groundColor(g, b);
        ctx.fillRect((TILE_PAD + x) * tilePx, (TILE_PAD + y) * tilePx, Math.ceil(tilePx), Math.ceil(tilePx));
        if ((infraMap[idx] ?? 0) === 64) {
          ctx.fillStyle = "#d97706"; // Bridge highlight
          ctx.fillRect((TILE_PAD + x) * tilePx, (TILE_PAD + y) * tilePx, Math.ceil(tilePx), Math.ceil(tilePx));
        }
      }
    }

    // Active border outline
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(TILE_PAD * tilePx, TILE_PAD * tilePx, GRID_W * tilePx, GRID_H * tilePx);

    // 3. Draw Facilities
    for (const fac of facilities) {
      const px = (TILE_PAD + fac.rx + 0.5) * tilePx;
      const py = (TILE_PAD + fac.ry + 0.5) * tilePx;
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }

    // 4. Draw Agents
    for (const a of scene.entities.agents) {
      const px = (TILE_PAD + a.rx + 0.5) * tilePx;
      const py = (TILE_PAD + a.ry + 0.5) * tilePx;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = agentColor(a.category, a.type);
      ctx.fill();
    }

    // 5. Draw Sitting Paragons near center plaza
    scene.entities.paragons.forEach((p, idx) => {
      const px = (TILE_PAD + 48 + (idx % 4) * 2) * tilePx;
      const py = (TILE_PAD + 48 + Math.floor(idx / 4) * 2) * tilePx;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = "#e879f9";
      ctx.fill();
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 6. Draw Player Token
    const ppx = (TILE_PAD + playerRx + 0.5) * tilePx;
    const ppy = (TILE_PAD + playerRy + 0.5) * tilePx;
    ctx.beginPath();
    ctx.arc(ppx, ppy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [scene, playerRx, playerRy, neighborByDir]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (moving) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const tileX = Math.floor((((e.clientX - rect.left) / rect.width) * CANVAS_TILES)) - TILE_PAD;
    const tileY = Math.floor((((e.clientY - rect.top) / rect.height) * CANVAS_TILES)) - TILE_PAD;

    // Check if user clicked an agent or facility within 2 tiles
    for (const a of scene.entities.agents) {
      if (Math.hypot(a.rx - tileX, a.ry - tileY) <= 2) {
        onSelectEntity({
          kind: "AGENT",
          label: `${a.speciesName || a.type} (${a.category || "Agent"})`,
          detail: `Located at (${a.rx}, ${a.ry}) | Disposition ${a.disposition ?? 0}`,
        });
        return;
      }
    }
    for (const fac of scene.terrain.facilities) {
      if (Math.hypot(fac.rx - tileX, fac.ry - tileY) <= 2) {
        onSelectEntity({
          kind: "FACILITY",
          label: fac.name || fac.type || "Facility",
          detail: `Located at (${fac.rx}, ${fac.ry})`,
        });
        return;
      }
    }

    // Otherwise step toward clicked tile (or cross border if clicked in Ring-1 strip)
    if (tileX < 0 || tileX >= GRID_W || tileY < 0 || tileY >= GRID_H) {
      onStepTo(tileX, tileY);
    } else {
      const dx = Math.sign(tileX - playerRx);
      const dy = Math.sign(tileY - playerRy);
      if (dx !== 0 || dy !== 0) {
        onStepTo(playerRx + dx, playerRy + dy);
      }
    }
  };

  const totalCrowd = Object.values(scene.entities.cohortSummary).reduce((s, n) => s + n, 0);

  return (
    <div style={cStyles.wrap}>
      <div style={cStyles.header}>
        <span>
          CELL #{scene.cellId} ({scene.atmosphere.biome}) — Pos ({playerRx}, {playerRy})
        </span>
        <span style={{ color: "#94a3b8" }}>
          Crowd: {totalCrowd.toLocaleString()} | Agents: {scene.entities.agents.length} | Paragons: {scene.entities.paragons.length}
        </span>
      </div>

      {/* Top Portal Strip: NW / N / NE */}
      <div style={cStyles.portalRow}>
        {(["NW", "N", "NE"] as CompassDir[]).map((d) => (
          <PortalButton key={d} dir={d} portal={neighborByDir.get(d)} onCross={() => onStepTo(playerRx, playerRy, d)} disabled={moving} />
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
        <div style={cStyles.sideCol}>
          <PortalButton dir="W" portal={neighborByDir.get("W")} onCross={() => onStepTo(playerRx, playerRy, "W")} disabled={moving} />
        </div>
        <canvas
          ref={canvasRef}
          width={PIXEL_SIZE}
          height={PIXEL_SIZE}
          onClick={handleCanvasClick}
          style={{ width: "100%", maxWidth: 620, aspectRatio: "1 / 1", borderRadius: 6, cursor: moving ? "wait" : "crosshair", border: "1px solid #1e293b" }}
        />
        <div style={cStyles.sideCol}>
          <PortalButton dir="E" portal={neighborByDir.get("E")} onCross={() => onStepTo(playerRx, playerRy, "E")} disabled={moving} />
        </div>
      </div>

      {/* Bottom Portal Strip: SW / S / SE */}
      <div style={cStyles.portalRow}>
        {(["SW", "S", "SE"] as CompassDir[]).map((d) => (
          <PortalButton key={d} dir={d} portal={neighborByDir.get(d)} onCross={() => onStepTo(playerRx, playerRy, d)} disabled={moving} />
        ))}
      </div>

      <div style={cStyles.hint}>
        WASD / Arrow keys or click to move • Step past 0..99 or click a directional portal to cross borders
      </div>
    </div>
  );
}

function PortalButton({
  dir,
  portal,
  onCross,
  disabled,
}: {
  dir: CompassDir;
  portal?: RegionalNeighborPortal | undefined;
  onCross: () => void;
  disabled: boolean;
}) {
  if (!portal) {
    return <span style={cStyles.portalEmpty}>{dir}: Edge</span>;
  }
  const hasHazard = portal.hazardTags.length > 0;
  return (
    <button
      onClick={onCross}
      disabled={disabled}
      title={`${portal.burgName || `Cell #${portal.cellId}`} | Biome ${portal.biome} | Ele ${portal.elevation} ${portal.hazardTags.join(" ")}`}
      style={{
        ...cStyles.portalBtn,
        borderColor: hasHazard ? "#ef4444" : "#334155",
      }}
    >
      <strong>{dir}</strong>: {portal.burgName || `#${portal.cellId}`}
      {hasHazard && <span style={{ color: "#f87171", marginLeft: 4 }}>{portal.hazardTags[0]}</span>}
    </button>
  );
}

const cStyles: Record<string, React.CSSProperties> = {
  wrap: {
    background: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: 8,
    padding: 10,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 12,
    fontWeight: 700,
    color: "#f8fafc",
    flexWrap: "wrap",
    gap: 8,
  },
  portalRow: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 6,
  },
  sideCol: {
    display: "flex",
    flexDirection: "column",
    width: 108,
    flexShrink: 0,
  },
  portalBtn: {
    background: "#111827",
    color: "#e2e8f0",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "4px 6px",
    fontSize: 10,
    cursor: "pointer",
    textAlign: "center",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  portalEmpty: {
    fontSize: 10,
    color: "#475569",
    textAlign: "center",
    padding: "4px 6px",
  },
  hint: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
  },
};
