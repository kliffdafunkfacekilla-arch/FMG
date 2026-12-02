import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { flushDirtyState, loadFullWorld } from "../../src/engine/core/dbSync.js";
import { createDirtyTracker, reduce } from "../../src/engine/core/reduce.js";
import type { Delta } from "../../src/engine/deltas/types.js";
import { closeTestPool, withTestTransaction } from "../helpers/dbHarness.js";

describe("dbSync Round-Trip Parity (reduce -> flushDirtyState -> loadFullWorld)", () => {
  after(async () => {
    await closeTestPool();
  });

  it("persists every DirtyTracker collection accurately and reloads identically", async () => {
    await withTestTransaction(async (client) => {
      const before = await loadFullWorld(client);
      const dirty = createDirtyTracker(before);

      const firstBurg = Array.from(before.mutable.burgs.values())[0]!;
      const firstCellId = before.static.cellIds[0]!;
      const firstCitizen = Array.from(before.mutable.citizens.values())[0]!;
      const firstFaction = Array.from(before.mutable.factions.values())[0]!;
      const firstUnit = Array.from(before.mutable.factionUnits.values())[0]!;
      const firstParagon = Array.from(before.mutable.paragons.values())[0]!;
      const firstOutlaw = Array.from(before.mutable.outlaws.values())[0]!;
      const firstLair = Array.from(before.mutable.lairs.values())[0]!;
      const firstMarket = Array.from(before.mutable.markets.values())[0]!;
      const firstCommodity = Array.from(before.mutable.commodityPrices.values())[0]!;
      const firstGrove = Array.from(before.mutable.groves.values())[0]!;
      const firstWard = Array.from(before.mutable.ancientWards.values())[0];

      const deltas: Delta[] = [
        { kind: "burg.adjust", burgId: firstBurg.burgId, food: 42, wealth: 77, unrest: 5 },
        { kind: "cell.adjust", cellId: firstCellId, ecoPlants: -3.5, ecoBlight: 4.5 },
        { kind: "tags.add", target: { kind: "cell", cellId: firstCellId }, tags: ["#ChaosSurge"] },
        { kind: "tags.add", target: { kind: "citizen", citizenId: firstCitizen.citizenId }, tags: ["#RumorCarrier"] },
        { kind: "faction.update", factionId: firstFaction.id, treasuryDelta: 250 },
        { kind: "factionUnit.update", unitId: firstUnit.id, count: Math.max(1, firstUnit.count + 5), status: firstUnit.status },
        { kind: "paragon.setCorruption", paragonId: firstParagon.id, corruptionScore: 37 },
        { kind: "outlawFaction.adjust", outlawId: firstOutlaw.id, wealthDelta: 33, heatDelta: 4 },
        { kind: "fringeLair.update", lairId: firstLair.id, heat: Math.min(100, firstLair.heat + 7) },
        { kind: "market.setGoods", marketId: firstMarket.id, goods: { ...firstMarket.goods, test_good: { price: 12, stock: 99, refStock: 50 } } },
        { kind: "grove.adjust", groveId: firstGrove.id, sealDelta: -6 },
        {
          kind: "standing.adjust",
          subjectRef: `faction:${firstFaction.id}`,
          partyRef: "party:1",
          delta: 12,
          reason: "roundtrip test",
          tick: 1,
        },
        { kind: "burgStockpile.setInventory", burgId: firstBurg.burgId, inventory: { iron: 17 } },
        { kind: "event.log", tick: 1, type: "ROUNDTRIP_TEST", message: "Roundtrip parity check", tier: "MINOR", burgId: firstBurg.burgId },
      ];
      if (firstCommodity) {
        deltas.push({
          kind: "commodity.set",
          commodity: firstCommodity.commodity,
          currentPrice: firstCommodity.currentPrice + 2,
          globalSupply: firstCommodity.globalSupply + 10,
          globalDemand: firstCommodity.globalDemand + 5,
          lastUpdatedTick: 1,
        });
      }
      if (firstWard) {
        deltas.push({ kind: "ancientWard.discharge", wardId: firstWard.id, tick: 1 });
      }

      reduce(before, deltas, dirty);
      await flushDirtyState(client, before, dirty, "dbSyncRoundTrip", 1);

      const after = await loadFullWorld(client);

      assert.equal(after.mutable.burgs.get(firstBurg.burgId)!.food, before.mutable.burgs.get(firstBurg.burgId)!.food);
      assert.equal(after.mutable.burgs.get(firstBurg.burgId)!.wealth, before.mutable.burgs.get(firstBurg.burgId)!.wealth);
      assert.ok(after.mutable.cellTags.get(firstCellId)?.has("#ChaosSurge"));
      assert.ok(after.mutable.citizens.get(firstCitizen.citizenId)!.traits.includes("#RumorCarrier"));
      assert.equal(after.mutable.factions.get(firstFaction.id)!.treasury, before.mutable.factions.get(firstFaction.id)!.treasury);
      assert.equal(after.mutable.factionUnits.get(firstUnit.id)!.count, before.mutable.factionUnits.get(firstUnit.id)!.count);
      assert.equal(after.mutable.paragons.get(firstParagon.id)!.corruptionScore, 37);
      assert.equal(after.mutable.outlaws.get(firstOutlaw.id)!.wealth, before.mutable.outlaws.get(firstOutlaw.id)!.wealth);
      assert.equal(after.mutable.lairs.get(firstLair.id)!.heat, before.mutable.lairs.get(firstLair.id)!.heat);
      assert.equal((after.mutable.markets.get(firstMarket.id)!.goods as any).test_good.stock, 99);
      if (firstCommodity) {
        assert.equal(after.mutable.commodityPrices.get(firstCommodity.commodity)!.currentPrice, before.mutable.commodityPrices.get(firstCommodity.commodity)!.currentPrice);
      }
      assert.equal(after.mutable.groves.get(firstGrove.id)!.sealStrength, before.mutable.groves.get(firstGrove.id)!.sealStrength);
      if (firstWard) {
        assert.equal(after.mutable.ancientWards.get(firstWard.id)!.isCharged, false);
      }
      assert.equal(after.mutable.standing.get(`faction:${firstFaction.id}\0party:1`)!.value, before.mutable.standing.get(`faction:${firstFaction.id}\0party:1`)!.value);
      assert.equal(after.mutable.stockpiles.get(firstBurg.burgId)!.iron, 17);
    });
  });
});
