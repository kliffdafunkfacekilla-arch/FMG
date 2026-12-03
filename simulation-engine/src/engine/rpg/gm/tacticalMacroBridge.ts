/**
 * Pure Tactical-to-Macro Delta Bridge (Pack 3, Rule 8).
 * Maps high-impact `TagMatrixEngine` rule resolutions into persistent `Delta[]`
 * applied via `reduce()` / `flushStepDeltas()` onto `population_demographics` and `sim_cell_tags`.
 */

import type { Delta } from "../../deltas/types.js";
import { formatExpiryMarker } from "../../facts/tagRegistry.js";

export interface TacticalMacroBridgeParams {
  tick: number;
  burgId?: number | undefined;
  cellId?: number | undefined;
  ruleId: string;
  targetCitizenId?: number | undefined;
  actorCitizenId?: number | undefined;
  targetPropTags?: readonly string[] | undefined;
}

const VAULT_OR_DOOR_TAGS = new Set(["container", "vault", "door", "chest", "safe", "locked", "openable"]);

export function projectTacticalMacroDeltas(params: TacticalMacroBridgeParams): Delta[] {
  const { tick, burgId, cellId, ruleId, targetCitizenId, targetPropTags } = params;
  const deltas: Delta[] = [];

  switch (ruleId) {
    case "RULE_BRIBERY_CORRUPTION": {
      if (targetCitizenId && targetCitizenId > 0) {
        deltas.push({
          kind: "tags.add",
          target: { kind: "citizen", citizenId: targetCitizenId },
          tags: ["#Compromised", formatExpiryMarker("#Compromised", tick + 21)],
        });
      }
      if (burgId && burgId > 0) {
        deltas.push({ kind: "burg.adjust", burgId, crime: 2 });
      }
      break;
    }
    case "RULE_INTIMIDATION_FRIGHT": {
      if (targetCitizenId && targetCitizenId > 0) {
        deltas.push({
          kind: "tags.add",
          target: { kind: "citizen", citizenId: targetCitizenId },
          tags: ["#Shaken", formatExpiryMarker("#Shaken", tick + 14)],
        });
      }
      break;
    }
    case "RULE_CHAOS_DESECRATION": {
      if (cellId && cellId > 0) {
        deltas.push({
          kind: "tags.add",
          target: { kind: "cell", cellId, zLayer: 0 },
          tags: ["#ChaosDesecrated", formatExpiryMarker("#ChaosDesecrated", tick + 21)],
        });
      }
      if (burgId && burgId > 0) {
        deltas.push({ kind: "burg.adjust", burgId, unrest: 4 });
      }
      break;
    }
    case "RULE_PHYSICAL_SMASH": {
      const isVaultOrDoor =
        !targetPropTags ||
        targetPropTags.length === 0 ||
        targetPropTags.some((t) => VAULT_OR_DOOR_TAGS.has(t.toLowerCase()));
      if (!isVaultOrDoor) break;
      if (cellId && cellId > 0) {
        deltas.push({
          kind: "tags.add",
          target: { kind: "cell", cellId, zLayer: 0 },
          tags: ["#BreachedVault", formatExpiryMarker("#BreachedVault", tick + 14)],
        });
      }
      if (burgId && burgId > 0) {
        deltas.push({ kind: "burg.adjust", burgId, crime: 3 });
      }
      break;
    }
    default:
      break;
  }

  return deltas;
}
