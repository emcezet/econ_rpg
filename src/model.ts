import { t } from "./i18n";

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
      throw new Error(t("errorMissingRates", { village: village.name }));
    }

    const resources = copyResourceValues(village.resources);
    for (const resource of RESOURCE_NAMES) {
      const rate = rates[resource];
      if (!Number.isFinite(rate)) {
        throw new Error(
          t("errorVillageRateFinite", {
            resource,
            village: village.name,
          }),
        );
      }
      if (resource === "manpower" && !Number.isInteger(rate)) {
        throw new Error(
          t("errorVillageManpowerInteger", { village: village.name }),
        );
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
    throw new Error(t("errorObjectExpected", { label }));
  }

  const resources = zeroResources();
  for (const resource of RESOURCE_NAMES) {
    const amount = value[resource];
    if (typeof amount !== "number" || !Number.isFinite(amount)) {
      throw new Error(t("errorAmountFinite", { label, resource }));
    }
    if (resource === "manpower" && !Number.isInteger(amount)) {
      throw new Error(t("errorAmountInteger", { label }));
    }
    resources[resource] = amount;
  }
  return resources;
}

function restoreTick(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(t("errorTickNonnegative", { label }));
  }
  return value;
}

export function restoreSimulation(value: unknown): SimulationState {
  if (!isRecord(value) || !Array.isArray(value.villages) || !Array.isArray(value.history)) {
    throw new Error(t("errorSavedSimulationStructure"));
  }

  const tick = restoreTick(value.tick, t("savedTickLabel"));
  const villages: Village[] = value.villages.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.name !== "string") {
      throw new Error(
        t("errorVillageIdentity", { index: index + 1 }),
      );
    }
    if (!entry.id.trim() || !entry.name.trim()) {
      throw new Error(t("errorVillageEmpty", { index: index + 1 }));
    }
    return {
      id: entry.id,
      name: entry.name,
      resources: restoreResources(
        entry.resources,
        t("villageResourcesLabel", { village: entry.name }),
      ),
      rates: restoreResources(
        entry.rates,
        t("villageRatesLabel", { village: entry.name }),
      ),
    };
  });

  const ids = new Set<string>();
  for (const village of villages) {
    if (ids.has(village.id)) {
      throw new Error(t("errorDuplicateVillage", { village: village.id }));
    }
    ids.add(village.id);
  }

  const history: TickSnapshot[] = value.history.map((entry, index) => {
    if (!isRecord(entry) || !Array.isArray(entry.villages)) {
      throw new Error(t("errorHistoryEntry", { index: index + 1 }));
    }
    const snapshotTick = restoreTick(
      entry.tick,
      t("errorHistoryTick", { index: index + 1 }),
    );
    const snapshotVillages: VillageSnapshot[] = entry.villages.map(
      (snapshotVillage, villageIndex) => {
        if (
          !isRecord(snapshotVillage) ||
          typeof snapshotVillage.id !== "string" ||
          typeof snapshotVillage.name !== "string"
        ) {
          throw new Error(
            t("errorHistoryVillage", {
              index: index + 1,
              villageIndex: villageIndex + 1,
            }),
          );
        }
        return {
          id: snapshotVillage.id,
          name: snapshotVillage.name,
          resources: restoreResources(
            snapshotVillage.resources,
            t("historyResourcesLabel", {
              index: index + 1,
              village: snapshotVillage.name,
            }),
          ),
        };
      },
    );
    return { tick: snapshotTick, villages: snapshotVillages };
  });

  if (history.length === 0 || history[history.length - 1].tick !== tick) {
    throw new Error(t("errorHistoryNotCurrent"));
  }

  return { tick, villages, history };
}
