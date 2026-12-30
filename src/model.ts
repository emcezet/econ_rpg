export const RESOURCE_NAMES = [
  "food",
  "fuel",
  "tools",
  "weapons",
  "trade_goods",
  "medicine",
  "manpower",
  "gold",
] as const;

export type ResourceName = (typeof RESOURCE_NAMES)[number];
export type ResourceValues = Record<ResourceName, number>;

export interface Village {
  id: string;
  name: string;
  resources: ResourceValues;
  rates: ResourceValues;
}

export interface VillageSnapshot {
  id: string;
  name: string;
  resources: ResourceValues;
}

export interface TickSnapshot {
  tick: number;
  villages: VillageSnapshot[];
}

export interface SimulationState {
  tick: number;
  villages: Village[];
  history: TickSnapshot[];
}

export function isResourceName(value: string): value is ResourceName {
  return RESOURCE_NAMES.some((resource) => resource === value);
}

export function zeroResources(): ResourceValues {
  return {
    food: 0,
    fuel: 0,
    tools: 0,
    weapons: 0,
    trade_goods: 0,
    medicine: 0,
    manpower: 0,
    gold: 0,
  };
}

function copyResourceValues(values: ResourceValues): ResourceValues {
  return { ...values };
}

function createSnapshot(tick: number, villages: Village[]): TickSnapshot {
  return {
    tick,
    villages: villages.map((village) => ({
      id: village.id,
      name: village.name,
      resources: copyResourceValues(village.resources),
    })),
  };
}

export function createSimulation(
  villages: Village[],
  tick = 0,
): SimulationState {
  const state: SimulationState = {
    tick,
    villages: villages.map((village) => ({
      ...village,
      resources: copyResourceValues(village.resources),
      rates: copyResourceValues(village.rates),
    })),
    history: [],
  };
  state.history.push(createSnapshot(tick, state.villages));
  return state;
}

export function commitTick(
  state: SimulationState,
  draftRates: Map<string, ResourceValues>,
): SimulationState {
  const villages = state.villages.map((village) => {
    const rates = draftRates.get(village.id);
    if (!rates) {
      throw new Error(`Missing rates for village "${village.name}".`);
    }

    const resources = copyResourceValues(village.resources);
    for (const resource of RESOURCE_NAMES) {
      const rate = rates[resource];
      if (!Number.isFinite(rate)) {
        throw new Error(`Rate for ${resource} in ${village.name} must be finite.`);
      }
      if (resource === "manpower" && !Number.isInteger(rate)) {
        throw new Error(`Manpower rate for ${village.name} must be an integer.`);
      }
      resources[resource] += rate;
    }

    return {
      ...village,
      resources,
      rates: copyResourceValues(rates),
    };
  });

  const tick = state.tick + 1;
  return {
    tick,
    villages,
    history: [...state.history, createSnapshot(tick, villages)],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restoreResources(value: unknown, label: string): ResourceValues {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object.`);
  }

  const resources = zeroResources();
  for (const resource of RESOURCE_NAMES) {
    const amount = value[resource];
    if (typeof amount !== "number" || !Number.isFinite(amount)) {
      throw new Error(`${label}.${resource} must be a finite number.`);
    }
    if (resource === "manpower" && !Number.isInteger(amount)) {
      throw new Error(`${label}.manpower must be an integer.`);
    }
    resources[resource] = amount;
  }
  return resources;
}

function restoreTick(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }
  return value;
}

export function restoreSimulation(value: unknown): SimulationState {
  if (!isRecord(value) || !Array.isArray(value.villages) || !Array.isArray(value.history)) {
    throw new Error("Saved simulation data has an invalid structure.");
  }

  const tick = restoreTick(value.tick, "Saved tick");
  const villages: Village[] = value.villages.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.name !== "string") {
      throw new Error(`Saved village ${index + 1} has invalid identity fields.`);
    }
    if (!entry.id.trim() || !entry.name.trim()) {
      throw new Error(`Saved village ${index + 1} has an empty ID or name.`);
    }
    return {
      id: entry.id,
      name: entry.name,
      resources: restoreResources(entry.resources, `Village ${entry.name} resources`),
      rates: restoreResources(entry.rates, `Village ${entry.name} rates`),
    };
  });

  const ids = new Set<string>();
  for (const village of villages) {
    if (ids.has(village.id)) {
      throw new Error(`Saved data contains duplicate village ID "${village.id}".`);
    }
    ids.add(village.id);
  }

  const history: TickSnapshot[] = value.history.map((entry, index) => {
    if (!isRecord(entry) || !Array.isArray(entry.villages)) {
      throw new Error(`Saved history entry ${index + 1} is invalid.`);
    }
    const snapshotTick = restoreTick(entry.tick, `History entry ${index + 1} tick`);
    const snapshotVillages: VillageSnapshot[] = entry.villages.map(
      (snapshotVillage, villageIndex) => {
        if (
          !isRecord(snapshotVillage) ||
          typeof snapshotVillage.id !== "string" ||
          typeof snapshotVillage.name !== "string"
        ) {
          throw new Error(
            `History entry ${index + 1}, village ${villageIndex + 1} is invalid.`,
          );
        }
        return {
          id: snapshotVillage.id,
          name: snapshotVillage.name,
          resources: restoreResources(
            snapshotVillage.resources,
            `History entry ${index + 1}, village ${snapshotVillage.name} resources`,
          ),
        };
      },
    );
    return { tick: snapshotTick, villages: snapshotVillages };
  });

  if (history.length === 0 || history[history.length - 1].tick !== tick) {
    throw new Error("Saved history does not end at the current tick.");
  }

  return { tick, villages, history };
}
