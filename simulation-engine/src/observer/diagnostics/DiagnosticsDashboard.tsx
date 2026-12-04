import React, { useCallback, useEffect, useMemo, useState } from "react";
import { DiagnosticsMap } from "./DiagnosticsMap";

interface DiagnosticsVitals {
  tick: number;
  loreDate: string;
  totalPop: number;
  totalFood: number;
  totalWealth: number;
  avgUnrest: number;
  avgCrime: number;
  burgCount: number;
  factionCount: number;
  openStorylinesCount: number;
}

interface BurgAnomaly {
  burgId: number;
  name: string;
  pop: number;
  food: number;
  wealth: number;
  unrest: number;
  crime: number;
  reasons: string[];
}

interface FactionTensionAnomaly {
  factionAId: number;
  factionAName: string;
  factionBId: number;
  factionBName: string;
  status: string;
  tension: number;
}

interface TagCascadeSummary {
  tag: string;
  count: number;
  sampleEntities: string[];
  minRemainingTtl: number | null;
  maxRemainingTtl: number | null;
}

interface TagCascadeEvent {
  id: number;
  tick: number;
  type: string;
  message: string;
  tier: string;
  loreDate: string;
  burgId: number | null;
  factionId: number | null;
}

interface DiagnosticsHistoryPoint {
  tick: number;
  totalPop: number;
  totalFood: number;
  avgUnrest: number;
  avgCrime: number;
  activeTagCount: number;
  tickDurationMs: number;
}

interface DiagnosticsSnapshot {
  vitals: DiagnosticsVitals;
  anomalies: {
    burgs: BurgAnomaly[];
    factions: FactionTensionAnomaly[];
  };
  tagCascades: {
    tags: TagCascadeSummary[];
    recentEvents: TagCascadeEvent[];
  };
  history: DiagnosticsHistoryPoint[];
}

type SortKey = "name" | "pop" | "food" | "wealth" | "unrest" | "crime";

function formatDelta(cur: number, prev: number | undefined, suffix = ""): string {
  if (prev === undefined) return "—";
  const diff = Math.round((cur - prev) * 10) / 10;
  if (diff === 0) return `0${suffix}`;
  return `${diff > 0 ? "+" : ""}${diff.toLocaleString()}${suffix}`;
}

