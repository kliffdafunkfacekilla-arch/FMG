/**
 * Pure inline marker helpers for transient tag TTL (`@exp:<tag>:<untilTick>`) and
 * pair/cell cooldowns (`@cd:<ruleId>:<targetKey>:<untilTick>`).
 *
 * Zero DB, API, or UI imports (Rule 8).
 */

export function isInternalTagMarker(tag: string): boolean {
  return tag.startsWith("@exp:") || tag.startsWith("@cd:");
}

/**
 * Strips internal `@exp:` and `@cd:` bookkeeping tokens so GM, UI, AI prompts,
 * and rule matchers only ever inspect real visible tags.
 */
export function visibleTags(raw: Iterable<string> | null | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const t of raw) {
    if (typeof t === "string" && t.length > 0 && !isInternalTagMarker(t)) {
      out.push(t);
    }
  }
  return out;
}

/**
 * Parses inline `@exp:<#Tag>:<untilTick>` markers into a map of `#Tag -> untilTick`.
 * When multiple markers for the same tag appear in an unsorted list, the latest entry wins.
 */
export function parseTagExpiries(raw: Iterable<string> | null | undefined): Map<string, number> {
  const map = new Map<string, number>();
  if (!raw) return map;
  for (const entry of raw) {
    if (typeof entry !== "string" || !entry.startsWith("@exp:")) continue;
    const lastColon = entry.lastIndexOf(":");
    if (lastColon <= 5) continue;
    const tag = entry.slice(5, lastColon);
    const tick = Number(entry.slice(lastColon + 1));
    if (tag && Number.isFinite(tick)) {
      map.set(tag, tick);
    }
  }
  return map;
}

/**
 * Parses inline `@cd:<ruleId>:<otherKey>:<untilTick>` cooldown markers into
 * a map of `<ruleId>:<otherKey> -> untilTick`.
 */
export function parsePairCooldowns(raw: Iterable<string> | null | undefined): Map<string, number> {
  const map = new Map<string, number>();
  if (!raw) return map;
  for (const entry of raw) {
    if (typeof entry !== "string" || !entry.startsWith("@cd:")) continue;
    const lastColon = entry.lastIndexOf(":");
    if (lastColon <= 4) continue;
    const key = entry.slice(4, lastColon);
    const tick = Number(entry.slice(lastColon + 1));
    if (key && Number.isFinite(tick)) {
      map.set(key, tick);
    }
  }
  return map;
}

export function formatExpiryMarker(tag: string, untilTick: number): string {
  return `@exp:${tag}:${Math.round(untilTick)}`;
}

export function formatCooldownMarker(ruleId: string, otherKey: string, untilTick: number): string {
  return `@cd:${ruleId}:${otherKey}:${Math.round(untilTick)}`;
}
