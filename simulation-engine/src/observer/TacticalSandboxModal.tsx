import React, { useState, useEffect, useRef } from 'react';
import { visibleTags } from '../engine/facts/tagMarkers';
import {
  PortraitSprite,
  EquipmentSprite,
  PropSprite,
  useSpriteSheetImages,
  renderTacticalTileMapOnCanvas,
  drawPropSpriteOnCanvas,
  drawPortraitTokenOnCanvas
} from './spriteAtlas';

interface PropItem {
  id: string;
  name: string;
  pos: [number, number];
  tags?: string[];
  hp?: number;
  maxHp?: number;
  description?: string;
  [key: string]: any;
}

interface NpcItem {
  id: string;
  name: string;
  role?: string;
  pos: [number, number];
  tags?: string[];
  faction?: string;
  hp?: number;
  maxHp?: number;
  composure?: number;
  maxComposure?: number;
  disposition?: number;
  alive?: boolean;
  equippedWeapon?: string;
  equippedArmor?: string;
  [key: string]: any;
}

interface NpcLife {
  citizenId: number;
  name: string;
  age: number;
  alive: boolean;
  townName: string | null;
  childhood: string | null;
  summary: string[];
  events: Array<{ tick: number; kind: string; text: string }>;
}

interface TileSelection {
  x: number;
  y: number;
  z: number;
  tileId: number;
  tileName: string;
  coverNote: string;
}

const LIFE_ICONS: Record<string, string> = {
  born: '👶', came_of_age: '🎓', married: '💍', child_born: '👶', friend: '🤝', rival: '⚔️',
  survived_raid: '🏴', hunger: '🍂', grief: '🕯️', death: '✝',
};

interface TacticalLayerData {
  success: boolean;
  cellId: number;
  rx: number;
  ry: number;
  z: number;
  name: string;
  grid: number[];
  props: PropItem[];
  npcs: NpcItem[];
  features: Record<string, any>;
  openThreads?: any[];
}

interface TacticalSandboxModalProps {
  cellId: number;
  rx: number;
  ry: number;
  onClose: () => void;
  /** Inside a dashboard pane instead of a full-screen popup: no overlay, no GM console, canvas fits the pane. */
  embedded?: boolean;
}

function describeTerrainTile(tileId: number, z: number): { name: string; coverNote: string } {
  if (z === -1) {
    switch (tileId) {
      case 0: return { name: 'Subterranean Void / Chasm', coverNote: 'Impassable drop-off' };
      case 1: return { name: 'Damp Flagstone', coverNote: 'Open walkable vault floor' };
      case 2: return { name: 'Mossy Masonry', coverNote: 'Slick stone footing' };
      case 3: return { name: 'Subterranean Dirt Trail', coverNote: 'Open tunnel footing' };
      case 4: return { name: 'Polished Vault Floor', coverNote: 'Clear chamber paving' };
      case 5: return { name: 'Subterranean Seepage Pool', coverNote: 'Shallow water hazard' };
      case 6: return { name: 'Solid Bedrock / Dungeon Wall', coverNote: 'Full cover · Blocks movement' };
      case 7: return { name: 'Iron Grating / Reinforcement', coverNote: 'Partial barrier · Blocks advance' };
      case 8: return { name: 'Timber Tunnel Bracing', coverNote: 'Structural support · Half cover' };
      default: return { name: `Underground Stone (#${tileId})`, coverNote: 'Open cavern ground' };
    }
  }
  if (z === 1) {
    switch (tileId) {
      case 0: return { name: 'Open Air Drop-off', coverNote: 'Elevated edge / open sky' };
      case 1: return { name: 'Canopy Foliage', coverNote: 'Elevated leafy branch cover' };
      case 2: return { name: 'Dense Tree Bough', coverNote: 'Concealing timber foliage' };
      case 3: return { name: 'Timber Catwalk / Rope Bridge', coverNote: 'Narrow elevated walkway' };
      case 4: return { name: 'Stone Parapet', coverNote: 'Walkway beside battlements' };
      case 5: return { name: 'Sky Cistern', coverNote: 'Elevated water basin' };
      case 6: return { name: 'Crenellated Battlement', coverNote: 'Half/Full defensive wall cover' };
      case 7: return { name: 'Tiled Loft Roof', coverNote: 'Pitched rooftop' };
      case 8: return { name: 'Timber Loft Floorboard', coverNote: 'Upper interior flooring' };
      default: return { name: `Upper Structure (#${tileId})`, coverNote: 'Upper vantage terrain' };
    }
  }
  switch (tileId) {
    case 0: return { name: 'Open Meadow / Clear Ground', coverNote: 'Clear line of sight · No cover' };
    case 1: return { name: 'Woodland Trees / Thicket', coverNote: 'Half cover · Concealing foliage' };
    case 2: return { name: 'River / Canal Water', coverNote: 'Water hazard · Slows crossing' };
    case 3: return { name: 'Packed Dirt Road / Lane', coverNote: 'Clear travel path' };
    case 4: return { name: 'Cobblestone Plaza / Street', coverNote: 'Firm urban footing' };
    case 5: return { name: 'Heavy Stone Wall / Crag', coverNote: 'Full cover · Blocks movement' };
    case 6: return { name: 'Chaos Ley Conduit / Rift', coverNote: 'Anomalous radiation hazard' };
    case 7: return { name: 'Timber Roof / Structure', coverNote: 'Building footprint · Full cover' };
    case 8: return { name: 'Forge / Brazier / Signal Beacon', coverNote: 'Heat & light source' };
    case 9: return { name: 'Arid Sand / Dunes', coverNote: 'Loose desert footing' };
    case 10: return { name: 'Monolith / Carved Stone', coverNote: 'Solid ancient masonry · Full cover' };
    case 11: return { name: 'Frost / Marsh Flat', coverNote: 'Cold or sodden ground' };
    case 12: return { name: 'Volcanic Basalt', coverNote: 'Jagged dark stone' };
    case 13: return { name: 'Packed Snow', coverNote: 'Cold terrain · Leaves clear tracks' };
    case 14: return { name: 'Surface Ice', coverNote: 'Slippery footing' };
    case 15: return { name: 'Conifer Stand', coverNote: 'Half cover · Dense evergreen canopy' };
    case 16: return { name: 'Tall Grass / Moss', coverNote: 'Light stealth concealment' };
    case 17: return { name: 'Wetland Marsh / Reeds', coverNote: 'Difficult footing · Light concealment' };
    case 18: return { name: 'Scree / Gravel Slope', coverNote: 'Loose rocky footing' };
    case 19: return { name: 'Dry Savanna Grass', coverNote: 'Flammable dry brush' };
    case 20: return { name: 'Jungle Canopy', coverNote: 'Heavy concealment · Dense brush' };
    case 21: return { name: 'Deep Water', coverNote: 'Requires swimming or vessel' };
    case 22: return { name: 'Bare Earth / Mud', coverNote: 'Open ground · Soft tracks' };
    case 23: return { name: 'Shrub / Scrubland', coverNote: 'Light low cover' };
    case 24: return { name: 'Timber Bridge Planks', coverNote: 'Crosses water cleanly' };
    default: return { name: `Terrain (#${tileId})`, coverNote: 'Open surface ground' };
  }
}

