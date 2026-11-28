/**
 * How each people of Ostraka names its own. The source of truth is docs/naming_sheet_draft.md and
 * docs/naming_seed_lists_draft.md (the author's review copies); this file is their working form.
 *
 * A full name is always "<given> <family>": the given name is one word (hyphens allowed), the family part is
 * whatever the people passes on (a place, a coat, a guild rank, a tribe) and may be several words or empty.
 * A child inherits the family part of a parent of the same people (see names.ts familyName).
 *
 * Crew, order and cult names (Drop-Corps handles, Mandate link names, worm-cult drink-names) sit on top of a birth
 * name; they're at the bottom of this file.
 */
import { buildChain, generate, type Chain } from "./markov";
import { PLACE_BASES, SOUND_SETS } from "./soundSets";

export type Rng = () => number;

export interface NameContext {
  /** The town's own name, for peoples named after their home ("Koda of Snowpeak"). */
  town?: string;
  /** The town's map culture ("Owl Archivists", "Guerrilla-Kin"), to tell peoples who share a species tag apart. */
  culture?: string;
}

export interface Part {
  make(rng: Rng, ctx: NameContext): string;
  /** Roughly how many different results this part can give (for tests and sanity). */
  space: number;
  /** Set on parts built from real-world sound sets: they must never hand out one of those places unchanged. */
  fromRealPlaces?: boolean;
}

export interface People {
  key: string;
  label: string;
  given: Part;
  /** The family part. Null: this people has no family name at all. */
  family: Part | null;
  /** False when the family part is earned, not inherited (an Avian's title, a croc's struggle-name): children get a new one. */
  inherits: boolean;
}

const L = (s: string): string[] => s.split(",").map((x) => x.trim()).filter(Boolean);

function pickFrom<T>(arr: readonly T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]!;
}

// ── Part builders ───────────────────────────────────────────────────────────────────────────────

const words = (list: readonly string[]): Part => ({ make: (r) => pickFrom(list, r), space: list.length });

const chainCache = new Map<string, Chain>();
function chainOf(id: string, seeds: readonly string[], opts: { min?: number; max?: number; novel?: boolean }): Chain {
  let c = chainCache.get(id);
  if (!c) chainCache.set(id, (c = buildChain(seeds, opts)));
  return c;
}

