import {
  RESOURCE_NAMES,
  type ResourceName,
  type ResourceValues,
  zeroResources,
} from "./model";

export class ExchangeRates {
  readonly goldPerUnit: ResourceValues;

  constructor(overrides: Partial<ResourceValues> = {}) {
    this.goldPerUnit = { ...zeroResources() };
    for (const resource of RESOURCE_NAMES) {
      this.goldPerUnit[resource] = overrides[resource] ?? 1;
      if (
        !Number.isFinite(this.goldPerUnit[resource]) ||
        this.goldPerUnit[resource] <= 0
      ) {
        throw new Error(
          `Gold value for ${resource} must be a positive finite number.`,
        );
      }
    }
  }

  exchangeRate(fromResource: ResourceName, toResource: ResourceName): number {
    return (
      this.goldPerUnit[fromResource] / this.goldPerUnit[toResource]
    );
  }

  convertAmount(
    amount: number,
    fromResource: ResourceName,
    toResource: ResourceName,
  ): number {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error("Amount must be a non-negative finite number.");
    }
    return amount * this.exchangeRate(fromResource, toResource);
  }
}
