import type { Delta } from "../../deltas/types.js";

export interface ArbitrageBurg {
  burgId: number;
  name: string;
  cellId: number;
  pop: number;
  food: number;
  wealth: number;
  hasMerchant: boolean;
  tags?: readonly string[] | undefined;
}

export interface ArbitrageNeighbor {
  burg: ArbitrageBurg;
  hops: number;
}

export interface ArbitrageTarget {
  destBurgId: number;
  destName: string;
  hops: number;
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  travelCost: number;
  expectedProfit: number;
}

export interface ArbitrageShipment {
  id: number;
  originBurgId: number;
  destBurgId: number;
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  remainingTicks: number;
}

/**
 * Local reserve-ratio price curve for food:
 * - Cheap when surplus > 10 days (floors at 0.4)
 * - Baseline 1.0 between 5 and 10 days
 * - Expensive when scarce < 5 days or #Famine / #AgriculturalCrisis is active
 */
export function computeLocalFoodPrice(burg: {
  food: number;
  pop: number;
  tags?: readonly string[] | undefined;
}): number {
  const pop = Math.max(1, burg.pop);
  const reserveDays = burg.food / pop;
  let price = 1.0;

  if (reserveDays > 10) {
    price = Math.max(0.4, 1.0 - (reserveDays - 10) * 0.03);
  } else if (reserveDays < 5) {
    price = 1.0 + (5 - reserveDays) * 0.35;
  }

  const tags = burg.tags || [];
  if (tags.includes("#Famine") || tags.includes("#AgriculturalCrisis")) {
    price += 0.8;
  }

  return Math.round(price * 100) / 100;
}

/**
 * Bounded-horizon merchant arbitrage target selector (zero global omniscience).
 * Inspects ONLY directly connected trade-route burgs (hops <= 2) passed in `neighbors`.
 */
export function selectMerchantArbitrageTarget(input: {
  origin: ArbitrageBurg;
  neighbors: ArbitrageNeighbor[];
  minProfitMargin?: number | undefined;
}): ArbitrageTarget | null {
  const { origin, neighbors } = input;
  const minMargin = input.minProfitMargin ?? 0.25;
  const originPop = Math.max(1, origin.pop);
  const safeReserve = originPop * 8;
  if (origin.food <= safeReserve) return null;

  const availableSurplus = Math.floor(origin.food - safeReserve);
  if (availableSurplus < 20) return null;

  const buyPrice = computeLocalFoodPrice(origin);
  let best: ArbitrageTarget | null = null;

  for (const edge of neighbors) {
    if (edge.hops < 1 || edge.hops > 2) continue;
    const dest = edge.burg;
    if (dest.burgId === origin.burgId) continue;

    const sellPrice = computeLocalFoodPrice(dest);
    const travelCost = Math.round(edge.hops * 0.15 * 100) / 100;
    const spread = sellPrice - buyPrice - travelCost;
    if (spread <= minMargin) continue;

    const affordableQty = Math.floor(Math.max(0, dest.wealth) / Math.max(0.1, sellPrice));
    const quantity = Math.min(availableSurplus, 120, Math.max(0, affordableQty));
    if (quantity < 10) continue;

    const expectedProfit = Math.round(quantity * spread);
    if (expectedProfit <= 0) continue;

    if (!best || expectedProfit > best.expectedProfit) {
      best = {
        destBurgId: dest.burgId,
        destName: dest.name,
        hops: edge.hops,
        quantity,
        buyPrice,
        sellPrice,
        travelCost,
        expectedProfit,
      };
    }
  }

  return best;
}

/**
 * Advances active physical arbitrage shipments and dispatches new local-horizon
 * shipments from surplus burgs with active merchants.
 */
export function stepMerchantArbitrage(params: {
  burgs: ArbitrageBurg[];
  connectionsByBurg: Map<number, ArbitrageNeighbor[]>;
  activeShipments: ArbitrageShipment[];
  nextShipmentId?: number | undefined;
}): {
  newShipments: ArbitrageShipment[];
  activeShipments: ArbitrageShipment[];
  deltas: Delta[];
} {
  const deltas: Delta[] = [];
  const stillInTransit: ArbitrageShipment[] = [];
  const burgById = new Map<number, ArbitrageBurg>(params.burgs.map((b) => [b.burgId, b]));

  // 1. Advance in-transit physical cargo
  for (const s of params.activeShipments) {
    const nextRemaining = s.remainingTicks - 1;
    if (nextRemaining <= 0) {
      const sellTotal = Math.round(s.quantity * s.sellPrice);
      const buyTotal = Math.round(s.quantity * s.buyPrice);
      const profit = Math.max(0, sellTotal - buyTotal);
      const dest = burgById.get(s.destBurgId);
      const destSpend = dest ? Math.min(Math.max(0, dest.wealth), sellTotal) : sellTotal;

      deltas.push({
        kind: "burg.adjust",
        burgId: s.destBurgId,
        food: s.quantity,
        wealth: -destSpend,
      });
      if (profit > 0) {
        deltas.push({
          kind: "burg.adjust",
          burgId: s.originBurgId,
          wealth: profit,
        });
      }
    } else {
      stillInTransit.push({ ...s, remainingTicks: nextRemaining });
    }
  }

  // 2. Dispatch new physical cargo from surplus burgs with merchants using bounded local horizon
  let nextId = params.nextShipmentId ?? 1;
  const newShipments: ArbitrageShipment[] = [];
  const sortedBurgs = [...params.burgs].sort((a, b) => a.burgId - b.burgId);

  for (const origin of sortedBurgs) {
    if (!origin.hasMerchant) continue;
    if (origin.food <= Math.max(1, origin.pop) * 10) continue;

    const neighbors = params.connectionsByBurg.get(origin.burgId) || [];
    const target = selectMerchantArbitrageTarget({ origin, neighbors });
    if (!target) continue;

    const buyTotal = Math.round(target.quantity * target.buyPrice);
    deltas.push({
      kind: "burg.adjust",
      burgId: origin.burgId,
      food: -target.quantity,
      wealth: buyTotal,
    });

    const shipment: ArbitrageShipment = {
      id: nextId++,
      originBurgId: origin.burgId,
      destBurgId: target.destBurgId,
      quantity: target.quantity,
      buyPrice: target.buyPrice,
      sellPrice: target.sellPrice,
      remainingTicks: target.hops,
    };
    newShipments.push(shipment);
    stillInTransit.push(shipment);
  }

  return { newShipments, activeShipments: stillInTransit, deltas };
}
