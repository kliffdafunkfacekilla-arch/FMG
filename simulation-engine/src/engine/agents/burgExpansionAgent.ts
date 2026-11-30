// ─────────────────────────────────────────────────────────────────────────────
//  Burg Expansion Agent
//  Handles both:
//  1. Outlying Regional Growth: Prosperous burgs establish satellite hamlets,
//     farming estates, logging camps, and watchtowers in adjacent cells.
//  2. Grand Faction Colonization: Rich factions fund frontier settlements.
// ─────────────────────────────────────────────────────────────────────────────

import { flushStepDeltas } from "../deltas/index.js";
import { getBurgLivingTotals } from "../entities/population.js";
import { adjustHeadcounts, transferCitizensBetweenBurgs } from "../entities/citizens.js";
import { loadBurgExpansion } from "../macro/burgExpansion/load.js";
import { stepBurgExpansion, uniqueBurgName, type SatelliteType } from "../macro/burgExpansion/step.js";

export { uniqueBurgName, type SatelliteType };

/** The trades a parent burg sends to found each kind of satellite (first choice; anyone fills the rest). */
const FOUNDER_TRADES: Record<SatelliteType, string[]> = {
  HAMLET: ["Farmer", "Miller", "Carpenter", "Baker", "Disenfranchised Laborer", "Stonemason"],
  FARMLAND: ["Farmer", "Miller", "Disenfranchised Laborer", "Brewmaster"],
  LOGGING: ["Carpenter", "Cooper", "Bowyer", "Tanner", "Disenfranchised Laborer"],
  WATCHTOWER: ["City Watchman", "Gate Sentry", "Armorer", "Bowyer", "Blacksmith"],
  // Underwater towns (macro/aquatic/peoples.ts): fishers, pearl-divers and sea-floor quarrymen.
  UNDERSEA: ["Fisherman"],
};

/**
 * Trades a satellite's founders take up on arrival. A land satellite's founders keep their trades (its parent has
 * farmers and woodcutters to send); a town under the sea can only fish and quarry the floor, so all its founders
 * take up those trades: four fishers to each quarryman, since only fishers feed it and quarrymen raise its stone.
 */
const ARRIVAL_TRADES: Partial<Record<SatelliteType, string[]>> = {
  UNDERSEA: ["Fisherman", "Fisherman", "Fisherman", "Fisherman", "Quarryman"],
};

/**
 * Moves real people (citizens) from the parent burg to a newly founded satellite: they are its founders.
 * Returns how many citizens went.
 */
export async function settleSatellite(
  client: any,
  parent: { burg_id: number; name: string },
  satellite: { burg_id: number; cell_id: number; name: string; type: SatelliteType; pioneers: number },
  tick: number = 0
): Promise<number> {
  const parentTotals = await getBurgLivingTotals(client, [parent.burg_id]);
  const pt = parentTotals.get(parent.burg_id);
  if (!pt || pt.people <= 0) return 0;

  // One record is one worker: always 12 people.
  const perRecord = 12;

  const { movedWorking, citizenIds } = await transferCitizensBetweenBurgs(
    client,
    parent.burg_id,
    satellite.burg_id,
    satellite.pioneers,
    FOUNDER_TRADES[satellite.type],
    ARRIVAL_TRADES[satellite.type],
    tick
  );
  // The founding moved `pioneers` of headcount; the citizens who went hold `movedWorking` working-age people (the
  // children who went with them are not in a headcount). Settle both towns on what the citizens hold using actual town ratios.
  const diff = Math.round(satellite.pioneers) - movedWorking;
  if (diff !== 0) {
    const satRow = (await client.query(`SELECT pop_null, pop_attuned FROM sim_burg_economy WHERE burg_id = $1`, [satellite.burg_id])).rows[0];
    const satNull = Number(satRow?.pop_null || 0);
    const satAtt = Number(satRow?.pop_attuned || 0);
    const satTot = satNull + satAtt;
    const nullShare = satTot > 0 ? satNull / satTot : 0.5;
    let dn = Math.round(diff * nullShare);
    let da = diff - dn;
    if (diff > 0 && satTot > 0) {
      // Clamp subtraction on satellite so total headcount adjustment matches without underflow.
      dn = Math.min(satNull, Math.max(0, dn));
      da = Math.min(satAtt, diff - dn);
      if (dn + da < diff && satNull - dn > 0) dn = Math.min(satNull, diff - da);
    }
    await adjustHeadcounts(client, new Map([
      [parent.burg_id, { n: dn, a: da }],
      [satellite.burg_id, { n: -dn, a: -da }],
    ]));
  }
  if (citizenIds.length === 0) return 0;

  await flushStepDeltas(client, "agent:burgExpansion", tick, [
    { kind: "burg.set", burgId: satellite.burg_id, fields: { record_unit: Math.round(perRecord) } },
  ]);

  // The citizens who went are the founders (every worker has a record): they carry where they came from.
  await client.query(
    `UPDATE population_demographics SET motivation = $2, birthplace = COALESCE(birthplace, $3) WHERE citizen_id = ANY($1::int[])`,
    [citizenIds, `Left ${parent.name} to help found ${satellite.name}.`, parent.name]
  );
  return citizenIds.length;
}

export async function runBurgExpansionAgent(client: any, tick: number, loreDate: string) {
  // Run expansion checks every 10 ticks
  if (tick % 10 !== 0) return;

  const snap = await loadBurgExpansion(client, tick, loreDate);
  const { deltas, founded } = stepBurgExpansion(snap, { random: Math.random });
  if (deltas.length === 0) return;

  const flushRes = await flushStepDeltas(client, "agent:burgExpansion", tick, deltas);
  const rejectedSatIds = new Set(
    flushRes.rejected
      .filter((r) => r.delta.kind === "burg.createSatellite")
      .map((r) => (r.delta as { burgId: number }).burgId)
  );

  for (const f of founded) {
    if (rejectedSatIds.has(f.burgId)) continue;
    const settlers = await settleSatellite(
      client,
      { burg_id: f.parentBurgId, name: f.parentName },
      {
        burg_id: f.burgId,
        cell_id: f.cellId,
        name: f.name,
        type: f.type,
        pioneers: f.pioneers,
      },
      tick
    );
    console.log(
      `[BurgExpansion] Founded satellite ${f.type} "${f.name}" (Burg #${f.burgId}) in Cell ${f.cellId} for parent ${f.parentName} with ${settlers} settler records`
    );
  }
}
