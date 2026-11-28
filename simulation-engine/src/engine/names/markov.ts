/**
 * Letter-pattern name generator (the way Azgaar builds names from a name base). It learns which letter follows
 * each pair of letters in a set of seed names, then walks those odds to make new names that *sound* like the set.
 *
 * `novel` chains never return one of their seeds as it is: their seeds are real-world place names kept only for
 * their sound. Every chain refuses the reserved canon names (dragons, Magistars, captains) and anything human.
 */
import { isReservedName } from "../canon/reservedNames";

const START = "^";
const END = "$";
const ORDER = 2;

export interface Chain {
  next: Map<string, string[]>;
  seeds: readonly string[];
  seedSet: Set<string>;
  min: number;
  max: number;
  novel: boolean;
}

export function buildChain(seeds: readonly string[], opts: { min?: number; max?: number; novel?: boolean } = {}): Chain {
  const clean = seeds.map((s) => s.trim()).filter((s) => s.length >= 2);
  const next = new Map<string, string[]>();
  for (const s of clean) {
    const w = START.repeat(ORDER) + s.toLowerCase() + END;
    for (let i = ORDER; i < w.length; i++) {
      const key = w.slice(i - ORDER, i);
      let arr = next.get(key);
      if (!arr) next.set(key, (arr = []));
      arr.push(w[i]!);
    }
  }
  const lens = clean.map((s) => s.length).sort((a, b) => a - b);
  return {
    next,
    seeds: clean,
    seedSet: new Set(clean.map((s) => s.toLowerCase())),
    min: opts.min ?? Math.max(3, lens[Math.floor(lens.length * 0.1)] ?? 3),
    max: opts.max ?? Math.min(14, lens[Math.floor(lens.length * 0.9)] ?? 10),
    novel: opts.novel ?? false,
  };
}

function capitalize(s: string): string {
  return s.replace(/(^|[\s-])([a-z])/g, (_m, sep: string, c: string) => sep + c.toUpperCase());
}

function walk(chain: Chain, rng: () => number): string {
  let ctx = START.repeat(ORDER);
  let out = "";
  for (let guard = 0; guard < 40; guard++) {
    const opts = chain.next.get(ctx);
    if (!opts || opts.length === 0) break;
    let c = opts[Math.floor(rng() * opts.length) % opts.length]!;
    // Too short to end yet: take another option if there is one.
    if (c === END && out.length < chain.min) c = opts.find((o) => o !== END) ?? END;
    if (c === END) return out.replace(/[-' ]+$/, "").replace(/^[-' ]+/, "");
    out += c;
    // Too long: throw it away rather than cut it mid-sound ("Amerstb").
    if (out.length > chain.max) return "";
    ctx = (ctx + c).slice(-ORDER);
  }
  return "";
}

function acceptable(chain: Chain, name: string): boolean {
  if (name.length < chain.min || name.length > chain.max) return false;
  if (/(.)\1\1/.test(name)) return false; // no "sss"
  if (/[-']{2}/.test(name)) return false;
  if (chain.novel && chain.seedSet.has(name.toLowerCase())) return false;
  return !isReservedName(name);
}

/** A new name in the chain's sound. Falls back to a seed (non-novel chains) or a seed-safe splice. */
export function generate(chain: Chain, rng: () => number): string {
  for (let i = 0; i < 16; i++) {
    const n = walk(chain, rng);
    if (acceptable(chain, n)) return capitalize(n);
  }
  if (!chain.novel) {
    const s = chain.seeds[Math.floor(rng() * chain.seeds.length) % chain.seeds.length]!;
    if (!isReservedName(s)) return s;
  }
  // Last resort: the front of one seed and the back of another, which no seed list holds whole.
  const a = chain.seeds[Math.floor(rng() * chain.seeds.length) % chain.seeds.length]!;
  const b = chain.seeds[Math.floor(rng() * 7919) % chain.seeds.length]!;
  const spliced = a.slice(0, Math.ceil(a.length / 2)) + b.slice(Math.floor(b.length / 2)).toLowerCase();
  return isReservedName(spliced) || chain.seedSet.has(spliced.toLowerCase()) ? spliced + "an" : spliced;
}
