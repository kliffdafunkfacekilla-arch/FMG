/**
 * Garrisons and armies (docs/ECONOMY_AND_LAND_DESIGN.md §11.5). Pure, no database.
 *
 * 1. A town raises the most advanced company it may: its tier, its faction's knowledge, a school for mages.
 * 2. At war a faction orders companies from its towns, the largest first, one per 5,000 people; in peace it stands
 *    down regiments above its standing army.
 * 3. Raising takes goods; arms may be forged from metal or bought for coin.
 * 4. Soldiers who stand down become people again: home, abroad or bandit, and every one of them accounted for.
 */
import {
  ARMS_COIN,
  bestCompany,
  COMPANY_SIZE,
  eligibleCompanies,
  garrisonFor,
  orderSlots,
  PEACE_ARMY_SHARE,
  PEOPLE_PER_ORDER,
  raiseCost,
  reviewArmy,
  splitDisband,
  WAR_ARMY_SHARE,
  COMPANY_BY_KIND,
} from "../../src/engine/macro/military/army.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function main() {
  console.log("=== Testing armies ===");

  // 1. Which company.
  check(bestCompany({ urbanTier: 1, known: ["ranged", "mounted"], hasSchool: false }).kind === "infantry", "a small town raises foot soldiers");
  check(bestCompany({ urbanTier: 3, known: [], hasSchool: true }).kind === "infantry", "without knowledge, foot soldiers even in a city");
  check(bestCompany({ urbanTier: 3, known: ["ranged", "mounted", "mage"], hasSchool: false }).kind === "mounted", "a town raises riders; mages need a school");
  check(bestCompany({ urbanTier: 3, known: ["ranged", "mounted", "mage"], hasSchool: true }).kind === "mage", "with a school, battle-mages");
  check(bestCompany({ urbanTier: 4, known: ["ranged", "mounted", "mage", "airship"], hasSchool: true }).kind === "airship", "the great cities fly airships");
  check(eligibleCompanies({ urbanTier: 3, known: ["ranged", "mounted"], hasSchool: false }).map((c) => c.kind).join() === "mounted,ranged,infantry",
    "it falls back to lesser companies, down to foot");
  check(garrisonFor(2, false) === 96 && garrisonFor(1, false) === 0 && garrisonFor(4, true) === 0, "garrisons in villages and up, not hamlets or outposts");
  console.log("1. Each town raises the most advanced company it may... PASSED");

  // 2. Orders and stand-downs.
  check(orderSlots(PEOPLE_PER_ORDER * 4.6, 3, false) === 4 && orderSlots(200, 2, false) === 1 && orderSlots(200, 1, false) === 0 && orderSlots(90000, 4, true) === 0,
    "one company per PEOPLE_PER_ORDER people; hamlets and outposts raise none");
  const towns = [
    { burgId: 1, people: PEOPLE_PER_ORDER * 6, urbanTier: 3, isSatellite: false, openOrders: 0 },
    { burgId: 2, people: PEOPLE_PER_ORDER * 1.6, urbanTier: 3, isSatellite: false, openOrders: 0 },
    { burgId: 3, people: PEOPLE_PER_ORDER * 0.4, urbanTier: 2, isSatellite: false, openOrders: 0 },
  ];
  // A faction big enough to want 13 companies at war (3% of 41,600 is 1,248).
  const people = 41600;
  const war = reviewArmy({ atWar: true, people, army: 0, towns });
  check(Math.round((people * WAR_ARMY_SHARE) / COMPANY_SIZE) === 13 && war.orders.length === 8 && war.orders.slice(0, 3).join() === "1,2,3",
    `at war, 3% of 40,000 wants 13 companies; these towns have room for 8 (6 + 1 + 1), the largest first: ${war.orders}`);
  check(war.orders.filter((b) => b === 3).length === 1 && war.orders.filter((b) => b === 1).length === 6, "no town is asked for more than its share");
  const ordered = reviewArmy({ atWar: true, people, army: 0, towns: towns.map((t) => ({ ...t, openOrders: t.burgId === 1 ? 5 : 0 })) });
  check(ordered.orders.join() === "1,2,3", `a town busy with orders takes only what room it has left: ${ordered.orders}`);
  const nearly = reviewArmy({ atWar: true, people, army: 1150, towns });
  check(nearly.orders.length === 1, `companies are ordered only for what the army still lacks (98 more: one company): ${nearly.orders}`);
  const full = reviewArmy({ atWar: true, people, army: 1248, towns });
  check(full.orders.length === 0, "an army at strength orders nothing");
  const peace = reviewArmy({ atWar: false, people, army: 2000, towns });
  check(peace.orders.length === 0 && peace.standDown === 192, `in peace a tenth stands down, whole workers: ${peace.standDown}`);
  check(reviewArmy({ atWar: false, people, army: Math.floor(people * PEACE_ARMY_SHARE), towns }).standDown === 0, "the standing army stays");
  console.log("2. Factions order companies at war and stand them down in peace... PASSED");

  // 3. Costs.
  const foot = COMPANY_BY_KIND.get("infantry")!;
  check(raiseCost(foot, { arms: 8 }, 0)?.coin === 0, "finished arms");
  check(raiseCost(foot, { iron: 5, bronze: 3 }, 0)?.coin === 0, "or the metal to forge them");
  check(raiseCost(foot, { iron: 5 }, 100)?.coin === 3 * ARMS_COIN, "or coin for what is missing");
  check(raiseCost(foot, {}, 5) === null, "a poor town with no metal waits");
  const riders = COMPANY_BY_KIND.get("mounted")!;
  check(raiseCost(riders, { iron: 99, tack: 99 }, 999) === null, "no horses, no riders: coin buys only arms");
  console.log("3. Companies cost their goods; arms may be forged or bought... PASSED");

  // 4. Standing down.
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const d = splitDisband(960, rnd);
  check(d.home + d.abroad + d.bandit === 960, `every soldier is accounted for: ${JSON.stringify(d)}`);
  check(d.home > d.abroad && d.home > d.bandit && d.home % 12 === 0, "most go home, in whole workers");
  const odd = splitDisband(100, rnd);
  check(odd.home + odd.abroad + odd.bandit === 100, "odd numbers too");
  console.log("4. Soldiers who stand down become people again, every one... PASSED");

  console.log("\nALL ARMY TESTS PASSED");
}

main();