export const TacticalSandboxModal: React.FC<TacticalSandboxModalProps> = ({
  cellId,
  rx,
  ry,
  onClose,
  embedded = false
}) => {
  const [zLayer, setZLayer] = useState<number>(0);
  const [layerData, setLayerData] = useState<TacticalLayerData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Zoom & Pan state (1x..6x for precise clicking)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false
  });

  // Dedicated Inspector selections (Prop, NPC, Party Member, or Empty Terrain Tile)
  const [selectedProp, setSelectedProp] = useState<PropItem | null>(null);
  const [selectedNpc, setSelectedNpc] = useState<NpcItem | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [selectedTile, setSelectedTile] = useState<TileSelection | null>(null);

  // Manual action drawer state
  const [showManualInput, setShowManualInput] = useState<boolean>(false);
  const [actionInput, setActionInput] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionResult, setActionResult] = useState<any>(null);

  // 4-Player AI Session & Context Inspection State
  const [partySession, setPartySession] = useState<any>(null);
  const [openThreadsLive, setOpenThreadsLive] = useState<any[]>([]);
  const [partyStepLoading, setPartyStepLoading] = useState<boolean>(false);
  const [partyError, setPartyError] = useState<{ stage?: string; message: string } | null>(null);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [activePlayerId, setActivePlayerId] = useState<number | undefined>(undefined);
  const [expandedAiIdx, setExpandedAiIdx] = useState<number | null>(null);
  const [expandedGmIdx, setExpandedGmIdx] = useState<number | null>(null);
  const [expandedOpeningGm, setExpandedOpeningGm] = useState<boolean>(false);

  const autoPlayRef = useRef<boolean>(false);
  autoPlayRef.current = autoPlay;
  const zLayerRef = useRef<number>(zLayer);
  zLayerRef.current = zLayer;
  const sessionOpenedRef = useRef<boolean>(false);
  const partyStepLoadingRef = useRef<boolean>(false);
  partyStepLoadingRef.current = partyStepLoading;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteReady = useSpriteSheetImages();

  const clampPan = (nx: number, ny: number, targetZoom: number) => {
    const vp = viewportRef.current;
    const size = vp ? vp.clientWidth : 512;
    const maxOffset = Math.max(0, (size * (targetZoom - 1)) / 2);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny))
    };
  };

  const applyZoom = (nextZoomRaw: number, anchorClientX?: number, anchorClientY?: number) => {
    const nextZoom = Math.max(1, Math.min(6, Math.round(nextZoomRaw * 100) / 100));
    if (nextZoom === 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const vp = viewportRef.current;
    if (vp && anchorClientX !== undefined && anchorClientY !== undefined && zoom > 0) {
      const rect = vp.getBoundingClientRect();
      const cx = anchorClientX - (rect.left + rect.width / 2);
      const cy = anchorClientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / zoom;
      const nx = cx - (cx - pan.x) * ratio;
      const ny = cy - (cy - pan.y) * ratio;
      setZoom(nextZoom);
      setPan(clampPan(nx, ny, nextZoom));
    } else {
      setZoom(nextZoom);
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
    }
  };

  const closePartySession = () => {
    if (embedded || !sessionOpenedRef.current) return;
    sessionOpenedRef.current = false;
    fetch('/api/dm/party_session/close', { method: 'POST', keepalive: true }).catch(() => {});
  };

  const handleClose = () => {
    setAutoPlay(false);
    closePartySession();
    onClose();
  };

  useEffect(() => {
    if (embedded) return;
    const onUnload = () => closePartySession();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      closePartySession();
    };
  }, [embedded]);

  const loadPartySession = async () => {
    try {
      const res = await fetch('/api/dm/party_session/state');
      if (res.ok) {
        const data = await res.json();
        const s = data.sessionState;
        if (s && s.active && s.cellId === cellId && s.rx === rx && s.ry === ry) {
          sessionOpenedRef.current = true;
          setPartySession(s);
          return;
        }
      }
      await initPartySession();
    } catch {
      await initPartySession();
    }
  };

  const initPartySession = async () => {
    setPartyStepLoading(true);
    setPartyError(null);
    try {
      const res = await fetch('/api/dm/party_session/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cellId, rx, ry, z: zLayerRef.current })
      });
      const text = await res.text();
      let data: any = null;
      try { data = text ? JSON.parse(text) : null; } catch {}
      if (!res.ok) {
        setPartyError({ stage: data?.stage || 'party_init', message: data?.error || `Party session init failed (HTTP ${res.status})` });
        return;
      }
      sessionOpenedRef.current = true;
      setPartySession(data?.sessionState);
      if (Array.isArray(data?.openThreads)) {
        setOpenThreadsLive(data.openThreads);
      }
      await loadLayer(zLayerRef.current);
    } catch (err: any) {
      setPartyError({ stage: 'party_init', message: err.message || 'Failed to init party session' });
    } finally {
      setPartyStepLoading(false);
    }
  };

  const stepPartySession = async (manualOverride?: { dialogue: string; action: string }) => {
    if (partyStepLoadingRef.current) return;
    setPartyStepLoading(true);
    setPartyError(null);
    try {
      const res = await fetch('/api/dm/party_session/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          manualOverride
            ? { dialogueOverride: manualOverride.dialogue, actionOverride: manualOverride.action }
            : {}
        )
      });
      const text = await res.text();
      let data: any = null;
      try { data = text ? JSON.parse(text) : null; } catch {}
      if (!res.ok) {
        setAutoPlay(false);
        setPartyError({ stage: data?.stage || 'party_step', message: data?.error || `Party step failed (HTTP ${res.status})` });
        return;
      }
      setPartySession(data?.sessionState);
      if (Array.isArray(data?.openThreads)) {
        setOpenThreadsLive(data.openThreads);
      }
      if (data?.sessionState?.activeStoryArc?.resolved) {
        setAutoPlay(false);
      }
      await loadLayer(zLayerRef.current);
    } catch (err: any) {
      setAutoPlay(false);
      setPartyError({ stage: 'party_step', message: err.message || 'Failed to step party session' });
    } finally {
      setPartyStepLoading(false);
    }
  };
  const stepPartySessionRef = useRef(stepPartySession);
  stepPartySessionRef.current = stepPartySession;

  useEffect(() => {
    if (embedded) return;
    loadPartySession();
    fetch('/api/dm/player')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d?.id && Number(d.id) > 0) setActivePlayerId(Number(d.id));
      })
      .catch(() => {});
  }, [cellId, rx, ry, embedded]);

  useEffect(() => {
    if (!autoPlay) return;
    const interval = setInterval(() => {
      if (autoPlayRef.current && !partyStepLoadingRef.current) {
        stepPartySessionRef.current();
      }
    }, 3500);
    return () => clearInterval(interval);
  }, [autoPlay]);

  const loadLayer = async (targetZ: number = zLayer) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dm/sector_layer?cellId=${cellId}&rx=${rx}&ry=${ry}&z=${targetZ}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data: TacticalLayerData = await res.json();
      setLayerData(data);
      if (Array.isArray(data.openThreads)) {
        setOpenThreadsLive(data.openThreads);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load tactical sector layer');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLayer(zLayer);
  }, [cellId, rx, ry, zLayer]);

  // Keep selected NPC / Prop synchronized with updated layerData after turns
  useEffect(() => {
    if (!layerData) return;
    if (selectedNpc) {
      const fresh = (layerData.npcs || []).find((n) => n.id === selectedNpc.id);
      if (fresh) setSelectedNpc(fresh);
    }
    if (selectedProp) {
      const fresh = (layerData.props || []).find((p) => p.id === selectedProp.id);
      if (fresh) setSelectedProp(fresh);
    }
  }, [layerData]);

  // Load citizen life story for selected NPC
  const [npcLife, setNpcLife] = useState<NpcLife | null>(null);
  const [lifeOpen, setLifeOpen] = useState(false);
  useEffect(() => {
    setNpcLife(null);
    setLifeOpen(false);
    if (!selectedNpc) return;
    let cancelled = false;
    fetch(`/api/people/npc/${encodeURIComponent(selectedNpc.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d && d.citizenId) setNpcLife(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedNpc?.id]);

  // Render 256x256 tactical map onto 512x512 canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layerData || !layerData.grid || layerData.grid.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SCALE = 2;
    const CANVAS_SIZE = 512;

    const getTileColor = (tile: number, z: number): [number, number, number] => {
      if (z === -1) {
        switch (tile) {
          case 0: return [15, 12, 25];
          case 1: return [48, 52, 60];
          case 2: return [35, 60, 50];
          case 3: return [65, 50, 35];
          case 4: return [50, 60, 75];
          case 5: return [25, 65, 85];
          case 6: return [25, 30, 40];
          case 7: return [75, 30, 30];
          case 8: return [95, 65, 35];
          default: return [30, 35, 45];
        }
      } else if (z === 1) {
        switch (tile) {
          case 0: return [10, 15, 25];
          case 1: return [35, 75, 40];
          case 2: return [20, 55, 28];
          case 3: return [105, 80, 50];
          case 4: return [90, 100, 115];
          case 5: return [40, 80, 160];
          case 6: return [50, 60, 75];
          case 7: return [145, 50, 35];
          case 8: return [130, 85, 45];
          default: return [50, 60, 75];
        }
      } else {
        switch (tile) {
          case 0: return [86, 122, 60];
          case 1: return [22, 60, 26];
          case 2: return [25, 90, 180];
          case 3: return [135, 95, 55];
          case 4: return [90, 100, 115];
          case 5: return [75, 80, 90];
          case 6: return [140, 40, 180];
          case 7: return [140, 50, 35];
          case 8: return [225, 125, 30];
          case 9: return [200, 170, 110];
          case 10: return [110, 125, 140];
          case 11: return [195, 210, 225];
          case 12: return [35, 30, 45];
          case 13: return [222, 230, 238];
          case 14: return [168, 205, 228];
          case 15: return [24, 52, 40];
          case 16: return [66, 100, 46];
          case 17: return [64, 92, 78];
          case 18: return [128, 124, 116];
          case 19: return [168, 150, 82];
          case 20: return [16, 70, 34];
          case 21: return [16, 52, 120];
          case 22: return [112, 88, 62];
          case 23: return [60, 88, 52];
          case 24: return [120, 84, 48];
          default: return [86, 122, 60];
        }
      }
    };

    renderTacticalTileMapOnCanvas(ctx, CANVAS_SIZE, CANVAS_SIZE, layerData.grid, layerData.z, getTileColor);

    // Subtle crosshair on selected empty terrain tile
    if (selectedTile) {
      const tx = selectedTile.x * SCALE + 1;
      const ty = selectedTile.y * SCALE + 1;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx - 6, ty - 6, 12, 12);
      ctx.beginPath();
      ctx.moveTo(tx - 10, ty);
      ctx.lineTo(tx + 10, ty);
      ctx.moveTo(tx, ty - 10);
      ctx.lineTo(tx, ty + 10);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Props
    for (const prop of layerData.props || []) {
      const px = (prop.pos ? prop.pos[0] : 128) * SCALE;
      const py = (prop.pos ? prop.pos[1] : 128) * SCALE;
      const isSelected = selectedProp?.id === prop.id;
      drawPropSpriteOnCanvas(ctx, prop, px, py, isSelected ? 22 : 16, isSelected);
    }

    // Draw NPCs
    for (const npc of layerData.npcs || []) {
      const nx = (npc.pos ? npc.pos[0] : 128) * SCALE;
      const ny = (npc.pos ? npc.pos[1] : 128) * SCALE;
      const isSelected = selectedNpc?.id === npc.id;
      const fallbackFill =
        npc.role?.toLowerCase().includes('guard') || npc.role?.toLowerCase().includes('commander')
          ? '#3b82f6'
          : npc.role?.toLowerCase().includes('bandit') || npc.role?.toLowerCase().includes('rogue')
          ? '#ef4444'
          : npc.tags?.some((t) => t.includes('Predator'))
          ? '#f97316'
          : '#10b981';
      drawPortraitTokenOnCanvas(
        ctx,
        { id: npc.id, name: npc.name, species: npc.species, role: npc.role },
        nx,
        ny,
        isSelected ? 13 : 10,
        fallbackFill,
        isSelected ? '#facc15' : '#ffffff',
        isSelected
      );
    }

    // Draw 4 Party Tokens
    if (partySession && partySession.members) {
      for (let i = 0; i < partySession.members.length; i++) {
        const m = partySession.members[i];
        const mx = (m.pos ? m.pos[0] : 128) * SCALE;
        const my = (m.pos ? m.pos[1] : 128) * SCALE;
        const isCurrentTurn = partySession.turnIndex === i;
        const isSelected = selectedMemberId === m.id;

        if (isCurrentTurn) {
          ctx.beginPath();
          ctx.arc(mx, my, 19, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.fill();
        }

        drawPortraitTokenOnCanvas(
          ctx,
          { id: m.id, name: m.name, species: m.species, role: m.role },
          mx,
          my,
          isCurrentTurn || isSelected ? 15 : 12,
          m.color || '#f59e0b',
          isSelected ? '#38bdf8' : isCurrentTurn ? '#facc15' : '#ffffff',
          isCurrentTurn || isSelected,
          m.badge || m.name?.[0]
        );
      }
    }
  }, [layerData, selectedProp, selectedNpc, selectedMemberId, selectedTile, partySession, spriteReady]);

  // Precise click inspection (supports zoom/pan and empty terrain inspection)
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.moved) return;
    const canvas = canvasRef.current;
    if (!canvas || !layerData) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(255, Math.floor(((e.clientX - rect.left) / rect.width) * 256)));
    const clickY = Math.max(0, Math.min(255, Math.floor(((e.clientY - rect.top) / rect.height) * 256)));
    const rawX = ((e.clientX - rect.left) / rect.width) * 256;
    const rawY = ((e.clientY - rect.top) / rect.height) * 256;

    // Shrink hit radius when zoomed in so adjacent objects can be picked cleanly
    const hitRadius = Math.max(2.5, 8 / zoom);

    const findNearest = <T extends { pos?: [number, number] }>(items: T[]): { item: T; d: number } | null => {
      let best: { item: T; d: number } | null = null;
      for (const it of items) {
        const d = Math.hypot((it.pos?.[0] ?? 128) - rawX, (it.pos?.[1] ?? 128) - rawY);
        if (d <= hitRadius && (!best || d < best.d)) best = { item: it, d };
      }
      return best;
    };

    const bestMember = findNearest<any>(partySession?.members || []);
    const bestNpc = findNearest(layerData.npcs || []);
    const bestProp = findNearest(layerData.props || []);

    const candidates = [
      bestMember ? { kind: 'member' as const, ...bestMember } : null,
      bestNpc ? { kind: 'npc' as const, ...bestNpc } : null,
      bestProp ? { kind: 'prop' as const, ...bestProp } : null,
    ].filter((c): c is NonNullable<typeof c> => Boolean(c));

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.d - b.d);
      const winner = candidates[0]!;
      setSelectedTile(null);
      if (winner.kind === 'member') {
        setSelectedMemberId(winner.item.id);
        setSelectedNpc(null);
        setSelectedProp(null);
      } else if (winner.kind === 'npc') {
        setSelectedNpc(winner.item);
        setSelectedProp(null);
        setSelectedMemberId(null);
      } else {
        setSelectedProp(winner.item);
        setSelectedNpc(null);
        setSelectedMemberId(null);
      }
      return;
    }

    // Empty terrain tile clicked -> show full ground tile & nearby surroundings telemetry
    const gridIdx = clickY * 256 + clickX;
    const tileId = layerData.grid?.[gridIdx] ?? 0;
    const info = describeTerrainTile(tileId, layerData.z);
    setSelectedProp(null);
    setSelectedNpc(null);
    setSelectedMemberId(null);
    setSelectedTile({
      x: clickX,
      y: clickY,
      z: layerData.z,
      tileId,
      tileName: info.name,
      coverNote: info.coverNote,
    });
  };

  const executeManualAction = async () => {
    const text = actionInput.trim();
    if (!text) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      const chosenPlayerId = Number(partySession?.members?.[partySession?.turnIndex]?.id ?? activePlayerId) || undefined;
      const res = await fetch('/api/dm/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionText: text,
          ...(chosenPlayerId ? { playerId: chosenPlayerId } : {}),
          playerPos: partySession?.members?.[partySession?.turnIndex]?.pos || [128, 128]
        })
      });
      const data = res.ok ? await res.json() : { error: `Action failed (HTTP ${res.status})` };
      setActionResult(data);
      await loadLayer(zLayerRef.current);
    } catch (err: any) {
      setActionResult({ error: err.message || 'Manual action failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const selectedMember = partySession?.members?.find((m: any) => m.id === selectedMemberId) || null;
  const activeMember = partySession?.members?.[partySession?.turnIndex] || null;
  const historyList: any[] = Array.isArray(partySession?.history) ? partySession.history : [];
  const storyChangeLog = historyList.flatMap((h: any) =>
    (h.storyChanges || []).map((change: string) => ({
      round: h.round,
      turn: h.turn,
      characterName: h.characterName,
      change
    }))
  );

  // Embedded pane mode (Dashboard overview card)
  if (embedded) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#0a0f1d', color: '#f8fafc', overflow: 'hidden' }}>
        <div style={{ padding: '6px 10px', background: '#0f172a', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ⚔️ {layerData?.name || `Cell #${cellId} (${rx}, ${ry})`}
          </span>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {[1, 0, -1].map((z) => (
              <button
                key={z}
                onClick={() => setZLayer(z)}
                style={{
                  background: zLayer === z ? '#0284c7' : '#020617',
                  color: zLayer === z ? '#fff' : '#94a3b8',
                  border: '1px solid #334155',
                  padding: '2px 6px',
                  borderRadius: 4,
                  fontSize: 10,
                  cursor: 'pointer'
                }}
              >
                {z === 1 ? 'Upper' : z === 0 ? 'Surface' : 'Below'}
              </button>
            ))}
            <button onClick={handleClose} style={{ background: '#334155', color: '#fff', border: 'none', padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
              ⤢ Full view
            </button>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 8, gap: 6, overflow: 'hidden' }}>
          <div
            ref={viewportRef}
            onWheel={(e) => {
              e.preventDefault();
              applyZoom(zoom * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX, e.clientY);
            }}
            style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 6, overflow: 'hidden', border: '1px solid #1e293b', background: '#020617', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <canvas
              ref={canvasRef}
              width={512}
              height={512}
              onClick={handleCanvasClick}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                imageRendering: 'pixelated',
                cursor: 'crosshair',
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center'
              }}
            />
          </div>
          {(selectedNpc || selectedProp || selectedTile) && (
            <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 4, padding: '4px 8px', fontSize: 10, color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {selectedNpc ? `NPC: ${selectedNpc.name} (${selectedNpc.role}) HP ${selectedNpc.hp}/${selectedNpc.maxHp}` :
               selectedProp ? `Prop: ${selectedProp.name} HP ${selectedProp.hp}/${selectedProp.maxHp}` :
               selectedTile ? `Tile (${selectedTile.x},${selectedTile.y}): ${selectedTile.tileName}` : ''}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(4, 7, 15, 0.94)',
      backdropFilter: 'blur(8px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 12
    }}>
      <div style={{
        background: '#080d1a',
        border: '1px solid #1e293b',
        borderRadius: 10,
        width: '98vw',
        maxWidth: 1680,
        height: '95vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
        overflow: 'hidden',
        color: '#f8fafc'
      }}>
        {/* Focused Header */}
        <div style={{
          padding: '10px 16px',
          background: '#0f172a',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>⚔️</span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#38bdf8' }}>
                {layerData?.name || `Sector Cell #${cellId} (${rx}, ${ry})`}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                Cell #{cellId} • Region Tile ({rx}, {ry}) • 256×256 Map • {layerData?.npcs?.length || 0} NPCs • {layerData?.props?.length || 0} Props
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', background: '#020617', padding: 3, borderRadius: 6, border: '1px solid #334155' }}>
              {[
                { z: 1, label: 'Z = +1 Upper' },
                { z: 0, label: 'Z = 0 Surface' },
                { z: -1, label: 'Z = -1 Below' }
              ].map((item) => (
                <button
                  key={item.z}
                  onClick={() => setZLayer(item.z)}
                  style={{
                    background: zLayer === item.z ? '#0284c7' : 'transparent',
                    color: zLayer === item.z ? '#fff' : '#94a3b8',
                    border: 'none',
                    padding: '4px 10px',
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: zLayer === item.z ? 700 : 500,
                    cursor: 'pointer'
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleClose}
              title="Close Tactical View"
              style={{
                background: '#334155',
                color: '#fff',
                border: 'none',
                width: 30,
                height: 30,
                borderRadius: '50%',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 14
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Main Workspace: Left (Zoom Map + Dedicated Info Panel) | Right (3 Panels: Actions, GM/NPC Convos, Local Story) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '500px 1fr',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden'
        }}>
          {/* LEFT COLUMN: Zoomable Map + Dedicated Selection Info Panel */}
          <div style={{
            padding: 12,
            borderRight: '1px solid #1e293b',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            background: '#040711',
            minHeight: 0,
            overflow: 'hidden'
          }}>
            {/* Zoom Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#94a3b8' }}>
              <span>Click map to inspect (scroll to zoom, drag to pan)</span>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <button
                  onClick={() => applyZoom(zoom / 1.35)}
                  disabled={zoom <= 1}
                  style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 4, padding: '2px 7px', cursor: 'pointer', fontWeight: 700 }}
                >
                  −
                </button>
                <span style={{ minWidth: 40, textAlign: 'center', fontWeight: 700, color: '#38bdf8' }}>{zoom.toFixed(1)}×</span>
                <button
                  onClick={() => applyZoom(zoom * 1.35)}
                  disabled={zoom >= 6}
                  style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 4, padding: '2px 7px', cursor: 'pointer', fontWeight: 700 }}
                >
                  +
                </button>
                <button
                  onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
                  style={{ background: '#0f172a', color: '#94a3b8', border: '1px solid #334155', borderRadius: 4, padding: '2px 6px', cursor: 'pointer', fontSize: 10 }}
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Map Viewport */}
            <div
              ref={viewportRef}
              onWheel={(e) => {
                e.preventDefault();
                applyZoom(zoom * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX, e.clientY);
              }}
              onMouseDown={(e) => {
                dragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: pan.x,
                  origY: pan.y,
                  moved: false
                };
              }}
              onMouseMove={(e) => {
                if (!dragRef.current.active || zoom <= 1) return;
                const dx = e.clientX - dragRef.current.startX;
                const dy = e.clientY - dragRef.current.startY;
                if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
                setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
              }}
              onMouseUp={() => { dragRef.current.active = false; }}
              onMouseLeave={() => { dragRef.current.active = false; }}
              style={{
                position: 'relative',
                width: 476,
                height: 476,
                borderRadius: 8,
                overflow: 'hidden',
                border: '2px solid #1e293b',
                background: '#020617',
                flexShrink: 0,
                cursor: zoom > 1 ? 'grab' : 'crosshair'
              }}
            >
              {loading && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 4,
                  background: 'rgba(4, 7, 17, 0.75)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#38bdf8',
                  fontSize: 13,
                  fontWeight: 600
                }}>
                  ⏳ Loading Sector...
                </div>
              )}
              {error && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 4,
                  background: 'rgba(127, 29, 29, 0.88)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fecaca',
                  padding: 16,
                  fontSize: 12
                }}>
                  {error}
                </div>
              )}
              <canvas
                ref={canvasRef}
                width={512}
                height={512}
                onClick={handleCanvasClick}
                style={{
                  width: 472,
                  height: 472,
                  imageRendering: 'pixelated',
                  display: 'block',
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center'
                }}
              />
            </div>

            {/* DEDICATED INFO PANEL (Props, NPCs, Party Members, or Empty Ground Tile) */}
            <div style={{
              flex: 1,
              minHeight: 0,
              background: '#0a0f1d',
              border: '1px solid #1e293b',
              borderRadius: 8,
              padding: 10,
              overflowY: 'auto',
              fontSize: 11
            }}>
              <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: 6, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                🔎 Selection Info
              </div>

              {selectedMember && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <PortraitSprite
                    id={selectedMember.id}
                    name={selectedMember.name}
                    species={selectedMember.species}
                    role={selectedMember.role}
                    size={48}
                    borderColor={selectedMember.color || '#38bdf8'}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: selectedMember.color || '#38bdf8', fontSize: 13 }}>
                      {selectedMember.name} · {selectedMember.role}
                    </div>
                    <div style={{ color: '#94a3b8', marginTop: 2 }}>
                      {selectedMember.species} • Pos: ({selectedMember.pos?.[0]}, {selectedMember.pos?.[1]}) • Gold: {selectedMember.gold ?? 50}g
                    </div>
                    <div style={{ color: '#e2e8f0', marginTop: 4 }}>
                      HP: <strong>{selectedMember.hp}/{selectedMember.maxHp}</strong> • Composure: <strong>{selectedMember.composure}/{selectedMember.maxComposure}</strong> • Stamina: <strong>{selectedMember.stamina}/{selectedMember.maxStamina}</strong> • Focus: <strong>{selectedMember.focus}/{selectedMember.maxFocus}</strong>
                    </div>
                    <div style={{ color: '#cbd5e1', marginTop: 4 }}>
                      Weapon: <strong>{selectedMember.weapon}</strong> ({String(selectedMember.weaponStat || '').toUpperCase()}) • Armor: <strong>{selectedMember.armor}</strong>
                    </div>
                    <div style={{ color: '#cbd5e1', marginTop: 4, lineHeight: 1.4 }}>
                      <div><strong>Persona:</strong> {selectedMember.persona}</div>
                      <div><strong>Tactical Goal:</strong> {selectedMember.tacticalGoal}</div>
                    </div>
                  </div>
                </div>
              )}

              {selectedProp && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <PropSprite prop={selectedProp} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: '#fbbf24', fontSize: 13 }}>
                      {selectedProp.name || selectedProp.id}
                    </div>
                    <div style={{ color: '#94a3b8', marginTop: 2 }}>
                      Pos: ({selectedProp.pos?.[0]}, {selectedProp.pos?.[1]}) • HP: {selectedProp.hp ?? 30}/{selectedProp.maxHp ?? 30}
                    </div>
                    <div style={{ color: '#a78bfa', marginTop: 2 }}>
                      Tags: {visibleTags(selectedProp.tags || []).join(', ') || 'none'}
                    </div>
                    {selectedProp.description && (
                      <div style={{ color: '#cbd5e1', marginTop: 4, fontStyle: 'italic' }}>
                        "{selectedProp.description}"
                      </div>
                    )}
                    {selectedProp.injected_item && (
                      <div style={{ color: '#38bdf8', marginTop: 4, fontWeight: 600 }}>
                        Plot Item: {selectedProp.injected_item}
                      </div>
                    )}
                    {selectedProp.sub_map_target && (
                      <div style={{ color: '#ec4899', marginTop: 4, fontWeight: 600 }}>
                        Sub-Map POE: {selectedProp.sub_map_target}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedNpc && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <PortraitSprite
                    id={selectedNpc.id}
                    name={selectedNpc.name}
                    species={selectedNpc.species}
                    role={selectedNpc.role}
                    size={48}
                    borderColor="#38bdf8"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: 13 }}>
                      {selectedNpc.name} ({selectedNpc.role || 'Citizen'})
                    </div>
                    <div style={{ color: '#94a3b8', marginTop: 2 }}>
                      Faction: {selectedNpc.faction || 'Neutral'} • Disposition: <strong>{selectedNpc.disposition ?? 0}</strong> • HP: {selectedNpc.hp ?? 20}/{selectedNpc.maxHp || 20} • Composure: {selectedNpc.composure ?? 12}/{selectedNpc.maxComposure ?? 12} • Pos: ({selectedNpc.pos?.[0]}, {selectedNpc.pos?.[1]})
                    </div>
                    {(selectedNpc.equippedWeapon || selectedNpc.equippedArmor) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4, fontSize: 10, color: '#cbd5e1' }}>
                        {selectedNpc.equippedWeapon && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <EquipmentSprite itemName={selectedNpc.equippedWeapon} kind="weapon" size={16} />
                            <span>{selectedNpc.equippedWeapon}</span>
                          </span>
                        )}
                        {selectedNpc.equippedArmor && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <EquipmentSprite itemName={selectedNpc.equippedArmor} kind="armor" size={16} />
                            <span>{selectedNpc.equippedArmor}</span>
                          </span>
                        )}
                      </div>
                    )}
                    {selectedNpc.foeStack && !selectedNpc.foeStack.isBoss && (
                      <div style={{ color: '#fbbf24', marginTop: 3, fontSize: 10, fontWeight: 600 }}>
                        Cards: {(selectedNpc.foeStack.cards || []).reduce((s: number, c: any) => s + (c.copies || 0), 0)} • Resolve: {selectedNpc.foeStack.resolve}/{selectedNpc.foeStack.maxResolve} ({selectedNpc.foeStack.status})
                      </div>
                    )}
                    <div style={{ color: '#a78bfa', marginTop: 2 }}>
                      Tags: {visibleTags(selectedNpc.tags || []).join(', ') || 'none'}
                    </div>
                    {(selectedNpc.want || selectedNpc.flaw || selectedNpc.lineWontCross) && (
                      <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px solid #1e293b', fontSize: 10, color: '#cbd5e1', lineHeight: 1.35 }}>
                        {selectedNpc.want && <div><strong style={{ color: '#38bdf8' }}>Want:</strong> {selectedNpc.want}</div>}
                        {selectedNpc.flaw && <div><strong style={{ color: '#f59e0b' }}>Flaw:</strong> {selectedNpc.flaw}</div>}
                        {selectedNpc.lineWontCross && <div><strong style={{ color: '#f87171' }}>Line:</strong> {selectedNpc.lineWontCross}</div>}
                      </div>
                    )}
                    {npcLife && (npcLife.summary.length > 0 || npcLife.events.length > 0) && (
                      <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid #1e293b', fontSize: 10, color: '#cbd5e1', lineHeight: 1.4 }}>
                        <div style={{ color: '#e2e8f0', fontWeight: 700, marginBottom: 2 }}>
                          Life · age {npcLife.age}{npcLife.townName ? ` · ${npcLife.townName}` : ''}
                        </div>
                        {npcLife.summary.map((line, i) => <div key={i}>• {line}</div>)}
                        {npcLife.events.length > 0 && (
                          <>
                            <button
                              onClick={() => setLifeOpen((o) => !o)}
                              style={{ marginTop: 4, background: 'none', border: 'none', color: '#38bdf8', cursor: 'pointer', padding: 0, fontSize: 10 }}
                            >
                              {lifeOpen ? '▾ Hide timeline' : `▸ Story timeline (${npcLife.events.length})`}
                            </button>
                            {lifeOpen && (
                              <div style={{ marginTop: 3, maxHeight: 110, overflowY: 'auto' }}>
                                {npcLife.events.map((e, i) => (
                                  <div key={i} style={{ display: 'flex', gap: 6 }}>
                                    <span style={{ color: '#64748b', minWidth: 50 }}>Day {e.tick}</span>
                                    <span>{LIFE_ICONS[e.kind] || '·'} {e.text}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedTile && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: 13 }}>
                    Terrain Tile ({selectedTile.x}, {selectedTile.y}) · Z = {selectedTile.z}
                  </div>
                  <div style={{ color: '#e2e8f0' }}>
                    <strong>Surface:</strong> {selectedTile.tileName} <span style={{ color: '#64748b' }}>(Tile #{selectedTile.tileId})</span>
                  </div>
                  <div style={{ color: '#cbd5e1' }}>
                    <strong>Tactical Property:</strong> {selectedTile.coverNote}
                  </div>
                  {activeMember?.pos && (
                    <div style={{ color: '#94a3b8' }}>
                      <strong>Distance from {activeMember.name}:</strong>{' '}
                      {Math.round(Math.hypot(selectedTile.x - activeMember.pos[0], selectedTile.y - activeMember.pos[1]) * 0.5)}m
                      {' '}({Math.round(Math.hypot(selectedTile.x - activeMember.pos[0], selectedTile.y - activeMember.pos[1]))} tiles)
                    </div>
                  )}
                  <div style={{ color: '#94a3b8', marginTop: 2 }}>
                    <strong>Nearby within 12 tiles:</strong>{' '}
                    {[
                      ...(layerData?.npcs || [])
                        .filter((n) => Math.hypot((n.pos?.[0] ?? 128) - selectedTile.x, (n.pos?.[1] ?? 128) - selectedTile.y) <= 12)
                        .map((n) => n.name),
                      ...(layerData?.props || [])
                        .filter((p) => Math.hypot((p.pos?.[0] ?? 128) - selectedTile.x, (p.pos?.[1] ?? 128) - selectedTile.y) <= 12)
                        .map((p) => p.name)
                    ].join(', ') || 'Empty ground'}
                  </div>
                </div>
              )}

              {!selectedMember && !selectedProp && !selectedNpc && !selectedTile && (
                <div style={{ color: '#94a3b8', lineHeight: 1.5 }}>
                  <div>Click any <strong>party token</strong>, <strong>NPC</strong>, <strong>prop</strong>, or <strong>empty ground tile</strong> on the map to inspect it here.</div>
                  {layerData?.features && Object.keys(layerData.features).length > 0 && (
                    <div style={{ marginTop: 6, color: '#64748b', fontSize: 10 }}>
                      Sector traits: {Object.entries(layerData.features)
                        .filter(([, v]) => v !== null && v !== false && typeof v !== 'object')
                        .slice(0, 6)
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: 3 Purpose-Built Panels */}
          <div style={{
            padding: 12,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gridTemplateRows: '1.15fr 0.85fr',
            gap: 10,
            minHeight: 0,
            overflow: 'hidden',
            background: '#090e1a'
          }}>
            {/* PANEL 1: Turn Controls & Player Actions Log */}
            <div style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              overflow: 'hidden'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: '#38bdf8' }}>
                    🎮 Turns, Auto-Play & Player Actions Log
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>
                    Round {partySession?.round ?? 1} · Enc Round {partySession?.encounterRound ?? 0} ({partySession?.encounterSeconds ?? 0}s) · Active:{' '}
                    <strong style={{ color: activeMember?.color || '#f59e0b' }}>{activeMember?.name ?? '—'}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => stepPartySession()}
                    disabled={partyStepLoading}
                    style={{
                      background: partyStepLoading ? '#475569' : '#10b981',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 4,
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: partyStepLoading ? 'wait' : 'pointer'
                    }}
                  >
                    {partyStepLoading ? '⏳ Ollama...' : '▶ Next Turn'}
                  </button>
                  <button
                    onClick={() => setAutoPlay(!autoPlay)}
                    style={{
                      background: autoPlay ? '#ef4444' : '#2563eb',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 4,
                      padding: '4px 9px',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {autoPlay ? '⏸ Pause' : '⚡ Auto-Play'}
                  </button>
                  <button
                    onClick={initPartySession}
                    disabled={partyStepLoading}
                    style={{
                      background: '#1e293b',
                      color: '#cbd5e1',
                      border: '1px solid #334155',
                      borderRadius: 4,
                      padding: '4px 8px',
                      fontSize: 11,
                      cursor: 'pointer'
                    }}
                  >
                    🔄 Reset
                  </button>
                  <button
                    onClick={() => setShowManualInput((v) => !v)}
                    style={{
                      background: showManualInput ? '#0284c7' : '#020617',
                      color: '#cbd5e1',
                      border: '1px solid #334155',
                      borderRadius: 4,
                      padding: '4px 7px',
                      fontSize: 10,
                      cursor: 'pointer'
                    }}
                  >
                    ✍️ Manual
                  </button>
                </div>
              </div>

              {/* Clickable Compact Party Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, marginBottom: 8 }}>
                {(partySession?.members || []).map((m: any, idx: number) => {
                  const isCurrent = partySession?.turnIndex === idx;
                  const isInspected = selectedMemberId === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        setSelectedMemberId(m.id);
                        setSelectedNpc(null);
                        setSelectedProp(null);
                        setSelectedTile(null);
                      }}
                      style={{
                        textAlign: 'left',
                        background: isCurrent ? '#1e293b' : '#020617',
                        border: `1px solid ${isInspected ? '#38bdf8' : isCurrent ? m.color : '#1e293b'}`,
                        borderRadius: 5,
                        padding: '4px 6px',
                        fontSize: 10,
                        cursor: 'pointer',
                        color: '#e2e8f0'
                      }}
                    >
                      <div style={{ fontWeight: 700, color: m.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {isCurrent ? '▶ ' : ''}{m.name.split(' ')[0]}
                      </div>
                      <div style={{ color: '#94a3b8', fontSize: 9 }}>
                        HP {m.hp}/{m.maxHp} · CMP {m.composure}
                      </div>
                    </button>
                  );
                })}
              </div>

              {showManualInput && (
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <input
                    type="text"
                    value={actionInput}
                    onChange={(e) => setActionInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') executeManualAction(); }}
                    placeholder="Manual DM /action (e.g. 'Talk to Doran Stone-Biter about the blockade')"
                    style={{ flex: 1, background: '#020617', border: '1px solid #334155', borderRadius: 4, padding: '5px 8px', color: '#f8fafc', fontSize: 11 }}
                  />
                  <button
                    onClick={executeManualAction}
                    disabled={actionLoading}
                    style={{ background: '#38bdf8', color: '#0f172a', border: 'none', borderRadius: 4, padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                  >
                    {actionLoading ? '...' : 'Run'}
                  </button>
                </div>
              )}

              {partyError && (
                <div style={{ background: '#450a0a', border: '1px solid #ef4444', borderRadius: 5, padding: 6, fontSize: 10, color: '#fecaca', marginBottom: 6 }}>
                  <strong>❌ Failed [{partyError.stage || 'error'}]:</strong> {partyError.message}
                </div>
              )}

              {actionResult && (
                <div style={{ background: '#020617', border: '1px solid #38bdf8', borderRadius: 5, padding: 6, fontSize: 10, color: '#e2e8f0', marginBottom: 6 }}>
                  <strong>Manual GM Result:</strong> {actionResult.narrativeResponse || actionResult.narrative || actionResult.error}
                </div>
              )}

              {/* Scrollable Player Actions Log + AI Prompt Context */}
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: '#020617', border: '1px solid #1e293b', borderRadius: 6, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {historyList.length === 0 ? (
                  <div style={{ color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 24 }}>
                    No turns yet. Click <strong>▶ Next Turn</strong> or <strong>⚡ Auto-Play</strong>.
                  </div>
                ) : (
                  [...historyList].reverse().map((h: any, revIdx: number) => {
                    const origIdx = historyList.length - 1 - revIdx;
                    const isAiOpen = expandedAiIdx === origIdx;
                    return (
                      <div key={origIdx} style={{ background: '#0f172a', borderLeft: `3px solid ${h.success ? '#10b981' : '#f59e0b'}`, borderRadius: 4, padding: 7, fontSize: 11 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                          <span style={{ fontWeight: 800, color: '#f8fafc' }}>
                            [R{h.round}:T{h.turn}] {h.characterName}
                          </span>
                          {h.resolvedIntent && (
                            <span style={{
                              fontSize: 9,
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: 3,
                              background: h.resolvedIntent.targetId ? '#1e293b' : '#451a03',
                              color: h.resolvedIntent.targetId ? '#38bdf8' : '#fbbf24'
                            }}>
                              {h.resolvedIntent.category} · {h.resolvedIntent.verb} → {h.resolvedIntent.targetName}
                            </span>
                          )}
                        </div>
                        <div style={{ color: '#93c5fd', fontStyle: 'italic', marginBottom: 2 }}>
                          "{h.dialogue}"
                        </div>
                        <div style={{ color: '#cbd5e1' }}>
                          <strong>Action:</strong> {h.action}
                        </div>
                        {h.aiContext && (
                          <div style={{ marginTop: 4 }}>
                            <button
                              onClick={() => setExpandedAiIdx(isAiOpen ? null : origIdx)}
                              style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0, fontSize: 10 }}
                            >
                              {isAiOpen ? '▾ Hide Player Table Context' : '▸ Inspect Player Table Inputs (Scene, Table Log & Sight)'}
                            </button>
                            {isAiOpen && (
                              <pre style={{ marginTop: 4, padding: 6, background: '#020617', border: '1px solid #1e293b', borderRadius: 4, fontSize: 9, color: '#94a3b8', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
{`GM Opening Scene: ${h.aiContext.openingScene || 'None'}
Table Feed:
${(h.aiContext.tableFeed || []).join('\n') || '(First turn after arrival)'}
Visible NPCs: ${(h.aiContext.visibleNpcs || h.aiContext.nearbyNpcs || []).join(', ') || 'None'}
Visible Props: ${(h.aiContext.visibleProps || h.aiContext.nearbyProps || []).join(', ') || 'None'}
${h.aiContext.tacticalSight}`}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* PANEL 2: GM Responses & Player / NPC Conversations */}
            <div style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              overflow: 'hidden'
            }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: '#fbbf24' }}>
                  💬 GM Responses & Player / NPC Conversations
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>
                  Exact opposed roll math, GM mechanics log, direct NPC replies, and world narration
                </div>
              </div>

              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: '#020617', border: '1px solid #1e293b', borderRadius: 6, padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {partySession?.openingScene && (
                  <div style={{ background: '#172554', border: '1px solid #3b82f6', borderLeft: '3px solid #fbbf24', borderRadius: 5, padding: 8, fontSize: 11 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontWeight: 800, color: '#fbbf24' }}>
                        🎬 GM Opening Scene (Arrival · {partySession.locationTitle || `Cell #${cellId}`})
                      </span>
                      <span style={{ fontSize: 9, color: '#93c5fd', fontWeight: 700 }}>ROUND 0</span>
                    </div>
                    <div style={{ color: '#f1f5f9', lineHeight: 1.45 }}>
                      {partySession.openingScene}
                    </div>
                    {partySession.openingSceneContext && (
                      <div style={{ marginTop: 5 }}>
                        <button
                          onClick={() => setExpandedOpeningGm((v) => !v)}
                          style={{ background: 'none', border: 'none', color: '#93c5fd', cursor: 'pointer', padding: 0, fontSize: 10 }}
                        >
                          {expandedOpeningGm ? '▾ Hide Opening GM Allowlist & Read-Only Story Points' : '▸ Inspect Opening GM Packet (Allowlist + Story Points)'}
                        </button>
                        {expandedOpeningGm && (
                          <pre style={{ marginTop: 4, padding: 6, background: '#020617', border: '1px solid #1e293b', borderRadius: 4, fontSize: 9, color: '#cbd5e1', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {partySession.openingSceneContext}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {historyList.length === 0 && !partySession?.openingScene ? (
                  <div style={{ color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 24 }}>
                    GM responses, NPC dialogue, and roll breakdowns appear here each turn.
                  </div>
                ) : (
                  [...historyList].reverse().map((h: any, revIdx: number) => {
                    const origIdx = historyList.length - 1 - revIdx;
                    const r = h.rollOutcome || {};
                    const atkRoll = r.attackerRoll ?? r.playerRoll ?? 0;
                    const atkStat = r.attackerStatVal ?? r.playerStatVal ?? 0;
                    const atkMod = r.attackerMod ?? 0;
                    const atkTotal = r.attackerTotal ?? (atkRoll + atkStat + atkMod);
                    const defTotal = r.defenderTotal ?? r.dcOrDefenderRoll ?? 0;
                    const isGmOpen = expandedGmIdx === origIdx;

                    return (
                      <div key={origIdx} style={{ background: '#0f172a', borderLeft: `3px solid ${h.success ? '#22c55e' : '#ef4444'}`, borderRadius: 4, padding: 8, fontSize: 11 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontWeight: 700, color: '#e2e8f0' }}>
                            [R{h.round}:T{h.turn}] {h.characterName} → {h.npcTargetName || h.resolvedIntent?.targetName || 'Scene'}
                          </span>
                          <span style={{ fontSize: 9, fontWeight: 800, color: h.success ? '#22c55e' : '#ef4444' }}>
                            {h.success ? 'SUCCESS' : 'FAILED'}
                          </span>
                        </div>

                        {/* Player Quote */}
                        <div style={{ color: '#93c5fd', marginBottom: 4 }}>
                          <strong>{h.characterName}:</strong> "{h.dialogue}"
                        </div>

                        {/* NPC Spoken Reply (previously hidden!) */}
                        {h.npcDialogue && (
                          <div style={{ background: '#172554', border: '1px solid #1d4ed8', borderRadius: 4, padding: '5px 8px', color: '#fef08a', marginBottom: 5 }}>
                            <strong>{h.npcTargetName || 'NPC'} replies:</strong> {h.npcDialogue}
                          </div>
                        )}

                        {/* GM Mechanics / Roll Banner */}
                        <div style={{ background: '#020617', padding: '3px 6px', borderRadius: 3, fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>
                          🎲 1d12 ({atkRoll}) + Stat ({atkStat}){atkMod ? ` + Mod (${atkMod})` : ''} = <strong style={{ color: '#f8fafc' }}>{atkTotal}</strong> vs Guard/DC <strong style={{ color: '#f8fafc' }}>{defTotal}</strong>
                          {r.injuryPoints ? ` · ${r.injuryPoints} dmg` : ''}
                          {h.systemLog && (
                            <div style={{ color: '#64748b', marginTop: 2, fontSize: 9 }}>{h.systemLog}</div>
                          )}
                        </div>

                        {/* GM Narration */}
                        <div style={{ color: '#e2e8f0', lineHeight: 1.4 }}>
                          <strong style={{ color: '#fbbf24' }}>GM:</strong> {h.narrative}
                        </div>

                        {h.gmContext && (
                          <div style={{ marginTop: 4 }}>
                            <button
                              onClick={() => setExpandedGmIdx(isGmOpen ? null : origIdx)}
                              style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0, fontSize: 10 }}
                            >
                              {isGmOpen ? '▾ Hide GM World Context' : '▸ Inspect GM Context Packet'}
                            </button>
                            {isGmOpen && (
                              <pre style={{ marginTop: 4, padding: 6, background: '#020617', border: '1px solid #1e293b', borderRadius: 4, fontSize: 9, color: '#94a3b8', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                {h.gmContext}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* PANEL 3 (Spans bottom row): Local Story Info & Live Story Changes */}
            <div style={{
              gridColumn: '1 / -1',
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 8,
              padding: 10,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              minHeight: 0,
              overflow: 'hidden'
            }}>
              {/* Left Half: Local Arc & Open Threads */}
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: '#a855f7', marginBottom: 6 }}>
                  📜 Local Story & Active Sector Threads
                </div>
                <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
                  {partySession?.activeStoryArc && (
                    <div style={{
                      background: partySession.activeStoryArc.resolved ? '#064e3b' : '#020617',
                      border: `1px solid ${partySession.activeStoryArc.resolved ? '#10b981' : '#6366f1'}`,
                      borderRadius: 6,
                      padding: 8,
                      fontSize: 11
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, color: partySession.activeStoryArc.resolved ? '#34d399' : '#c084fc' }}>
                          {partySession.activeStoryArc.resolved ? '✅ RESOLVED: ' : 'Active Arc: '}
                          {partySession.activeStoryArc.arc_id}
                          {partySession.activeStoryArc.directorSource && (
                            <span style={{ marginLeft: 6, fontSize: 9, color: '#94a3b8', fontWeight: 600 }}>
                              [{partySession.activeStoryArc.directorSource === 'ollama' ? 'Story AI' : 'Procedural'}]
                            </span>
                          )}
                        </span>
                        <span style={{ fontSize: 10, color: '#94a3b8' }}>
                          Phase {partySession.activeStoryArc.active_phase ?? 1}/{partySession.activeStoryArc.beats?.length || 1} · Progress {partySession.activeStoryArc.decisiveSuccessCount ?? 0}/3
                        </span>
                      </div>
                      <div style={{ color: '#e2e8f0', marginTop: 3, fontStyle: 'italic' }}>
                        "{partySession.activeStoryArc.hookSummary || partySession.activeStoryArc.inciting_incident}"
                      </div>
                      {partySession.activeStoryArc.beats?.[(partySession.activeStoryArc.active_phase || 1) - 1] && (
                        <div style={{ marginTop: 4, color: '#38bdf8', fontSize: 10 }}>
                          <strong>Beat {partySession.activeStoryArc.active_phase || 1} Objective:</strong> {partySession.activeStoryArc.beats[(partySession.activeStoryArc.active_phase || 1) - 1].objective}
                        </div>
                      )}
                      {(partySession.activeStoryArc.spotlightedNpcs?.length || partySession.activeStoryArc.spotlightedProps?.length) ? (
                        <div style={{ marginTop: 4, color: '#cbd5e1', fontSize: 10 }}>
                          <strong>Focus Cast/Props:</strong> {[...(partySession.activeStoryArc.spotlightedNpcs || []), ...(partySession.activeStoryArc.spotlightedProps || [])].join(', ')}
                        </div>
                      ) : null}
                      {partySession.activeStoryArc.resolution && (
                        <div style={{ marginTop: 4, color: '#a7f3d0', fontSize: 10 }}>
                          <strong>Outcome:</strong> {partySession.activeStoryArc.resolution}
                        </div>
                      )}
                    </div>
                  )}

                  {openThreadsLive.length === 0 ? (
                    <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: 6, padding: 8, fontSize: 11, color: '#64748b' }}>
                      No open threads in Cell #{cellId} ({rx}, {ry}).
                    </div>
                  ) : (
                    openThreadsLive.map((t: any) => (
                      <div key={t.id} style={{ background: '#020617', border: `1px solid ${t.state === 'escalated' ? '#dc2626' : '#6b21a8'}`, borderRadius: 6, padding: 8, fontSize: 11 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontWeight: 800, color: '#e9d5ff' }}>#{t.id} · {t.question}</span>
                          <span style={{ fontSize: 10, color: '#facc15', flexShrink: 0 }}>
                            {String(t.state || 'open').toUpperCase()} · {t.clock}/{t.clock_max}
                          </span>
                        </div>
                        <div style={{ color: '#94a3b8', fontSize: 10, marginTop: 2 }}>{t.stakes}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right Half: Live Local Story Changes */}
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: '#34d399', marginBottom: 6 }}>
                  ⚡ Live Story & Scene State Changes ({storyChangeLog.length})
                </div>
                <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: '#020617', border: '1px solid #1e293b', borderRadius: 6, padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {storyChangeLog.length === 0 ? (
                    <div style={{ color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 20 }}>
                      State mutations (thread clock updates, objective progress, NPC disposition/tags, loot, prop damage) appear here as turns unfold.
                    </div>
                  ) : (
                    [...storyChangeLog].reverse().map((item, i) => (
                      <div key={i} style={{ background: '#0f172a', borderLeft: '3px solid #34d399', borderRadius: 3, padding: '4px 8px', fontSize: 11, color: '#e2e8f0' }}>
                        <span style={{ color: '#64748b', fontSize: 10, marginRight: 6 }}>
                          [R{item.round}:T{item.turn} {item.characterName.split(' ')[0]}]
                        </span>
                        {item.change}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
