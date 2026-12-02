/**
 * The one place people get their names. Each person belongs to a people (engine/names/peoples.ts, from the
 * author's naming sheet), which decides how its given names sound and what its family part is: a home, a coat,
 * a guild rank, a tribe. NameBook keeps a town's names unique: it remembers every name already used there and
 * redraws on a clash. A full name is always "<given> <family part>".
 */
import { peopleFor, type NameContext, type People } from "./peoples";

export type { NameContext, People } from "./peoples";

/** The people that names someone of this species (in this town's culture, when known). */
export function cultureFor(species: string, ctx: NameContext = {}): People {
  return peopleFor(species, ctx);
}

export function givenName(species: string, rng: () => number, ctx: NameContext = {}): string {
  return peopleFor(species, ctx).given.make(rng, ctx);
}

/** The family part ("of Snowpeak", "Brindle", "Anvil-Third"); empty for peoples with none. */
export function surname(species: string, rng: () => number, ctx: NameContext = {}): string {
  const p = peopleFor(species, ctx);
  return p.family ? p.family.make(rng, ctx) : "";
}

/** Roughly how many distinct full names a species can have (for tests and sanity). */
export function nameSpace(species: string, ctx: NameContext = {}): number {
  const p = peopleFor(species, ctx);
  return p.given.space * (p.family ? p.family.space : 1);
}

function fullName(species: string, rng: () => number, ctx: NameContext, family?: string): string {
  const p = peopleFor(species, ctx);
  const given = p.given.make(rng, ctx);
  const fam = family && p.inherits && p.family ? family : p.family ? p.family.make(rng, ctx) : "";
  return `${given} ${fam}`.trim();
}

const BYNAMES = ["the Younger", "the Elder", "of the Lower Ward", "of the Upper Ward", "the Second", "the Third"];

/**
 * Hands out names that are unique within one town (case-insensitive). Seed it with the names already used there,
 * and with the town's own name and map culture when known (some peoples are named for their home).
 * `make` keeps a family part when one is given (a newborn takes a parent's), unless that people's family part is
 * earned rather than inherited (an Avian's title): then the child gets its own.
 */
export class NameBook {
  private taken = new Set<string>();
  readonly ctx: NameContext;

  constructor(existing: Iterable<string> = [], ctx: NameContext = {}) {
    this.ctx = ctx;
    for (const n of existing) this.add(n);
  }

  add(name: string): void {
    this.taken.add(stripRole(name).toLowerCase());
  }

  has(name: string): boolean {
    return this.taken.has(stripRole(name).toLowerCase());
  }

  make(species: string, rng: () => number, family?: string): string {
    for (let i = 0; i < 24; i++) {
      const name = fullName(species, rng, this.ctx, family);
      if (!this.has(name)) { this.add(name); return name; }
    }
    // A crowded town: keep the name and tell the two apart the way people do.
    const base = fullName(species, rng, this.ctx, family);
    for (const by of BYNAMES) {
      const name = `${base} ${by}`;
      if (!this.has(name)) { this.add(name); return name; }
    }
    const name = `${base} ${this.taken.size}`;
    this.add(name);
    return name;
  }
}

/** One NameBook per town, seeded with every name already used there (the living and the dead). One query. */
export async function loadTownNameBooks(
  db: { query: (text: string, params?: any[]) => Promise<{ rows: any[] }> },
  burgIds: number[]
): Promise<Map<number, NameBook>> {
  const books = new Map<number, NameBook>();
  const ids = Array.from(new Set(burgIds.filter((b) => Number.isFinite(b)))).sort((a, b) => a - b);
  if (ids.length === 0) return books;
  try {
    const res = await db.query(
      `SELECT b.burg_id, b.name AS town_name, c.name AS culture, p.name AS citizen_name
         FROM sim_burg_economy b
         LEFT JOIN sim_cultures c ON c.id = b.culture_id
         LEFT JOIN population_demographics p ON p.settlement_id = b.burg_id
        WHERE b.burg_id = ANY($1::int[])`,
      [ids]
    );
    for (const r of res.rows) {
      const id = Number(r.burg_id);
      let book = books.get(id);
      if (!book) {
        book = new NameBook([], { town: r.town_name || undefined, culture: r.culture || undefined });
        books.set(id, book);
      }
      if (r.citizen_name) book.add(String(r.citizen_name));
    }
    for (const id of ids) if (!books.has(id)) books.set(id, new NameBook([], {}));
  } catch {
    // An older world without town cultures: names still work, just without the home and culture hints.
    for (const id of ids) books.set(id, new NameBook([], {}));
    const res = await db.query(
      `SELECT settlement_id, name FROM population_demographics WHERE settlement_id = ANY($1::int[])`,
      [ids]
    );
    for (const r of res.rows) books.get(Number(r.settlement_id))?.add(String(r.name || ""));
  }
  return books;
}

/** "Skye Feather-Bound (Baker)" -> "Skye Feather-Bound": map NPC names carry their profession. */
export function stripRole(name: string): string {
  return String(name || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

/** The family part of a full name ("Mara Ashwood" -> "Ashwood", "Koda of Snowpeak" -> "of Snowpeak"); bynames dropped. */
export function familyName(name: string): string {
  let rest = stripRole(name).replace(/\s+\d+$/, "");
  for (const by of BYNAMES) if (rest.endsWith(` ${by}`)) rest = rest.slice(0, -by.length - 1);
  const parts = rest.split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || "";
}