function Sparkline({
  label,
  values,
  color,
  unit = "",
}: {
  label: string;
  values: number[];
  color: string;
  unit?: string;
}) {
  const width = 260;
  const height = 52;
  const pad = 4;

  const latest = values.length > 0 ? values[values.length - 1]! : 0;
  const min = values.length > 0 ? Math.min(...values) : 0;
  const max = values.length > 0 ? Math.max(...values) : 1;
  const span = max - min || 1;

  const points = values
    .map((v, idx) => {
      const x =
        values.length <= 1
          ? width / 2
          : pad + (idx / (values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div style={styles.card}>
      <div style={styles.sparkHeader}>
        <span style={styles.muted}>{label}</span>
        <span style={{ color, fontWeight: 700 }}>
          {latest.toLocaleString()}
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: 52, display: "block" }}
      >
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          points={points || `0,${height / 2} ${width},${height / 2}`}
        />
      </svg>
      <div style={styles.sparkFooter}>
        <span>min {min.toLocaleString()}</span>
        <span>{values.length} ticks</span>
        <span>max {max.toLocaleString()}</span>
      </div>
    </div>
  );
}

export function DiagnosticsDashboard() {
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot | null>(null);
  const [prevVitals, setPrevVitals] = useState<DiagnosticsVitals | null>(null);
  const [loading, setLoading] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTickMs, setLastTickMs] = useState<number | null>(null);
  const [invariantStatus, setInvariantStatus] = useState<{
    ok: boolean;
    errors: string[];
  }>({ ok: true, errors: [] });

  const [anomalyFilter, setAnomalyFilter] = useState("");
  const [reasonFilter, setReasonFilter] = useState("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("unrest");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"DIAGNOSTICS" | "MAP" | "SPLIT">("SPLIT");

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/diagnostics/snapshot");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: DiagnosticsSnapshot = await res.json();
      setSnapshot((cur) => {
        if (cur) setPrevVitals(cur.vitals);
        return data;
      });
      const lastHist = data.history[data.history.length - 1];
      if (lastHist && lastHist.tickDurationMs > 0) {
        setLastTickMs(lastHist.tickDurationMs);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load diagnostics snapshot");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const stepTicks = async (ticks: 1 | 7 | 30) => {
    setStepping(true);
    setError(null);
    try {
      const res = await fetch("/api/diagnostics/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticks }),
      });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const errData = await res.json();
          if (errData?.error) msg = errData.error;
        } catch {}
        throw new Error(msg);
      }
      const data = await res.json();
      setSnapshot((cur) => {
        if (cur) setPrevVitals(cur.vitals);
        return data.snapshot;
      });
      setLastTickMs(Number(data.avgMs ?? 0));
      setInvariantStatus({
        ok: Boolean(data.ok),
        errors: Array.isArray(data.invariantErrors) ? data.invariantErrors : [],
      });
    } catch (err: any) {
      setError(err?.message || "Failed to step simulation");
    } finally {
      setStepping(false);
    }
  };

  const filteredBurgs = useMemo(() => {
    if (!snapshot) return [];
    const q = anomalyFilter.trim().toLowerCase();
    const list = snapshot.anomalies.burgs.filter((b) => {
      if (reasonFilter !== "ALL" && !b.reasons.includes(reasonFilter)) return false;
      if (q && !b.name.toLowerCase().includes(q) && !String(b.burgId).includes(q)) {
        return false;
      }
      return true;
    });
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string" && typeof bv === "string") {
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [snapshot, anomalyFilter, reasonFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const v = snapshot?.vitals;
  const foodBufferDays =
    v && v.totalPop > 0 ? Math.round((v.totalFood / v.totalPop) * 10) / 10 : 0;
  const prevFoodBufferDays =
    prevVitals && prevVitals.totalPop > 0
      ? Math.round((prevVitals.totalFood / prevVitals.totalPop) * 10) / 10
      : undefined;

  const history = snapshot?.history ?? [];

  return (
    <div style={styles.root}>
      {/* Top Control Bar */}
      <div style={styles.controlBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontWeight: 800, fontSize: 15, color: "#f8fafc" }}>
            SIMULATION DIAGNOSTICS &amp; BALANCE
          </span>
          <span style={styles.pill}>
            TICK: <strong style={{ color: "#38bdf8" }}>{v?.tick ?? "—"}</strong>
          </span>
          <span style={styles.pill}>
            DATE: <strong>{v?.loreDate ?? "—"}</strong>
          </span>
          <span style={styles.pill}>
            TICK MS: <strong>{lastTickMs !== null ? `${lastTickMs} ms` : "—"}</strong>
          </span>
          <span
            style={{
              ...styles.pill,
              background: invariantStatus.ok ? "#064e3b" : "#7f1d1d",
              borderColor: invariantStatus.ok ? "#10b981" : "#ef4444",
              color: invariantStatus.ok ? "#6ee7b7" : "#fca5a5",
            }}
          >
            Invariants:{" "}
            <strong>
              {invariantStatus.ok
                ? "PASS"
                : `FAIL (${invariantStatus.errors.length})`}
            </strong>
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", gap: 4, marginRight: 8 }}>
            {(["SPLIT", "DIAGNOSTICS", "MAP"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                style={{
                  ...styles.btnSecondary,
                  background: viewMode === mode ? "#1e3a8a" : "#1f2937",
                  borderColor: viewMode === mode ? "#3b82f6" : "#374151",
                  color: viewMode === mode ? "#f8fafc" : "#9ca3af",
                }}
              >
                {mode}
              </button>
            ))}
          </div>
          <button
            onClick={() => stepTicks(1)}
            disabled={loading || stepping}
            style={styles.btnPrimary}
          >
            {stepping ? "Stepping..." : "Step +1"}
          </button>
          <button
            onClick={() => stepTicks(7)}
            disabled={loading || stepping}
            style={styles.btnPrimary}
          >
            {stepping ? "..." : "Step +7"}
          </button>
          <button
            onClick={() => stepTicks(30)}
            disabled={loading || stepping}
            style={styles.btnPrimary}
          >
            {stepping ? "..." : "Step +30"}
          </button>
          <button
            onClick={loadSnapshot}
            disabled={loading || stepping}
            style={styles.btnSecondary}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div style={styles.errorBanner}>
          ERROR: {error}
        </div>
      )}

      {!invariantStatus.ok && invariantStatus.errors.length > 0 && (
        <div style={styles.errorBanner}>
          INVARIANT VIOLATIONS: {invariantStatus.errors.slice(0, 5).join(" | ")}
        </div>
      )}

      {(viewMode === "MAP" || viewMode === "SPLIT") && (
        <DiagnosticsMap
          anomalies={snapshot?.anomalies.burgs ?? []}
          tick={v?.tick ?? 0}
        />
      )}

      {(viewMode === "DIAGNOSTICS" || viewMode === "SPLIT") && (
        <>
          {/* Row 1: Vital Signs Cards */}
      <div style={styles.grid6}>
        <VitalCard
          label="TOTAL POP"
          value={v ? v.totalPop.toLocaleString() : "—"}
          delta={v ? formatDelta(v.totalPop, prevVitals?.totalPop) : "—"}
        />
        <VitalCard
          label="TOTAL FOOD (BUFFER)"
          value={v ? `${v.totalFood.toLocaleString()} (${foodBufferDays}d)` : "—"}
          delta={
            v
              ? `${formatDelta(v.totalFood, prevVitals?.totalFood)} / ${formatDelta(
                  foodBufferDays,
                  prevFoodBufferDays,
                  "d"
                )}`
              : "—"
          }
        />
        <VitalCard
          label="TOTAL WEALTH"
          value={v ? v.totalWealth.toLocaleString() : "—"}
          delta={v ? formatDelta(v.totalWealth, prevVitals?.totalWealth) : "—"}
        />
        <VitalCard
          label="AVG UNREST"
          value={v ? `${v.avgUnrest}` : "—"}
          delta={v ? formatDelta(v.avgUnrest, prevVitals?.avgUnrest) : "—"}
          warn={Boolean(v && v.avgUnrest >= 50)}
        />
        <VitalCard
          label="AVG CRIME"
          value={v ? `${v.avgCrime}` : "—"}
          delta={v ? formatDelta(v.avgCrime, prevVitals?.avgCrime) : "—"}
          warn={Boolean(v && v.avgCrime >= 50)}
        />
        <VitalCard
          label="OPEN STORYLINES"
          value={v ? `${v.openStorylinesCount}` : "—"}
          delta={
            v
              ? formatDelta(
                  v.openStorylinesCount,
                  prevVitals?.openStorylinesCount
                )
              : "—"
          }
        />
      </div>

      {/* Row 2: Trend Sparklines */}
      <div style={styles.grid4}>
        <Sparkline
          label="POPULATION TREND"
          values={history.map((h) => h.totalPop)}
          color="#38bdf8"
        />
        <Sparkline
          label="FOOD STOCKPILE TREND"
          values={history.map((h) => h.totalFood)}
          color="#10b981"
        />
        <Sparkline
          label="AVG UNREST TREND"
          values={history.map((h) => h.avgUnrest)}
          color="#f59e0b"
        />
        <Sparkline
          label="ACTIVE CASCADE TAGS"
          values={history.map((h) => h.activeTagCount)}
          color="#c084fc"
        />
      </div>

      {/* Row 3: Two-Column Inspection Tables */}
      <div style={styles.grid2}>
        {/* Left: Flagged Instability Outliers */}
        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <span style={{ fontWeight: 700 }}>
              FLAGGED INSTABILITY OUTLIERS ({filteredBurgs.length} burgs /{" "}
              {snapshot?.anomalies.factions.length ?? 0} faction pairs)
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="text"
                placeholder="Filter burg..."
                value={anomalyFilter}
                onChange={(e) => setAnomalyFilter(e.target.value)}
                style={styles.input}
              />
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
                style={styles.input}
              >
                <option value="ALL">ALL REASONS</option>
                <option value="STARVATION">STARVATION</option>
                <option value="LOW_RESERVE">LOW_RESERVE</option>
                <option value="EXTREME_UNREST">EXTREME_UNREST</option>
                <option value="EXTREME_CRIME">EXTREME_CRIME</option>
                <option value="INSOLVENT">INSOLVENT</option>
              </select>
            </div>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th} onClick={() => toggleSort("name")}>
                    Burg
                  </th>
                  <th style={styles.thNum} onClick={() => toggleSort("pop")}>
                    Pop
                  </th>
                  <th style={styles.thNum} onClick={() => toggleSort("food")}>
                    Food
                  </th>
                  <th style={styles.thNum} onClick={() => toggleSort("wealth")}>
                    Wealth
                  </th>
                  <th style={styles.thNum} onClick={() => toggleSort("unrest")}>
                    Unrest
                  </th>
                  <th style={styles.thNum} onClick={() => toggleSort("crime")}>
                    Crime
                  </th>
                  <th style={styles.th}>Reasons</th>
                </tr>
              </thead>
              <tbody>
                {filteredBurgs.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={styles.emptyCell}>
                      No burg instability outliers detected.
                    </td>
                  </tr>
                ) : (
                  filteredBurgs.map((b) => (
                    <tr key={b.burgId} style={styles.tr}>
                      <td style={styles.td}>
                        {b.name}{" "}
                        <span style={styles.muted}>#{b.burgId}</span>
                      </td>
                      <td style={styles.tdNum}>{b.pop}</td>
                      <td
                        style={{
                          ...styles.tdNum,
                          color: b.reasons.includes("STARVATION")
                            ? "#f87171"
                            : "#e5e7eb",
                          fontWeight: b.reasons.includes("STARVATION") ? 700 : 400,
                        }}
                      >
                        {b.food}
                      </td>
                      <td
                        style={{
                          ...styles.tdNum,
                          color: b.reasons.includes("INSOLVENT")
                            ? "#f87171"
                            : "#e5e7eb",
                          fontWeight: b.reasons.includes("INSOLVENT") ? 700 : 400,
                        }}
                      >
                        {b.wealth}
                      </td>
                      <td
                        style={{
                          ...styles.tdNum,
                          color: b.reasons.includes("EXTREME_UNREST")
                            ? "#fbbf24"
                            : "#e5e7eb",
                          fontWeight: b.reasons.includes("EXTREME_UNREST")
                            ? 700
                            : 400,
                        }}
                      >
                        {b.unrest}
                      </td>
                      <td
                        style={{
                          ...styles.tdNum,
                          color: b.reasons.includes("EXTREME_CRIME")
                            ? "#fbbf24"
                            : "#e5e7eb",
                          fontWeight: b.reasons.includes("EXTREME_CRIME")
                            ? 700
                            : 400,
                        }}
                      >
                        {b.crime}
                      </td>
                      <td style={styles.td}>
                        {b.reasons.map((r) => (
                          <span
                            key={r}
                            style={{
                              ...styles.reasonTag,
                              ...(r === "LOW_RESERVE"
                                ? { background: "#78350f", color: "#fde68a" }
                                : {}),
                            }}
                          >
                            {r}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {snapshot && snapshot.anomalies.factions.length > 0 && (
              <div style={{ marginTop: 12, borderTop: "1px solid #1f2937", paddingTop: 8 }}>
                <div style={{ ...styles.muted, marginBottom: 6, fontWeight: 700 }}>
                  HIGH-TENSION FACTION PAIRS (&ge; 75, NOT AT WAR)
                </div>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Factions</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.thNum}>Tension</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.anomalies.factions.map((f) => (
                      <tr
                        key={`${f.factionAId}-${f.factionBId}`}
                        style={styles.tr}
                      >
                        <td style={styles.td}>
                          {f.factionAName} ↔ {f.factionBName}
                        </td>
                        <td style={styles.td}>{f.status}</td>
                        <td style={{ ...styles.tdNum, color: "#fbbf24", fontWeight: 700 }}>
                          {f.tension}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Tag Cascades & Recent TAG_* Events */}
        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <span style={{ fontWeight: 700 }}>
              ACTIVE TAG CASCADES ({snapshot?.tagCascades.tags.length ?? 0} tags) &amp;
              RECENT TAG_* EVENTS ({snapshot?.tagCascades.recentEvents.length ?? 0})
            </span>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Tag</th>
                  <th style={styles.thNum}>Count</th>
                  <th style={styles.thNum}>TTL (min/max)</th>
                  <th style={styles.th}>Sample Entities</th>
                </tr>
              </thead>
              <tbody>
                {!snapshot || snapshot.tagCascades.tags.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={styles.emptyCell}>
                      No active semantic tags in sim_cell_tags or population_demographics.
                    </td>
                  </tr>
                ) : (
                  snapshot.tagCascades.tags.slice(0, 30).map((t) => (
                    <tr key={t.tag} style={styles.tr}>
                      <td style={{ ...styles.td, color: "#c084fc", fontWeight: 700 }}>
                        {t.tag}
                      </td>
                      <td style={styles.tdNum}>{t.count}</td>
                      <td style={styles.tdNum}>
                        {t.minRemainingTtl !== null
                          ? `${t.minRemainingTtl} / ${t.maxRemainingTtl}`
                          : "perm"}
                      </td>
                      <td style={{ ...styles.td, color: "#9ca3af" }}>
                        {t.sampleEntities.join(", ")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div style={{ marginTop: 14, borderTop: "1px solid #1f2937", paddingTop: 8 }}>
              <div style={{ ...styles.muted, marginBottom: 6, fontWeight: 700 }}>
                RECENT TAG_* EVENTS (LAST 15 TICKS)
              </div>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.thNum}>Tick</th>
                    <th style={styles.th}>Type</th>
                    <th style={styles.th}>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {!snapshot || snapshot.tagCascades.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={3} style={styles.emptyCell}>
                        No TAG_* events in the last 15 ticks.
                      </td>
                    </tr>
                  ) : (
                    snapshot.tagCascades.recentEvents.slice(0, 15).map((ev) => (
                      <tr key={ev.id} style={styles.tr}>
                        <td style={styles.tdNum}>{ev.tick}</td>
                        <td style={{ ...styles.td, color: "#38bdf8" }}>{ev.type}</td>
                        <td style={styles.td}>{ev.message}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}

function VitalCard({
  label,
  value,
  delta,
  warn = false,
}: {
  label: string;
  value: string;
  delta: string;
  warn?: boolean;
}) {
  return (
    <div style={styles.card}>
      <div style={styles.muted}>{label}</div>
      <div
        style={{
          fontSize: 18,
          fontWeight: 800,
          color: warn ? "#fbbf24" : "#f8fafc",
          marginTop: 4,
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
        Δ {delta}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    height: "100vh",
    boxSizing: "border-box",
    overflow: "auto",
    background: "#0a0e14",
    color: "#e5e7eb",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: 12,
    padding: 16,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  controlBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    background: "#111827",
    border: "1px solid #1f2937",
    padding: "10px 14px",
    borderRadius: 6,
  },
  pill: {
    background: "#0f172a",
    border: "1px solid #334155",
    padding: "4px 8px",
    borderRadius: 4,
    fontSize: 11,
  },
  btnPrimary: {
    background: "#0284c7",
    color: "#fff",
    border: "none",
    padding: "6px 12px",
    borderRadius: 4,
    cursor: "pointer",
    fontWeight: 700,
    fontFamily: "inherit",
    fontSize: 12,
  },
  btnSecondary: {
    background: "#1f2937",
    color: "#e5e7eb",
    border: "1px solid #374151",
    padding: "6px 12px",
    borderRadius: 4,
    cursor: "pointer",
    fontWeight: 600,
    fontFamily: "inherit",
    fontSize: 12,
  },
  errorBanner: {
    background: "#450a0a",
    border: "1px solid #dc2626",
    color: "#fecaca",
    padding: "8px 12px",
    borderRadius: 4,
    fontWeight: 700,
  },
  grid6: {
    display: "grid",
    gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
    gap: 10,
  },
  grid4: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 10,
  },
  grid2: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
    flex: 1,
    minHeight: 360,
  },
  card: {
    background: "#111827",
    border: "1px solid #1f2937",
    borderRadius: 6,
    padding: "10px 12px",
  },
  panel: {
    background: "#111827",
    border: "1px solid #1f2937",
    borderRadius: 6,
    padding: 12,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    flexWrap: "wrap",
  },
  tableWrap: {
    overflow: "auto",
    flex: 1,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 11,
  },
  th: {
    textAlign: "left",
    padding: "6px 8px",
    borderBottom: "1px solid #374151",
    color: "#94a3b8",
    cursor: "pointer",
    userSelect: "none",
  },
  thNum: {
    textAlign: "right",
    padding: "6px 8px",
    borderBottom: "1px solid #374151",
    color: "#94a3b8",
    cursor: "pointer",
    userSelect: "none",
  },
  tr: {
    borderBottom: "1px solid #1f2937",
  },
  td: {
    padding: "5px 8px",
    verticalAlign: "top",
  },
  tdNum: {
    padding: "5px 8px",
    textAlign: "right",
    verticalAlign: "top",
  },
  emptyCell: {
    padding: 16,
    textAlign: "center",
    color: "#6b7280",
  },
  reasonTag: {
    display: "inline-block",
    background: "#7f1d1d",
    color: "#fecaca",
    padding: "1px 5px",
    borderRadius: 3,
    fontSize: 10,
    marginRight: 4,
    marginBottom: 2,
  },
  input: {
    background: "#0f172a",
    color: "#e5e7eb",
    border: "1px solid #334155",
    borderRadius: 4,
    padding: "3px 7px",
    fontSize: 11,
    fontFamily: "inherit",
  },
  muted: {
    color: "#94a3b8",
    fontSize: 10,
    letterSpacing: "0.04em",
  },
  sparkHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  sparkFooter: {
    display: "flex",
    justifyContent: "space-between",
    color: "#64748b",
    fontSize: 10,
    marginTop: 2,
  },
};
