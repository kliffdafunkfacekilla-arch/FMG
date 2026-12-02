/**
 * The naming sheet in code (engine/names/peoples.ts, from docs/naming_sheet_draft.md):
 * 1. Every people makes thousands of names, none of them a reserved canon name, a human, or a real place unchanged.
 * 2. The sheet's rules hold: Ursine "of <home>", Hounds sky + coat, every Canopy name carries a tangle word,
 *    Guerrilla warriors "of the <tribe>", Avian titles.
 * 3. Families pass down only where the sheet says they do; familyName reads every shape.
 * 4. Crew, order and cult names: Drop-Corps handles, Mandate links, drink-names and their corruption.
 * 5. Every species tag in the test world is named by a real people, and town books know their town and culture.
 */
import assert from "node:assert/strict";
import pool from "../../src/db/pool.js";
import { mulberry32 } from "../../src/engine/rng.js";
import { isReservedName } from "../../src/engine/canon/reservedNames.js";
import {
  PEOPLES, HOUND_COAT, HOUND_SKY, TANGLE_WORDS, peopleFor, dropCorpsHandle, mandateLinkName, cultDrinkName, corruptName,
  wardenSwornName, CULTS,
} from "../../src/engine/names/peoples.js";
import { SOUND_SETS } from "../../src/engine/names/soundSets.js";
import { NameBook, familyName, loadTownNameBooks } from "../../src/engine/names/names.js";