const REAL_PLACES = new Set(Object.values(SOUND_SETS).flat().map((n) => n.replace(/[\s']/g, "").toLowerCase()));

/** New names in the sound of one or more Okasha sound sets. Never a real place from any of the sets. */
function sound(sets: string[], opts: { min?: number; max?: number } = {}): Part {
  const seeds = sets.flatMap((s) => {
    const set = SOUND_SETS[s];
    if (!set) throw new Error(`unknown sound set ${s}`);
    return set.map((n) => n.replace(/[\s']/g, ""));
  });
  const id = `sound:${sets.join("+")}:${opts.min}:${opts.max}`;
  return {
    make: (r) => {
      const chain = chainOf(id, seeds, { ...opts, novel: true });
      // Novel against every real-world set, not just its own: "Villa" made from Finnic is still a real place.
      for (let i = 0; i < 8; i++) {
        const n = generate(chain, r);
        if (!REAL_PLACES.has(n.toLowerCase())) return n;
      }
      return generate(chain, r) + "e";
    },
    space: 3000,
    fromRealPlaces: true,
  };
}

/** The author's seed list: half the time a seed as written, half a new name in its sound. */
function seeded(id: string, list: readonly string[], opts: { min?: number; max?: number } = {}): Part {
  return {
    make: (r) => (r() < 0.5 ? pickFrom(list, r) : generate(chainOf(`seed:${id}`, list, { ...opts, novel: false }), r)),
    space: list.length * 6,
  };
}

const lit = (s: string): Part => ({ make: () => s, space: 1 });

function join(sep: string, ...parts: Part[]): Part {
  return {
    make: (r, c) => parts.map((p) => p.make(r, c)).filter(Boolean).join(sep),
    space: parts.reduce((n, p) => n * p.space, 1),
  };
}

function either(...parts: Part[]): Part {
  return { make: (r, c) => pickFrom(parts, r).make(r, c), space: parts.reduce((n, p) => n + p.space, 0) };
}

// Homes, houses and passes, picked by hand from the map's nation bases (which also list species and odd words).
const HOMES: Record<string, string[]> = {
  ursine: L("Snowpeak, Bear-Hold, Den-Keep, Frost-Roost, Winter-Hearth, Timber-Hall, Pine-Watch, Claw-Ridge, Shield-Arm, Shoulder-Keep, Honey-Vault, Amber-Hall, Glacier-Gate, Tundra-Watch, White-Ridge, Deep-Den, Warm-Hearth, North-Watch, Cold-Spring, Ice-Fall, Snow-Drift, Crag-Den, Oak-Hearth, Birch-Hall, Cedar-Keep, Spruce-Watch, Fir-Post, Cave-Hearth, Mountain-Den, High-Pass, Shield-Keep"),
  sylvan: L("Arbor-Prime, Sapling-Walk, Elder-Stand, Ancient-Wall, Bough-Gate, Leaf-Crown, Bark-Keep, Timber-Stride, Grove-March, Branch-Hold, Moss-Step, Oak-Stride, Ash-March, Elm-Stand, Yew-Keep, Willow-Walk, Birch-Stride, Alder-Hold, Rowan-Watch, Hazel-Gate, Beech-Hall, Maple-Crown, Linden-Stand, Poplar-Walk, Cypress-Keep, Briar-Wall, Thorn-Gate, Acorn-Vault, Seed-Keep, Resin-Hall, Verdant-March, Green-Walk, Forest-Heart, Deep-Wood, Old-Growth, Wild-Bough"),
  canopy: L("Vulpus-Prime, Twelve-Crowns, Vine-Bridge, Bough-Swing, Canopy-Walk, Treetop, Leaf-Shade, Fox-Den, Vixen-Hall, Kit-Run, Monkey-Leap, Simian-Hold, Howler-Peak, Sloth-Hang, Coati-Run, Civet-Track, Genet-Leap, Lemur-Call, Indri-Song, Loris-Creep"),
  heartland: L("Oakhaven, Glimmer-Eye, Sunbrand, Lantern-Gate, Dawn-Watch, Mill-Run, Great-River, Wheat-Field, Barley-Hill, Oat-Vale, Rye-Meadow, Clover-Down, Furrow-End, Harvest-Home, Stallion-Keep, Mare-Hall, Colt-Run, Filly-Brook, Signal-Tower, Bonfire-Hill, Mirror-Post, Pact-Stone"),
  river: L("Lake-City, Undine, Spring-Ghost, Pearl-Rice, Clean-Water, Mist-Wall, Rainbow-Marsh, Delta-Gate, Estuary, Confluence, Eddy-Pool, Current-Run, Channel-Keep, Shoal-Watch, Sandbar, Gravel-Bank, Reed-Bed, Lily-Pad, Minnow-Run, Carp-Pond, Trout-Stream, Salmon-Leap, Pike-Hole, Perch-Bank, Bass-Creek, Chub-Run, Dace-Brook, Shiner-Pool, Bream-Lake, Barbel-Ford, Lamprey-Weir"),
  valeroot: L("Valeroot, Flower-Valley, Thorn-Ring, Seed-Vault, Petal-Hall, Blossom-Gate, Bloom-Keep, Nectar-Pool, Calyx-Keep, Stem-Walk, Root-Deep, Bulb-Vault, Sprout-Gate, Bud-Keep, Bramble-Wall, Moss-Bank, Clover-Field, Lily-Vale, Tulip-Row, Orchid-Grove, Iris-Pool, Poppy-Field, Violet-Dell"),
  hive: L("Spire-Cities, Empress-Seat, Spun-Loft, Swarm-Keep, Comb-Vault, Wax-Hall, Hex-Cell, Nectar-Vat, Pollen-Bin, Drone-Roost, Queen-Spire, Larva-Comb, Brood-Nest, Sting-Gate, Buzz-Wall, Hum-Chamber, Amber-Comb, Golden-Wax, Sweet-Vault, Mead-Hall, Hornet-Keep, Wasp-Nest, Queen-Guard"),
  meridian: L("Bridge-City, Causeway, Blue-Route, Toll-House, Gate-Tower, Span-End, Arch-Keep, Pier-Fort, Pylon-Watch, Beacon-Light, Signal-Lamp, Lantern-Post, Channel-Gate, Strait-Keep, Narrows, Sound-Watch, Harbor-Chain, Atoll-Ring, Lagoon-Gate, Shoal-Beacon, Reef-Watch, Canal-Lock, Ferry-Slip, Barge-Pier, Tariff-Hall, Customs-Post, Excise-Gate, Trade-House, Factor-Keep, Broker-Hall, Moray-Hole, Eel-Vault"),
  deep: L("Abyssal-Trench, Sunken-Crown, Reef-City, Atoll-Keep, Lagoon-Wall, Kelp-Forest, Sargasso, Trench-Deep, Benthic-Hold, Pelagic-Watch, Abyss-Gate, Brine-Pool, Cold-Seep, Black-Smoker, White-Smoker, Basalt-Floor, Calcite-Spire, Nacre-Hall, Conch-Spire, Urchin-Wall, Polyp-Reef, Sponge-Vault, Oyster-Bank"),
  ember: L("Hidden-Lagoon, Devils-Island, Crater-Clan, Beach-Ruse, Volcano-Rim, Caldera-Lake, Lava-Tube, Pumice-Beach, Basalt-Cliff, Cinder-Cone, Geyser-Basin, Ash-Fall, Scoria-Ridge, Obsidian-Flow, Crater-Wall, Sulfur-Vent, Palm-Cove, Tidal-Pool, Sea-Arch, Smuggler-Creek, Rebel-Camp, Exile-Haven, Ember-Hearth, Ash-Ward"),
  fuvuiku: L("Ivory-Pass, Three-Peaks, Horn-Crag, Toll-Gate, Rhino-Ground, Goat-Ledge, Switchback, Hairpin-Turn, Scree-Slope, Talus-Field, Boulder-Wall, Granite-Face, Shale-Ridge, Slate-Crag, Marble-Pass, Gneiss-Peak, Schist-Wall, Charge-Line, Phalanx-Post, Company-Hall, Contract-Keep, Garrison-Fort, Watchtower, Gatehouse, Outpost, Checkpoint, Border-Post, Customs-Gate"),
};

/** "of <home>": the town when we know it, else a place from the people's nation base in the map. */
function homeOf(home: string): Part {
  const places = HOMES[home] || [];
  return {
    make: (r, c) => `of ${c.town && c.town.trim() ? c.town.trim() : pickFrom(places, r)}`,
    space: Math.max(1, places.length),
  };
}

const placeFrom = (home: string): Part => words(HOMES[home] || [home]);

const ORDINALS = L("First, Second, Third, Fourth, Fifth, Sixth, Seventh, Eighth, Ninth, Tenth, Eleventh, Twelfth");
const NUMBERS = L("Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten, Eleven, Twelve");
const THREES = L("Three, Six, Nine, Twelve, Eighteen, Twenty-Four, Thirty-Six");

// ── Shared word lists from the sheet ────────────────────────────────────────────────────────────

export const TANGLE_WORDS = L("Vine, Palm, Mist, Fern, Frond, Liana, Moss, Orchid, Bough, Sap, Drip, Rain, Root, Creeper, Canopy, Bloom, Husk, Pod, Thorn, Mango, Cocoa, Bamboo, Reed, Tangle");
const tangle = words(TANGLE_WORDS);

export const HOUND_SKY = L("Fog, Hail, Gale, Thaw, Frost, Drizzle, Dust-Storm, Thunder, Still-Air, Sleet, Dawn, First-Light, Noon, Dusk, Gloaming, Midnight, Late-Night, Early-Thaw, High-Summer, Leaf-Fall, Deep-Winter, Dry-Season, Long-Rain, Hail-Morning, Late-Thaw, Noon-Drought, Fog-Dawn, Frost-Dusk, Thunder-Noon, Sleet-Night");
export const HOUND_COAT = L("Brindle, Merle, Blue-Tick, Tan-Point, Saddle-Back, Wire-Coat, Smooth, Piebald, Sable, White-Blaze, Black-Mask, Spotted, Grizzle");

// ── The peoples ─────────────────────────────────────────────────────────────────────────────────

/** Family parts that are earned, not passed down. */
const EARNED = new Set(["mycelian", "caldera-lizard", "stone-scale", "owl", "lynx", "mantis", "brink-folk", "porcupine", "otter", "moonflower", "cactus-kin", "chameleon", "snake", "croc", "shark", "ember-ghoul", "avian", "avian-grounded", "blast-mason", "rhino"]);
const P = (key: string, label: string, given: Part, family: Part | null): People => ({ key, label, given, family, inherits: !EARNED.has(key) });

export const PEOPLES: Record<string, People> = Object.fromEntries(
  [
    // The Reliance
    P("mycelian", "Mushroom-folk", sound(["finnic"], { max: 8 }), join(" ", lit("of the"), words(ORDINALS), lit("Spore"))),

    // The Iron Caldera
    P("caldera-lizard", "Lizard-Folk", sound(["turkish", "mongolian"], { max: 9 }),
      either(join("-", words(L("Anvil, Ledger, Smelt, Forge, Slag, Bellows, Crucible, Quench, Tally, Ore, Vent, Cinder")), words(ORDINALS.slice(0, 9))),
        join(" ", lit("of the"), words(L("Ledger, Resource, Smelt, Anvil, Forge, Quench")), lit("Guild")))),
    P("stone-scale", "Stone-Scales", sound(["dwarvenSound"], { max: 8 }),
      join("-", words(L("Slag, Stone, Anvil, Ore, Basalt, Cinder, Flint, Magma")), words(ORDINALS.slice(0, 6)))),

    // The Ursine Hegemony
    P("bear", "Bears (Hearthguard)", sound(["nordic"], { max: 8 }), homeOf("ursine")),
    P("owl", "Owls", sound(["greek"], { min: 5, max: 10 }),
      either(join("-", words(L("Tallow, Ink, Star, Night, Snow, Vellum, Lamp, Grey")), words(L("Quill, Page, Eye, Glass, Leaf, Ledger"))), lit("of the Great Library"))),
    P("lynx", "Lynx", sound(["finnic"], { max: 7 }),
      join("-", words(L("Far, Snow, Quiet, Long, Pine, Ridge, Frost, Night, Swift, Cold, High, Thin")), words(L("Track, Step, Trail, Run, Watch, Ear, Path, Pad")))),
    P("wolverine", "Wolverines", sound(["nordic"], { max: 6 }), join(" ", lit("of the"), words(ORDINALS), lit("Hearth"))),

    // The Sylvan Empire: the name grows with age; the sim names them as Saplings (one or two syllables).
    P("sylvan", "Tree-folk", sound(["elvenSound"], { min: 3, max: 7 }), join(" ", lit("of"), placeFrom("sylvan"))),

    // The Canopy Clans: every name takes a tangle word.
    P("vulpine", "Vulpines", sound(["italian", "castillian"], { max: 8 }),
      join("-", tangle, words(L("Purse, Coin, Pouch, Ledger, Crown, Quick, Sly")))),
    P("simian", "Simians (Golden Horde)",
      seeded("simian", L("Hollo, Jangle, Bazzo, Tinkra, Gongo, Rattlo, Brasso, Klango, Dazzo, Chimo, Bolo, Tumbril, Jinglet, Clatta, Bangle, Hoopa, Zinko, Gildo, Shimmo, Blare, Trumpa, Cymba, Rumble, Jaxxo, Bellow, Tassa, Fringo, Glitta, Bombo, Strutt, Lacquer, Dandro, Plumo, Kettle, Tamba, Ruckus, Holla, Braggo, Gonglet, Spangle"), { max: 8 }),
      either(join("-", tangle, words(NUMBERS), lit("Rings")), join("-", tangle, words(L("Gold, Bright, Gilt, Brass, Shine"))))),
    P("red-panda", "Red pandas",
      seeded("red-panda", L("Mimo, Lulan, Pipa, Nini, Tolo, Soso, Pemi, Nuno, Kiki, Wawa, Lumi, Bebo, Tansu, Pomi, Nolo, Seri, Rumo, Tilu, Mabo, Lenlen, Popi, Shani, Kuku, Doli, Fenfen, Miru, Pelu, Sanni, Nemi, Lalo, Bumi, Teta, Ponpon, Lisu, Muna, Rinrin, Hollu, Pesi, Nanu, Yumo"), { max: 7 }),
      join("-", tangle, words(L("Soft, Sleep, Drift, Dream, Hush, Warm")))),
    P("sloth", "Sloth-folk",
      join("-", words(L("Aaloo, Ooma, Uura, Eelaa, Haaluum, Maa, Uuvaa, Ooleth, Saa, Moo, Aaveth, Luua, Ooro, Haa, Naa, Waa, Eemaa")), words(L("uumbra, laa, moss, naa, oovaa, oolo, drowsa, maa, loom, uula, noom, saa, oomor, aa")), words(L("Saal, Veth, Oolen, Roth, Dren, Sennith, Lom, Ruun, Averil, Thaan, Sullo, Olden, Mennow, Brennoth, Elloo, Soth, Hennam, Dorrow, Ivvel, Ummo"))),
      null),
    P("tarsier", "Tarsiers (Ghost-Eyes)",
      seeded("tarsier", L("Siss, Vhee, Ilit, Hesh, Fwi, Tsi, Ssil, Vey, Hil, Shee, Ith, Fess, Wisp, Thil, Seth, Ilsh, Vish, Hwee, Tsee, Sil, Esh, Fith, Hiss, Lisp, Shil, Vith, Wiss, Ithi, Hesk, Siv, Tissh, Ves, Ilv, Shi, Fil, Whit, Esse, Thish, Vil, Ssa"), { min: 2, max: 5 }),
      either(join("-", words(L("Night, Grey, Still, Low, Pale")), lit("Mist")), join("-", tangle, lit("Shade")))),
    P("mongoose", "Mongooses (Mungo)",
      seeded("mongoose", L("Takka, Zebbo, Mungi, Rass, Kobbo, Tikko, Jatto, Vekka, Bitta, Snapp, Grizz, Dakka, Rokko, Pukka, Zikko, Krett, Bokka, Nikko, Tazz, Skrit, Bappo, Gakko, Rikk, Tock, Jekka, Mokko, Kazz, Fekk, Snikk, Dabbo, Rattu, Kipp, Tukka, Zebba, Lakko, Vutt, Hakka, Pekko, Rappa, Skett"), { max: 6 }),
      either(tangle, join("-", tangle, words(L("Runner, Biter, Snap, Strike"))))),
    P("pangolin", "Pangolins (Manis)",
      seeded("pangolin", L("Hesh, Orrow, Scalla, Tegmen, Plateo, Ressh, Corran, Imbrex, Lamell, Shellin, Ovra, Squama, Tessel, Burrin, Kerath, Moll, Quillon, Harn, Lorica, Pell, Ostrin, Varrow, Tess, Brann, Cullis, Hask, Imbrel, Lemm, Orl, Pangra, Rell, Scaith, Tullow, Umber, Vell, Wrenn, Yorr, Zell, Aggar, Bossel"), { max: 7 }),
      either(join("-", tangle, lit("Plate"), words(NUMBERS)), join("-", tangle, lit("Plate")))),
    P("carpenter-ant", "Carpenter ants",
      words(L("Bore, Cut, Haul, Chisel, Plank, Gnaw, Notch, Beam, Brace, Joint, Peg, Splice, Lath, Shave, Bevel, Rasp, Gouge, Dowel, Truss, Mortise, Tenon, Groove, Lintel, Rafter, Shim, Sand, Gallery, Tunnel, Prop, Strut, Hollow, Dig, Carry, Fit, Sliver, Kerf, Saw, Hew, Trim, Wedge")),
      join(" ", join("-", tangle, words(NUMBERS)), lit("of"), placeFrom("canopy"))),
    P("ranidae", "Ranidae (frog alchemists)", sound(["roman"], { max: 7 }),
      join("-", tangle, words(L("Tinctor, Distillata, Elixa, Tisane, Decocta, Salva, Unguent, Philtra")))),
    P("sciurini", "Sciurini (flying squirrels)",
      seeded("sciurini", L("Skeel, Tikka, Bramblet, Chirr, Flick, Skitter, Chitt, Flitt, Skee, Rusk, Tuck, Kerri, Nibbit, Swish, Glide, Tufty, Fennick, Chikka, Skrim, Burr, Twitch, Dart, Hazle, Scamp, Zuri, Fizz, Tamm, Leapen, Chee, Whisk, Skivet, Rill, Tinder, Flurr, Sprig, Chirrup, Twigg, Kettik, Swoop, Nutt"), { max: 7 }),
      join("-", tangle, words(L("Leap, Glide, Skip, Dart, Swoop")))),

    // The Eastern Hounds: no family name. Given = the sky they were named under, family slot = their coat.
    P("hound", "Hound-folk", words(HOUND_SKY), words(HOUND_COAT)),

    // The Sump-Kin
    P("toad-baron", "Toad Barons",
      seeded("toad", L("Morrow, Vatch, Glossa, Bulbus, Gorrah, Slubb, Mudrick, Croakus, Phlegmund, Sludgewick, Glubberd, Murk, Boggart, Wallop, Gurgle, Tumid, Slaver, Brackwell, Fenmore, Mirebelle, Quagmor, Wettle, Glutt, Drossel, Grubbin, Pustulo, Silt, Swilla, Belcher, Gullet, Ranker, Moldric, Sumpwell, Fetch, Bloatham, Vesca, Draggle, Lurch, Marsham, Ogglewort"), { max: 10 }),
      either(join("", words(L("Mire, Bog, Sump, Fen, Ooze, Silt, Muck")), words(L("bank, well, wick, more, ham, water, by"))), join(" ", lit("of the"), words(ORDINALS.slice(0, 7)), lit("Throat")))),
    P("newt", "Newt-Kin",
      seeded("newt", L("Ilka, Dace, Efta, Salla, Mott, Fennel, Brisk, Tadd, Orla, Speck, Gill, Lotte, Nettle, Pim, Ressa, Skint, Tull, Wenna, Lissel, Cobb, Dree, Ebb, Ferrin, Grue, Hobb, Imm, Jessop, Kell, Lunt, Mire, Nobb, Oddny, Prill, Quent, Rudd, Sedge, Tally, Udd, Varn, Wyck"), { max: 7 }),
      join("-", words(L("Vat, Kiln, Sluice, Pit, Dredge, Pump, Forge, Fen")), words(L("Hand, Boss, Watch, Keep, Foreman")))),
    P("turtle-wrangler", "Turtle wranglers",
      seeded("turtle", L("Tamsin, Gage, Hollis, Otis, Mabel, Clem, Jessup, Ruth, Amos, Dell, Etta, Rufus, Nan, Silas, Birdie, Cyrus, Della, Hank, Ivy, Jeb, Lottie, Moss, Pearl, Wade"), { max: 7 }),
      words(L("Shell-Road, Turtle-Train, Long-Haul, Slow-Track, Mud-Way, Bog-Trail, Iron-Shell, Low-Road, Heavy-Load, Sure-Foot"))),

    // The Vaneer Concord
    P("spider", "Spiders", sound(["arachnid"], { max: 8 }),
      either(lit("of the Widow's Web"), join(" ", lit("of the"), words(L("Third, Sixth, Ninth, Twelfth")), lit("Strand")), lit("of the Grey Wax"))),
    P("mantis", "Mantises and scorpions", sound(["arachnid"], { max: 6 }),
      join("-", words(ORDINALS.slice(2, 12)), words(L("Strike, Sting, Cut, Claw")))),
    P("beetle", "Beetles",
      seeded("beetle", L("Dorr, Holm, Karr, Tarn, Lode, Bale, Crate, Tally, Wain, Haul, Cask, Skep, Sack, Bulk, Tonn, Rokk, Garn, Burr, Durn, Hask, Kell, Morr, Norr, Pask, Rull, Sorr, Tusk, Vark, Wedd, Yoll, Zarn, Brenn, Carr, Dusk, Ferr, Gubb, Jarr, Lekk, Mott, Orrn"), { max: 5 }),
      join("-", words(THREES), words(L("Load, Crate, Bale, Haul, Cart")))),
    P("ant", "Ants",
      words(L("Brick, Mortar, Haul, Lift, Stack, Lay, Tamp, Course, Gravel, Clay, Grit, Pile, Ram, Tier, Span, Footing, Block, Cobble, Fill, Level")),
      join("", lit("of Queen "), words(L("Ahna, Ishet, Myrra, Formia, Teskaa, Obeli, Kahret, Venmara, Sitta, Ulmaa, Hessa, Zarai, Tamsa, Irret, Neffa, Ossa, Pirra, Rheka, Tuuma, Yessa")), lit("'s "), words(ORDINALS))),
    P("brink-folk", "Brink-folk", sound(["arachnid"], { max: 7 }),
      words(L("Teacup, Maybe, Sideways, Elbow, Puddle, Upside, Hiccup, Ribbon, Backwards, Sometimes, Ladle, Wobble"))),

    // The Heartland Alliance
    P("highborn", "Highborn horses", sound(["french"], { max: 8 }), join(" ", lit("of House"), placeFrom("heartland"))),
    P("zebra", "Zebras (the Stripes)",
      seeded("zebra", L("Seren, Zarel, Estien, Valcour, Ambrel, Sabrielle, Fleuret, Dariel, Lisande, Tierce, Quarte, Parrade, Corisse, Zandrel, Belisse, Remise, Mirel, Rapin, Savrel, Vauclin, Zelande, Aubric, Cendre, Duvanne, Estrel, Faron, Gisande, Hallard, Isorel, Jourdel, Lancel, Morvan, Noirelle, Ostrel, Pallard, Quillane, Rastel, Sauvel, Trevanne, Varenne"), { max: 9 }),
      join("", words(L("Two, Three, Five, Seven, Nine, Ten, Twelve")), lit("stripe"))),
    P("mule", "Donkeys and mules", words(L("Honest, Steady, Plain, Fair, Patient, True, Even, Sober")), sound(["english"], { max: 7 })),
    P("marshal", "Wolves and coyotes (the Marshals)", sound(["nordic", "english"], { max: 7 }),
      either(join("-", words(L("Storm, Moon, Grey, Iron, Frost, Night, Ash, Pine, Silver, Dusk")), words(L("Fang, Howl, Pelt, Tooth, Runner, Tracker, Song"))), lit("Moon-Sworn"))),
    P("deer", "Deer (the Horned Commons)", sound(["english", "celtic"], { max: 7 }),
      either(join(" ", lit("of the"), words(L("Long Furrow, Low Field, Barley Rows, Old Orchard, Mill Meadow, Far Pasture"))), join("", words(L("Barley, Oat, Rye, Clover, Hay, Wheat")), lit("field")))),
    P("beaver", "Beavers (Iron-Tail Lodges)", sound(["celtic"], { max: 8 }), join(" ", lit("Iron-Tail of Weir"), words(NUMBERS))),
    P("mouse", "Mice (Small-Paws)",
      seeded("mouse", L("Pip, Nib, Tansy, Bramwell, Cobb, Dottie, Fidget, Hazel, Juniper, Kip, Lettice, Midge, Nutmeg, Pickle, Quince, Rosehip, Scamper, Tibbs, Whisk, Acorn, Barley, Crumb, Dapple, Wren"), { max: 8 }),
      join("-", words(L("Nut, Seed, Grain, Cellar, Hedge, Quick, Burrow, Bramble, Corn, Barn, Mill")), words(L("Whisker, Tail, Gnaw, Scurry, Nose, Hoard, Paw, Ear, Tuft, Small")))),
    P("raccoon", "Raccoons (Ring-Tail Guild)", words(L("Slick, Two-Rings, Velvet, Latch, Pocket, Sly, Lantern, Mask, Nimble, Lockpick")), sound(["english"], { max: 7 })),
    P("bat", "Bat-folk",
      seeded("bat", L("Shriel, Vesh, Skree, Ilkri, Chirrel, Tekka, Vrill, Ssevi, Nocta, Umbrik, Drey, Fledder, Hissel, Kirrik, Leathe, Mothic, Nightlin, Ossivel, Pellish, Quirrin, Rhees, Sheril, Tikrel, Ulven, Vespra, Wrisk, Yeech, Zeeri, Crell, Dusken, Eeshi, Fliss, Grisel, Hekka, Irrik, Jessil, Kreeka, Lisk, Murrow, Nyrrin"), { max: 8 }),
      join("-", words(L("Shadow, Night, Dusk, Echo, Black")), words(L("Wing, Rider, Call, Ear")))),
    P("porcupine", "Porcupines (Quill Corps)", sound(["english"], { max: 6 }),
      join("-", lit("Quill"), words(L("Mend, Lancet, Salve, Splint, Stitch, Balm, Bandage")))),

    // The River Folk and the Otters
    P("catfish", "Catfish-Kin", sound(["portuguese", "english"], { max: 7 }),
      either(join("", words(L("Coin, Silver, Pearl, Clear, Deep, Still")), words(L("water, ledger, purse, scale"))), join(" ", lit("of the"), placeFrom("river"), lit("House")))),
    P("otter", "Otters (Canal-Krewes)",
      seeded("otter", L("Marlo, Ree, Benno, Pashi, Tilly, Dobbin, Nessa, Ferro, Gilly, Roska, Wessel, Kitto, Sable, Mags, Brannon, Coralie, Dinny, Ezzo, Lutt, Perrin"), { max: 7 }),
      words(L("Slip, Knuckles, Fingers, Splash, Lucky, Smiles, Two-Tails, Damp, Paddle, Sly, Velvet, Whiskers, Shells, Ripple, Dunk, Tide, Lock, Sluice, Bilge, Quick-Wet"))),

    // Flower Valley
    P("valeroot", "Valeroot (plant-folk)",
      seeded("valeroot", L("Aspen, Celandine, Briar, Rowan, Bramble, Willow, Fern, Alder, Birch, Clover, Daisy, Hazel, Ivy, Juniper, Laurel, Myrtle, Nettle, Olive, Poppy, Tansy, Yarrow, Cedar, Heather, Linden, Primrose, Thistle, Foxglove, Sorrelwort, Bluebell, Campion, Sweetbriar, Meadowsweet, Hollyhock, Larkspur, Marigold, Columbine, Woodruff, Speedwell, Burdock, Mallow"), { max: 9 }),
      either(lit("of the Rose"), join(" ", lit("of"), placeFrom("valeroot")))),

    // The Dust-Husk Riders
    P("moonflower", "Moon-Flower Kin",
      seeded("moonflower", L("Saphe, Lunet, Ombrine, Velisse, Nocte, Selis, Evene, Ithra, Amarel, Dulce, Sereth, Ylane, Vespera, Moira, Nyelle, Oriel, Pallis, Quenna, Ressaly, Sombre, Thessaly, Umbrine, Veyl, Wynne, Zephrine"), { max: 8 }),
      words(L("Night-Bloom, Sees-Rain, Saw-the-Ship, Dreams-Salt, Knows-Dusk, Two-Moons, Hears-Sand, Dry-Well, Far-Lantern, Last-Caravan, Open-Door, Red-Dawn, Still-Wind, Bone-Path, Silver-Thirst"))),
    P("cactus-kin", "Cactus-Kin",
      words(L("Thorn, Salt, Spine, Dry, Still, Stone, Deep, Long, Pale, Hard, Sun, Sand, Bitter, Old, Red, Quiet, Wide, Grey")),
      words(L("Hold, Ward, Keep, Root, Watch, Wall, Stand, Guard, Shade, Well, Gate"))),

    // The Hive Commonwealth
    P("bee", "Bees",
      seeded("bee", L("Hexa, Ambre, Mellis, Apiane, Zumma, Waxa, Combra, Nectre, Pollie, Bizza, Hyma, Sisska, Drona, Royla, Honnet, Bombel, Clovra, Thymia, Lindra, Floress, Dancy, Zuzza, Ambrin, Cerana, Ligus, Propola, Heathra, Melza, Saffra, Tilia, Vela, Wrenna, Yarra, Zinnia, Hexet, Cella, Bruma, Glenna, Ivra, Orza"), { max: 7 }),
      join(" ", lit("of"), placeFrom("hive"))),
    P("wasp", "Wasps",
      seeded("wasp", L("Vesk, Zirr, Vesp, Kzitt, Ichra, Tzek, Vrass, Zekk, Skarr, Ixx, Kriv, Zett, Vrikk, Tsark, Ezzra, Krell, Zzan, Vyss, Ixis, Skivv, Tzirra, Vekt, Zaxx, Krizz, Vrenn, Polist, Sphex, Kerzz, Zadd, Vikk, Tarra, Szel, Rizz, Krazz, Zeph, Vixx, Ytz, Skell, Drekk, Zirrik"), { min: 3, max: 6 }),
      join(" ", lit("of"), placeFrom("hive"))),

    // The Prism-Scale Collective: the name is the pattern she can hold.
    P("chameleon", "Chameleons", words(L("Amber, Rose, Gold, Ochre, Saffron, Scarlet, Crimson, Copper, Coral, Russet, Umber, Sienna")),
      either(join(" ", lit("over"), words(L("Teal, Jade, Violet, Opal, Indigo, Azure, Cobalt, Moss, Slate, Pearl, Smoke, Sea-Glass"))), join("-", words(NUMBERS), lit("Bands")))),

    // The Meridian Chain
    P("penguin", "Penguins (Supercargos)",
      seeded("penguin", L("Hollis, Pell, Corwin, Ansel, Bede, Crispin, Dorrit, Ebbe, Finlo, Gideon, Hadley, Ivor, Jasper, Kester, Lowell, Merritt, Nevin, Oswin, Prosper, Quentin, Rowley, Sterne, Tobiah, Ulick"), { max: 8 }),
      join("-", words(L("Tern, Tide, Toll, Cargo, Bridge, Salt, Causeway, Lamp")), words(L("Ledger, Bond, Seal, Tally, Mark")))),
    P("snail", "Snail-lords",
      seeded("snail", L("Ommeral, Helicand, Cochlan, Spirelle, Limaxar, Turbinel, Whorlwick, Slowmere, Gastrel, Volutane, Mucilene, Coilham, Shellrand, Opercel, Trochard, Ammonar, Pelloran, Umbelin, Lentivar, Tardivel, Glissand, Silvertrail, Coquillon, Spiraldo, Mollivane"), { min: 6, max: 11 }),
      either(join(" ", lit("of the"), words(ORDINALS), lit("Causeway")), lit("of the Slow Toll"), join(" ", lit("Keeper of the"), words(ORDINALS), lit("Span")))),
    P("moray", "Moray-Kin (Lamplighters)",
      seeded("moray", L("Eelis, Murrin, Anguil, Gymnel, Lumrey, Morrel, Shoalis, Lanthe, Wickley, Dimmer, Glowen, Flicker, Vellan, Cindrel, Ombren, Lucern, Spindle, Flintel, Oilan, Mossel, Kelpin, Grottan, Brindel, Rheel, Sinnow, Tidrel, Wavel, Ylvane, Zarrow, Lampry, Glim, Murrow, Selvane, Tallowin, Ebbril, Fathom, Lanterne, Mirk, Slithe, Umbrel"), { max: 8 }),
      join(" ", lit("of"), placeFrom("meridian"))),

    // The Guerrilla Clans: outside the clan home they're warriors, "<warrior name> of the <tribe>".
    ...(["cat", "rabbit", "rodent"] as const).map((clan) =>
      P(`guerrilla-${clan}`, `Guerrilla Clans (${clan}s)`,
        words(L("Hollow-Step, Quiet-Claw, Gone-Before, Two-Holes, Long-Wait, Unseen, Soft-Foot, Late-Shadow, Thin-Smoke, No-Trail, Still-Grass, Back-Door, Half-Light, Low-Whisper, One-Strike, Empty-Den, Night-Tooth, Grey-Hush, Far-Ear, Cold-Patience")),
        join(" ", lit("of the"), words(clan === "cat" ? L("Ash-Pelt, Night-Ear, Long-Grass, Soot-Paw, Reed-Shadow")
          : clan === "rabbit" ? L("Deep-Warren, Bramble-Run, Moon-Burrow, Thorn-Hedge, Far-Field")
          : L("Tunnel-Web, Bolt-Hole, Grain-Dark, Root-Cellar, Silt-Run"))))),

    // The Scute Confederacy
    P("snake", "Snakes", sound(["serpents"], { max: 7 }), words(L("Knife-Edge, Black-Scale, Long-Coil, Eclipse-Born, Storm-Held, Sun-Burned, Cold-Blood"))),
    P("croc", "Alligators and crocodiles",
      either(sound(["mesopotamian"], { max: 7 }), seeded("croc", L("Kroth, Adma, Ushar, Nabru, Gishkar, Ennak, Sharru, Zabal, Ummar, Kadek, Irrun, Bazzur, Dumak, Esharra, Gurash, Hammek, Ishtak, Jarrum, Kessur, Lummar, Murrak, Nergath, Ozzur, Prakk, Rushar, Sukkar, Turrak, Utur, Vashur, Zummar, Akkar, Barrash, Dagur, Erruk, Gozzar"), { max: 7 })),
      words(L("Knife-Edge, Flash-Freeze, Fire-Walked, Drowned-Twice, Scar-Back, Iron-Jaw, Hunger-Year, Long-Swim, Split-Tail, Rot-Proof, Black-Water, Sun-Burned, Eclipse-Born, Storm-Held, Bone-Breaker"))),

    // The Coastal Theocracy
    P("whale", "Whale-folk",
      words(L("Ooralun, Vaalumoor, Haumbelloo, Lorruunvaa, Mmuulaa, Aumraaloon, Belluuvaarm, Uunloraa, Waahaalun, Ommaaruun, Raavelloom, Luunaahum, Moorvaalaa, Ghaaluumen, Thuumoraal, Ennuvaaloo, Soolaaruum, Naavuunhel, Yuuloomaar, Kaarumoolen")),
      join(" ", lit("of the"), placeFrom("deep"))),
    P("dolphin", "Dolphin-folk (priests)",
      seeded("dolphin", L("Lilua, Vey, Neela, Talie, Mireli, Sela, Orilu, Kelaya, Vessi, Lumiel, Ayela, Tirra, Noeli, Shaleen, Ivelu, Marisu, Elua, Pelira, Ruali, Sooni, Teelo, Uvaya, Wilu, Yeela, Zaali, Aolu, Beliri, Coraly, Deela, Eluva, Fyrri, Gaela, Hiula, Iloa, Jaelu, Kiria, Leolu, Maelu, Nuvia, Oreli"), { max: 7 }),
      join(" ", lit("of the"), words(L("Choir, Deep Song, Whale-Word, Trench Chant, Coral Hymn")))),
    P("shark", "Shark-folk",
      seeded("shark", L("Rend, Thresh, Maw, Cull, Gash, Sever, Grind, Chum, Drag, Barb, Hook, Gaff, Spike, Fang, Snare, Lunge, Breach, Wake, Shred, Hew, Rive, Savak, Kesh, Tharn, Vork, Grull, Brak, Krann, Skarn, Dross, Makk, Torr, Vash, Zharr, Rukk, Sorr, Gorr, Tusk, Blade, Rake"), { max: 6 }),
      words(L("Heretic-Taker, Dust-Hunter, Deep-Guard, Shore-Breaker, Oath-Keeper"))),
    P("crab", "Crab and lobster folk", sound(["portuguese"], { max: 6 }),
      join("-", words(L("Coral, Chitin, Reef, Shell, Pearl, Keel")), words(L("Hand, Grower, Shaper, Wright, Claw")))),
    P("seahorse", "Seahorses (Couriers, Stewards)",
      words(L("Nell, Orrin, Ada, Pim, Tobi, Lina, Remy, Sola, Ivo, Mara, Ezra, Otta, Bela, Dov, Fenna, Gil, Hal, Isa, Jory, Kai, Lio, Milo, Nia, Oli, Pia, Quin, Rhea, Sami, Teo, Uma, Vin, Wil, Yara, Zia, Ari, Bo, Cleo, Dara, Emi, Fio")),
      sound(["english"], { max: 6 })),
    P("ember-ghoul", "Ember-Ghouls (Devil's Island)",
      seeded("ember-ghoul", L("Cinder, Ash-Mouth, Ember, Scorch, Char, Soot, Brand, Kindle, Smoulder, Flare, Clinker, Blaze, Sear, Spark, Flint, Tinder, Pyre, Coal, Glow, Singe, Burn-Scar, Red-Hand, Smoke, Ash-Tongue"), { max: 8 }),
      join(" ", lit("of"), placeFrom("ember"))),

    // The Avian Empire: Latinate names and titles. A title is always true (the Truth Geas).
    P("avian", "Avian fliers", sound(["roman"], { min: 4, max: 9 }),
      join("", lit("the "), words(L("Patient, Prism, Golden Talon, Watchful, Silent, Exact, Unbowed, Far-Sighted, Steadfast, Gilded, Measured, Plain-Spoken, High-Flying, Even-Handed")))),
    P("avian-grounded", "The Grounded", sound(["roman"], { min: 3, max: 6 }),
      join(" ", lit("of the"), words(ORDINALS.slice(0, 9)), lit("Wing"))),
    P("blast-mason", "Blast-Masons", sound(["roman", "english"], { max: 7 }),
      join("-", words(L("Black, Soot, Iron, Crack, Blast, Stone")), lit("Mark"))),

    // The Fuvuiku Legions
    P("goat", "Mountain goats (Crag-Hoppers)",
      seeded("goat", L("Brekka, Kidda, Skarra, Hollek, Ibbet, Gemsa, Caprel, Rokka, Stelle, Bharra, Grettle, Joska, Kletter, Luppa, Morra, Nanni, Orrek, Pekka, Quarry, Ragna, Scree, Talus, Varka, Wedda, Ysko, Zagga, Alpa, Berga, Craggin, Dagga, Elko, Ferka, Gamsa, Horna, Iska, Jekla, Kessa, Ledda, Murrek, Nodda"), { max: 7 }),
      join(" ", lit("of"), placeFrom("fuvuiku"))),
    P("rhino", "Rhinos", sound(["giantSound"], { max: 8 }), words(L("the Unturned, the Unmoved, Horn-First, Iron-Hide, the Wall, Dust-Charger"))),

    // Others
    P("hippo", "Hippos (Opal-Wallow)",
      seeded("hippo", L("Ollo, Mudda, Wallo, Bomba, Groma, Obbo, Lumba, Tubba, Batha, Moorra, Dumba, Rumbo, Ubba, Golla, Nunda, Pondo, Bulla, Steema, Wadda, Mabbo, Glooma, Hulla, Ombo, Bodda, Amba, Duffo, Lolla, Moba, Nobba, Plumba, Roddo, Simma, Tumma, Vulla, Wumba, Yolla, Zubba, Kudda, Fubba, Erra"), { max: 7 }),
      join("-", words(L("Steam, Mud, Jade, Hot, Opal, Deep, Warm")), words(L("Bath, Glaze, Spring, Wallow, Soak")))),
  ].map((p) => [p.key, p])
);

// ── Which people a person belongs to ────────────────────────────────────────────────────────────

/** The sim's species tags (and the canon peoples' own words) -> the people that names them. */
const BY_SPECIES: Record<string, string> = {
  avian: "avian", peacock: "avian", owl: "owl", raptor: "avian", corvid: "blast-mason", crow: "blast-mason", chicken: "avian-grounded", duck: "avian-grounded",
  penguin: "penguin", snail: "snail", moray: "moray", eel: "moray",
  "wolf-kin": "marshal", wolf: "marshal", coyote: "marshal", "scarred-guard": "marshal",
  hound: "hound", "dune dog": "hound",
  vulpine: "vulpine", fox: "vulpine",
  felid: "lynx", lynx: "lynx", cat: "guerrilla-cat", rabbit: "guerrilla-rabbit",
  "bear-folk": "bear", bear: "bear", walrus: "bear", seal: "bear", wolverine: "wolverine",
  otter: "otter", beaver: "beaver", catfish: "catfish", fish: "catfish",
  "lizard-folk": "caldera-lizard", reptile: "caldera-lizard", saurian: "stone-scale", "stone-scale": "stone-scale", "fur-wyrm": "stone-scale",
  "shelled reptile": "turtle-wrangler", turtle: "turtle-wrangler", salamander: "newt", newt: "newt", toad: "toad-baron", "mutant amphibian": "toad-baron",
  frog: "ranidae", "mushroom-folk": "mycelian", "plant-folk": "valeroot", fae: "sylvan", "tree-folk": "sylvan",
  simian: "simian", monkey: "simian", tarsier: "tarsier", "red panda": "red-panda", sloth: "sloth", mongoose: "mongoose", sciurini: "sciurini",
  pangolin: "pangolin", armadillo: "pangolin", porcupine: "porcupine", "carpenter ant": "carpenter-ant",
  bee: "bee", wasp: "wasp", ant: "ant", insect: "beetle", beetle: "beetle", arachnid: "spider", spider: "spider", mantis: "mantis", scorpion: "mantis",
  mouse: "mouse", rat: "mouse", raccoon: "raccoon", bat: "bat", horse: "highborn", zebra: "zebra", donkey: "mule", mule: "mule", deer: "deer",
  chameleon: "chameleon", snake: "snake", serpent: "snake", alligator: "croc", crocodile: "croc",
  whale: "whale", dolphin: "dolphin", shark: "shark", crab: "crab", lobster: "crab", seahorse: "seahorse",
  goat: "goat", rhino: "rhino", hippo: "hippo",
  "demon-kin": "ember-ghoul", outcast: "brink-folk", "dust-skipper": "cactus-kin", cactus: "cactus-kin", "moon-flower": "moonflower",
};

/** A town's map culture can say more than the species tag: an Avian in an Owl Archivists town is an owl. */
const CULTURE_OVERRIDES: { match: RegExp; species: RegExp; people: string }[] = [
  { match: /owl/i, species: /^avian$/i, people: "owl" },
  { match: /corvid|blast-mason/i, species: /^avian$/i, people: "blast-mason" },
  { match: /guerrilla/i, species: /^felid$/i, people: "guerrilla-cat" },
  { match: /guerrilla/i, species: /^(rat|mouse)$/i, people: "guerrilla-rodent" },
  { match: /sylvan|root-kin|canopy/i, species: /^plant-folk$/i, people: "sylvan" },
  { match: /dust-husk/i, species: /^plant-folk$/i, people: "moonflower" },
  { match: /scute|crocodile|alligator/i, species: /^(reptile|saurian|lizard-folk)$/i, people: "croc" },
  { match: /serpent/i, species: /^(reptile|saurian|lizard-folk)$/i, people: "snake" },
  { match: /prism/i, species: /^(saurian|lizard-folk|reptile)$/i, people: "chameleon" },
  { match: /fuvuiku/i, species: /^saurian$/i, people: "rhino" },
  { match: /wolverine/i, species: /^(bear-folk|felid)$/i, people: "wolverine" },
  { match: /lynx/i, species: /^felid$/i, people: "lynx" },
  { match: /opal-hippo/i, species: /.*/, people: "hippo" },
];

/** Used when nothing else matches: plain folk names (the market-town names everyone can say). */
const FALLBACK = "seahorse";

export function peopleFor(species: string, ctx: NameContext = {}): People {
  const sp = String(species || "").trim();
  if (ctx.culture) {
    for (const o of CULTURE_OVERRIDES) {
      if (o.match.test(ctx.culture) && o.species.test(sp)) return PEOPLES[o.people]!;
    }
  }
  return PEOPLES[BY_SPECIES[sp.toLowerCase()] || ""] || PEOPLES[FALLBACK]!;
}

// ── Crew, order and cult names (layer 3, on top of a birth name) ───────────────────────────────

/** The Drop-Corps handle you come back up with after your first drop. */
export function dropCorpsHandle(rng: Rng): string {
  return pickFrom(L("Updraft, Six-Rope, Lucky Strainer, Boil, Short-Line, Second Breath, Wall-Kiss, Blowout, Stone-Drunk, Rig-Rat, Topside, Long-Fall, Eddy, Keeper, Sweeper, Dominion-Luck, Two-Drops, Cut-Line, Snap-Rope, Last-Light"), rng);
}

/** A Mandate of the Chain link name: "Harrow, Seventh Link". */
export function mandateLinkName(rng: Rng): string {
  const word = pickFrom(L("Harrow, Penance, Bare, Ash, Stone, Bitter, Plain, Hollow, Mercy, Ward, Iron-Quiet, Still, Fast, Bound"), rng);
  return `${word}, ${pickFrom(ORDINALS, rng)} Link`;
}

/** A Warden-Sworn oath name, from the map's Warden-Sworn base (never the captain Thrum). */
export function wardenSwornName(rng: Rng): string {
  const base = (PLACE_BASES["Warden-Sworn"] || ["Vigil"]).filter((n) => !/^thrum$/i.test(n));
  return pickFrom(base, rng);
}

export const CULTS = ["crushed", "frozen-heart", "strangler-fig", "toxic-liquidity", "true-smelt", "null-equation", "blind-spot", "rotting-vessel", "quicksilver-mother", "siren-song", "identity", "copper-tongue", "listeners"] as const;
export type Cult = (typeof CULTS)[number];

const DRINK: Record<Cult, string[]> = {
  "crushed": L("Lead-Leg, Under-Stone, Pressed, Heavy-Hand, Low-Weight, Sunk"),
  "frozen-heart": L("Hearth-Glad / Frost-Still, Warm-Paw / Cold-Core, Kind-Eye / Ice-Within, Soft-Voice / Glass-Heart"),
  "strangler-fig": L("Hush-Root, Quick-Vine, No-Sound, Still-Bind, Choke-Leaf"),
  "toxic-liquidity": L("Unbound, Mist-Bone, Melt, Loosed, Run-Off"),
  "true-smelt": L("Slag-Heart, Bright-Pour, Clinker, Furnace-Mouth, Ember-Vein"),
  "null-equation": L("Zero-Over, Remainder, Nine-Minus-Nine, Nought, Sum-Less"),
  "blind-spot": L("Unseen-Tick, Rust-Eye, Pale-Gear, Dim-Wheel, Glare-Blind"),
  "rotting-vessel": L("Was-Tomorrow, Soon-Ago, Yesterday-Next, Then-Now, Later-Gone"),
  "quicksilver-mother": L("Many-Mouth, Re-Born, Bud, Twice-Grown, Swell"),
  "siren-song": L("Hum-Kindled, Low-Note, Spirit-Wick, Deep-Chord, Fire-Hymn"),
  "identity": [],
  "copper-tongue": L("Crackle, Ledger-Ledger, Spark-Tongue, Stat-Stat, Hiss-Wire"),
  "listeners": L("Heard-at-Night, Wind-Kept, Gold-Whisper, Night-Ear, Told-True"),
};

/** Corrupt a name as its bearer mutates (0 = whole, 1 = full corruption): Slag-Heart, Slagg-Heart, Slaggart, Slaaa. */
export function corruptName(name: string, corruption: number): string {
  const c = Math.max(0, Math.min(1, corruption));
  if (c < 0.25) return name;
  const first = name.split(/[-\s/]/)[0] || name;
  if (c < 0.5) return name.replace(first, first + first.slice(-1));
  if (c < 0.8) {
    const tail = (name.split(/[-\s/]/)[1] || "").toLowerCase().slice(-3);
    return first + first.slice(-1) + tail;
  }
  return first.slice(0, 2) + first.charAt(2).repeat(3);
}

/** A worm cultist's drink-name, corrupted by how far they've changed. The Cult of Identity has no names. */
export function cultDrinkName(cult: Cult, rng: Rng, corruption = 0): string {
  if (cult === "identity") return `the ${pickFrom(ORDINALS, rng)} Unnamed`;
  return corruptName(pickFrom(DRINK[cult], rng), corruption);
}
