import React, { useEffect, useMemo, useRef, useState } from "react";

interface MapCell {
  id: number;
  faction_id: number | null;
  biome: number;
  center_x: number;
  center_y: number;
  elevation: number;
}

interface MapFaction {
  id: number;
  name: string;
  color: string;
}

interface MapBurgEcon {
  burg_id: number;
  cell_id: number;
  unrest: number;
  faction_id: number | null;
}

export interface MapAnomalyOverlay {
  burgId: number;
  name: string;
  pop: number;
  food: number;
  wealth: number;
  unrest: number;
  crime: number;
  reasons: string[];
}

export function DiagnosticsMap({
  anomalies,
  tick,
}: {
  anomalies: MapAnomalyOverlay[];
  tick: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cells, setCells] = useState<MapCell[]>([]);
  const [factions, setFactions] = useState<MapFaction[]>([]);
  const [burgs, setBurgs] = useState<MapBurgEcon[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [layer, setLayer] = useState<"ANOMALIES" | "POLITICAL" | "UNREST">("ANOMALIES");
  const [hovered, setHovered] = useState<{
    burgId: number;
    x: number;
    y: number;
    name: string;
    detail: string;
  } | null>(null);
  const [selectedBurgId, setSelectedBurgId] = useState<number | null>(null);
  const [burgDetail, setBurgDetail] = useState<{
    burgId: number;
    name: string;
    urbanTier: number;
    pop: number;
    food: number;
    reserveDays: number;
    wealth: number;
    unrest: number;
    crime: number;
    health: number;
    localGrainPrice: number;
    laborTiers: { food: number; resources: number; crafts: number; merchants: number; civic: number; other: number };
    activeCooldowns: string[];
    activeTags: string[];
    paragons: Array<{ id: number; name: string; title: string; corruptionScore: number }>;
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Load static map geometry/cells once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/observer/map?z=0");
        if (!res.ok) {
          if (!cancelled) setMapError(`Map load failed (HTTP ${res.status})`);
          return;
        }
        const data = await res.json();
        if (!cancelled && Array.isArray(data.cells)) {
          setCells(data.cells);
          setMapError(null);
        }
      } catch (err: any) {
        if (!cancelled) setMapError(err?.message || "Failed to load map geometry");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh political ownership & burg unrest whenever tick advances
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/observer/state");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          if (Array.isArray(data.factions)) setFactions(data.factions);
          if (Array.isArray(data.economy)) setBurgs(data.economy);
        }
      } catch {
        // ignore transient refresh failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const cellById = useMemo(() => {
    const m = new Map<number, MapCell>();
    for (const c of cells) m.set(Number(c.id), c);
    return m;
  }, [cells]);

  const factionColorMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const f of factions) m.set(Number(f.id), f.color || "#475569");
    return m;
  }, [factions]);

  const anomalyByBurgId = useMemo(() => {
    const m = new Map<number, MapAnomalyOverlay>();
    for (const a of anomalies) m.set(a.burgId, a);
    return m;
  }, [anomalies]);

  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of cells) {
      const x = Number(c.center_x);
      const y = Number(c.center_y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (!Number.isFinite(minX)) return { minX: 0, maxX: 6125, minY: 0, maxY: 2496 };
    return { minX, maxX, minY, maxY };
  }, [cells]);

  const burgPoints = useMemo(() => {
    const pts: Array<{
      burgId: number;
      cx: number;
      cy: number;
      unrest: number;
      anomaly?: MapAnomalyOverlay;
    }> = [];
    for (const b of burgs) {
      const cell = cellById.get(Number(b.cell_id));
      if (!cell) continue;
      const anom = anomalyByBurgId.get(Number(b.burg_id));
      pts.push({
        burgId: Number(b.burg_id),
        cx: Number(cell.center_x),
        cy: Number(cell.center_y),
        unrest: Number(b.unrest || 0),
        ...(anom ? { anomaly: anom } : {}),
      });
    }
    return pts;
  }, [burgs, cellById, anomalyByBurgId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cells.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const spanX = bounds.maxX - bounds.minX || 1;
    const spanY = bounds.maxY - bounds.minY || 1;
    const scale = Math.min((W - 24) / spanX, (H - 24) / spanY);
    const ox = (W - spanX * scale) / 2;
    const oy = (H - spanY * scale) / 2;

    ctx.fillStyle = "#070b12";
    ctx.fillRect(0, 0, W, H);

    // Draw land cells
    for (const c of cells) {
      if (Number(c.elevation) < 20) continue;
      const x = ox + (Number(c.center_x) - bounds.minX) * scale;
      const y = oy + (Number(c.center_y) - bounds.minY) * scale;
      if (layer === "POLITICAL" && c.faction_id) {
        ctx.fillStyle = factionColorMap.get(Number(c.faction_id)) || "#334155";
      } else {
        ctx.fillStyle = c.faction_id ? "#1e293b" : "#111827";
      }
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }

    // Draw burgs
    for (const bp of burgPoints) {
      const x = ox + (bp.cx - bounds.minX) * scale;
      const y = oy + (bp.cy - bounds.minY) * scale;
      let color = "#10b981";
      let r = 3;

      if (layer === "UNREST") {
        color = bp.unrest >= 75 ? "#ef4444" : bp.unrest >= 40 ? "#f59e0b" : "#10b981";
        r = bp.unrest >= 40 ? 4.5 : 3;
      } else if (bp.anomaly) {
        const rs = bp.anomaly.reasons;
        if (rs.includes("STARVATION")) color = "#ef4444";
        else if (rs.includes("EXTREME_UNREST") || rs.includes("EXTREME_CRIME")) color = "#f97316";
        else if (rs.includes("INSOLVENT")) color = "#c084fc";
        else if (rs.includes("LOW_RESERVE")) color = "#f59e0b";
        r = 5;
      }

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [cells, bounds, factionColorMap, burgPoints, layer]);

  const findClosestBurgAt = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || burgPoints.length === 0) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const spanX = bounds.maxX - bounds.minX || 1;
    const spanY = bounds.maxY - bounds.minY || 1;
    const scale = Math.min((canvas.width - 24) / spanX, (canvas.height - 24) / spanY);
    const ox = (canvas.width - spanX * scale) / 2;
    const oy = (canvas.height - spanY * scale) / 2;

    let closest: (typeof burgPoints)[number] | null = null;
    let bestDist = 12 * 12;
    for (const bp of burgPoints) {
      const x = ox + (bp.cx - bounds.minX) * scale;
      const y = oy + (bp.cy - bounds.minY) * scale;
      const d2 = (mx - x) ** 2 + (my - y) ** 2;
      if (d2 < bestDist) {
        bestDist = d2;
        closest = bp;
      }
    }
    if (!closest) return null;
    return { bp: closest, relX: e.clientX - rect.left, relY: e.clientY - rect.top };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findClosestBurgAt(e);
    if (!hit) {
      setHovered(null);
      return;
    }
    const { bp, relX, relY } = hit;
    setHovered({
      burgId: bp.burgId,
      x: relX,
      y: relY,
      name: bp.anomaly ? `${bp.anomaly.name} (#${bp.burgId})` : `Burg #${bp.burgId}`,
      detail: bp.anomaly
        ? `Pop ${bp.anomaly.pop} | Food ${bp.anomaly.food} | Wealth ${bp.anomaly.wealth} | Unrest ${bp.anomaly.unrest} | [${bp.anomaly.reasons.join(", ")}]`
        : `Healthy | Unrest ${bp.unrest}`,
    });
  };

  const loadBurgDetail = async (burgId: number) => {
    setSelectedBurgId(burgId);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await fetch(`/api/diagnostics/burg/${burgId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setBurgDetail(data);
    } catch (err: any) {
      setDetailError(err?.message || "Failed to load burg details");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findClosestBurgAt(e);
    if (hit) {
      loadBurgDetail(hit.bp.burgId);
    }
  };

  return (
    <div style={mapStyles.wrap}>
      <div style={mapStyles.toolbar}>
        <span style={{ fontWeight: 700, color: "#f8fafc" }}>
          WORLD DIAGNOSTICS MAP ({burgPoints.length} burgs / {anomalies.length} flagged)
        </span>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {(["ANOMALIES", "POLITICAL", "UNREST"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setLayer(m)}
              style={{
                ...mapStyles.tabBtn,
                background: layer === m ? "#0284c7" : "#1e293b",
                color: layer === m ? "#fff" : "#94a3b8",
              }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: "relative", flex: 1, minHeight: 320 }}>
        {loading && (
          <div style={mapStyles.loading}>Loading world map geometry...</div>
        )}
        {!loading && mapError && (
          <div style={{ ...mapStyles.loading, color: "#fca5a5" }}>{mapError}</div>
        )}
        <canvas
          ref={canvasRef}
          width={1100}
          height={460}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHovered(null)}
          onClick={handleCanvasClick}
          style={{ width: "100%", height: "100%", display: "block", borderRadius: 4, cursor: hovered ? "pointer" : "default" }}
        />
        {hovered && (
          <div
            style={{
              ...mapStyles.tooltip,
              left: Math.min(hovered.x + 12, 760),
              top: Math.max(8, hovered.y - 36),
            }}
          >
            <div style={{ fontWeight: 700, color: "#38bdf8" }}>{hovered.name}</div>
            <div style={{ color: "#e5e7eb" }}>{hovered.detail}</div>
          </div>
        )}
      </div>

      <div style={mapStyles.legend}>
        <span>● <span style={{ color: "#10b981" }}>Healthy</span></span>
        <span>● <span style={{ color: "#f59e0b" }}>LOW_RESERVE</span></span>
        <span>● <span style={{ color: "#ef4444" }}>STARVATION</span></span>
        <span>● <span style={{ color: "#f97316" }}>EXTREME_UNREST / CRIME</span></span>
        <span>● <span style={{ color: "#c084fc" }}>INSOLVENT</span></span>
        <span style={{ marginLeft: "auto", color: "#64748b" }}>Click any burg marker for drill-down</span>
      </div>

      {selectedBurgId !== null && (
        <div style={mapStyles.drawer}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <strong style={{ color: "#38bdf8" }}>
              {burgDetail ? `${burgDetail.name} (#${burgDetail.burgId}) — Tier ${burgDetail.urbanTier}` : `Burg #${selectedBurgId}`}
            </strong>
            <button onClick={() => { setSelectedBurgId(null); setBurgDetail(null); }} style={mapStyles.tabBtn}>
              Close
            </button>
          </div>
          {detailLoading && <div style={{ color: "#94a3b8" }}>Loading burg telemetry...</div>}
          {detailError && <div style={{ color: "#fca5a5" }}>{detailError}</div>}
          {!detailLoading && burgDetail && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
              <div>
                <div style={{ color: "#94a3b8", marginBottom: 3 }}>ECONOMY &amp; GRAIN</div>
                <div>Pop: <strong>{burgDetail.pop.toLocaleString()}</strong> | Health: <strong>{burgDetail.health}</strong></div>
                <div>Food: <strong>{burgDetail.food.toLocaleString()}</strong> ({burgDetail.reserveDays}d) | Grain Price: <strong style={{ color: "#fbbf24" }}>{burgDetail.localGrainPrice}g</strong></div>
                <div>Wealth: <strong>{burgDetail.wealth}g</strong> | Unrest: <strong>{burgDetail.unrest}</strong> | Crime: <strong>{burgDetail.crime}</strong></div>
              </div>
              <div>
                <div style={{ color: "#94a3b8", marginBottom: 3 }}>5-TIER LABOR DISTRIBUTION</div>
                <div>T1 Food: <strong>{burgDetail.laborTiers.food.toLocaleString()}</strong> | T2 Res: <strong>{burgDetail.laborTiers.resources.toLocaleString()}</strong></div>
                <div>T3 Crafts: <strong>{burgDetail.laborTiers.crafts.toLocaleString()}</strong> | T4 Merch: <strong>{burgDetail.laborTiers.merchants.toLocaleString()}</strong></div>
                <div>T5 Civic: <strong>{burgDetail.laborTiers.civic.toLocaleString()}</strong> | Other: <strong>{burgDetail.laborTiers.other.toLocaleString()}</strong></div>
              </div>
              <div>
                <div style={{ color: "#94a3b8", marginBottom: 3 }}>SITTING PARAGONS &amp; COOLDOWNS</div>
                <div>
                  Paragons:{" "}
                  {burgDetail.paragons.length > 0
                    ? burgDetail.paragons.map((p) => `${p.name} (${p.title}, corr ${p.corruptionScore})`).join("; ")
                    : "None"}
                </div>
                <div style={{ color: "#c084fc", marginTop: 2 }}>
                  Cooldowns: {burgDetail.activeCooldowns.length > 0 ? burgDetail.activeCooldowns.join(", ") : "None"}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const mapStyles: Record<string, React.CSSProperties> = {
  wrap: {
    background: "#111827",
    border: "1px solid #1f2937",
    borderRadius: 6,
    padding: 12,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  tabBtn: {
    border: "none",
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 11,
    fontWeight: 700,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  loading: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
  },
  tooltip: {
    position: "absolute",
    pointerEvents: "none",
    background: "rgba(15, 23, 42, 0.95)",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "6px 8px",
    fontSize: 11,
    zIndex: 10,
    maxWidth: 360,
  },
  legend: {
    display: "flex",
    gap: 14,
    fontSize: 11,
    color: "#94a3b8",
    flexWrap: "wrap",
  },
  drawer: {
    background: "#0b1220",
    border: "1px solid #334155",
    borderRadius: 6,
    padding: "10px 12px",
    fontSize: 11,
    lineHeight: 1.5,
  },
};