async function main() {
  console.log("=== Testing the peoples' names (naming sheet) ===");
  const rng = mulberry32(20261127);

  // 1. Volume and canon safety.
  const realPlaces = new Set(Object.values(SOUND_SETS).flat().map((n) => n.replace(/[\s']/g, "").toLowerCase()));
  for (const p of Object.values(PEOPLES)) {
    const seen = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      const given = p.given.make(rng, {});
      const full = `${given} ${p.family ? p.family.make(rng, {}) : ""}`.trim();
      assert.ok(given.length >= 2, `${p.key}: empty given name`);
      assert.ok(!isReservedName(full), `${p.key}: reserved canon name generated: ${full}`);
      assert.ok(!/\bhumans?\b/i.test(full), `${p.key}: a human in a name: ${full}`);
      assert.ok(!/(.)\1\1\1/.test(given), `${p.key}: unreadable name ${given}`);
      if (p.given.fromRealPlaces) assert.ok(!realPlaces.has(given.toLowerCase()), `${p.key}: a real place handed out unchanged: ${given}`);
      seen.add(full.toLowerCase());
    }
    assert.ok(seen.size >= 60, `${p.key} only made ${seen.size} different names in 1500 tries`);
  }
  console.log(`1. ${Object.keys(PEOPLES).length} peoples, 1500 names each: no canon names, no humans, all readable... PASSED`);

  // 2. The sheet's rules.
  const sample = (key: string, ctx = {}) => {
    const p = PEOPLES[key]!;
    return Array.from({ length: 200 }, () => `${p.given.make(rng, ctx)} ${p.family ? p.family.make(rng, ctx) : ""}`.trim());
  };
  assert.ok(sample("bear", { town: "Snowpeak" }).every((n) => n.endsWith(" of Snowpeak")), "Ursine are named after their home (16 §5)");
  for (const n of sample("hound")) {
    const [sky, coat] = n.split(" ");
    assert.ok(HOUND_SKY.includes(sky!) && HOUND_COAT.includes(coat!), `a Hound name is sky + coat: ${n}`);
  }
  const tangle = new Set(TANGLE_WORDS.map((w) => w.toLowerCase()));
  for (const key of ["vulpine", "simian", "red-panda", "tarsier", "mongoose", "pangolin", "carpenter-ant", "ranidae", "sciurini"]) {
    for (const n of sample(key)) {
      assert.ok(n.toLowerCase().split(/[\s-]+/).some((w) => tangle.has(w)), `${key}: every Canopy name carries a tangle word: ${n}`);
    }
  }
  assert.ok(sample("guerrilla-cat").every((n) => / of the [A-Z][a-z]+-[A-Z][a-z]+$/.test(n)), "Guerrilla warriors go by warrior name + tribe");
  assert.ok(sample("avian").every((n) => / the [A-Z]/.test(n)), "Avians carry a title (16 §5)");
  console.log("2. Ursine homes, Hound sky and coat, Canopy tangle words, Guerrilla tribes, Avian titles... PASSED");

  // 3. Inheritance.
  const book = new NameBook([], { town: "Den-Keep" });
  const cub = book.make("Bear-Folk", rng, "of Snowpeak");
  assert.ok(cub.endsWith(" of Snowpeak"), `a cub keeps the family's home: ${cub}`);
  const chick = book.make("Avian", rng, "the Patient");
  assert.ok(!chick.endsWith("the Patient") || chick === "", `an Avian title is earned, not inherited: ${chick}`);
  assert.ok(/ the [A-Z]/.test(chick), `the chick still gets a title of its own: ${chick}`);
  const pup = book.make("Hound", rng, "Brindle");
  assert.ok(pup.endsWith(" Brindle"), `a pup keeps the coat: ${pup}`);
  assert.equal(familyName("Koda of Snowpeak"), "of Snowpeak");
  assert.equal(familyName("Brick of Queen Ahna's Sixth"), "of Queen Ahna's Sixth");
  assert.equal(familyName("Freki Storm-Fang the Younger"), "Storm-Fang");
  assert.equal(familyName("Dusk Brindle (Hunter)"), "Brindle");
  console.log("3. Families pass down where the sheet says (homes, coats), not titles; familyName reads every shape... PASSED");

  // 4. Crew, order and cult names.
  assert.ok(Array.from({ length: 50 }, () => dropCorpsHandle(rng)).every((h) => h.length > 2));
  assert.ok(Array.from({ length: 50 }, () => mandateLinkName(rng)).every((n) => /^[A-Z][\w-]*, [A-Z][a-z]+ Link$/.test(n)));
  assert.ok(Array.from({ length: 200 }, () => wardenSwornName(rng)).every((n) => n !== "Thrum"), "Thrum is a captain: no Warden-Sworn takes it");
  for (const cult of CULTS) assert.ok(cultDrinkName(cult, rng).length > 2, `${cult} has drink-names`);
  assert.match(cultDrinkName("identity", rng), /^the [A-Z][a-z]+ Unnamed$/);
  assert.deepEqual([0, 0.3, 0.6, 0.95].map((c) => corruptName("Slag-Heart", c)), ["Slag-Heart", "Slagg-Heart", "Slaggart", "Slaaa"]);
  console.log("4. Drop-Corps handles, Mandate links, Warden oaths, drink-names and their corruption... PASSED");

  // 5. The test world: every species tag has a people, and town books carry their town and culture.
  const tags = await pool.query(
    `SELECT DISTINCT k AS species FROM sim_burg_economy, jsonb_each_text(species_demographics::jsonb) AS j(k, v)`
  );
  const fallback = PEOPLES["seahorse"];
  const unnamed = tags.rows.map((r) => String(r.species)).filter((sp) => sp !== "Seahorse" && peopleFor(sp) === fallback);
  assert.deepEqual(unnamed, [], `species with no people of their own: ${unnamed.join(", ")}`);
  const towns = await pool.query(`SELECT burg_id FROM sim_burg_economy ORDER BY burg_id LIMIT 5`);
  const books = await loadTownNameBooks(pool, towns.rows.map((r) => Number(r.burg_id)));
  assert.ok([...books.values()].every((b) => typeof b.ctx.town === "string" && b.ctx.town.length > 0), "town books know their town");
  console.log(`5. All ${tags.rows.length} species tags in the test world have a people; town books know their town... PASSED`);

  console.log("\nALL NAMING TESTS PASSED");
}

main()
  .then(() => pool.end())
  .catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
