import {
  RESOURCE_NAMES,
  isResourceName,
  type ResourceName,
  type ResourceValues,
  type Village,
  createSimulation,
  zeroResources,
} from "./model";
import type { SimulationState } from "./model";
import { ExchangeRates } from "./trade";

export interface ImportedSimulation {
  tick: number;
  villages: Village[];
}

const RESOURCE_RATE_HEADERS = RESOURCE_NAMES.map(
  (resource) => `${resource}_rate`,
);

function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.length > 0) {
        throw new Error("CSV has a quote inside an unquoted field.");
      }
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("CSV contains an unterminated quoted field.");
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

function parseNumber(
  value: string,
  field: string,
  rowNumber: number,
): number {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`CSV row ${rowNumber}: "${field}" cannot be empty.`);
  }

  const number = Number(trimmed);
  if (!Number.isFinite(number)) {
    throw new Error(`CSV row ${rowNumber}: "${field}" must be finite.`);
  }
  if ((field === "manpower" || field === "manpower_rate") && !Number.isInteger(number)) {
    throw new Error(`CSV row ${rowNumber}: "${field}" must be an integer.`);
  }
  return number;
}

export function parseVillageCsv(text: string): ImportedSimulation {
  const rows = parseRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) {
    throw new Error("CSV must contain a header and at least one village.");
  }

  const headers = rows[0].map((header) => header.trim());
  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV header contains duplicate columns.");
  }
  const requiredHeaders = [
    "village_id",
    "name",
    ...RESOURCE_NAMES,
    ...RESOURCE_RATE_HEADERS,
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new Error(`CSV is missing columns: ${missingHeaders.join(", ")}.`);
  }
  const allowedHeaders = new Set([...requiredHeaders, "tick"]);
  const unexpectedHeaders = headers.filter((header) => !allowedHeaders.has(header));
  if (unexpectedHeaders.length > 0) {
    throw new Error(`CSV contains unsupported columns: ${unexpectedHeaders.join(", ")}.`);
  }

  const indexes = new Map(headers.map((header, index) => [header, index]));
  const tickIndex = indexes.get("tick");
  const villages: Village[] = [];
  const ids = new Set<string>();
  let tick = 0;

  for (const [rowIndex, row] of rows.slice(1).entries()) {
    const rowNumber = rowIndex + 2;
    if (row.length !== headers.length) {
      throw new Error(`CSV row ${rowNumber} has ${row.length} values; expected ${headers.length}.`);
    }

    const id = row[indexes.get("village_id")!].trim();
    const name = row[indexes.get("name")!].trim();
    if (!id || !name) {
      throw new Error(`CSV row ${rowNumber}: village ID and name are required.`);
    }
    if (ids.has(id)) {
      throw new Error(`CSV row ${rowNumber}: duplicate village ID "${id}".`);
    }
    ids.add(id);

    const resources: ResourceValues = zeroResources();
    const rates: ResourceValues = zeroResources();
    for (const resource of RESOURCE_NAMES) {
      resources[resource] = parseNumber(
        row[indexes.get(resource)!],
        resource,
        rowNumber,
      );
      rates[resource] = parseNumber(
        row[indexes.get(`${resource}_rate`)!],
        `${resource}_rate`,
        rowNumber,
      );
    }
    villages.push({ id, name, resources, rates });

    if (tickIndex !== undefined) {
      const rowTick = parseNumber(row[tickIndex], "tick", rowNumber);
      if (!Number.isSafeInteger(rowTick) || rowTick < 0) {
        throw new Error(`CSV row ${rowNumber}: tick must be a non-negative integer.`);
      }
      if (rowIndex === 0) {
        tick = rowTick;
      } else if (rowTick !== tick) {
        throw new Error("All CSV rows must have the same tick.");
      }
    }
  }

  return { tick, villages };
}

function escapeCsv(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function serializeSimulation(state: SimulationState): string {
  const headers = [
    "village_id",
    "name",
    "tick",
    ...RESOURCE_NAMES,
    ...RESOURCE_RATE_HEADERS,
  ];
  const rows = state.villages.map((village) => [
    village.id,
    village.name,
    state.tick,
    ...RESOURCE_NAMES.map((resource: ResourceName) => village.resources[resource]),
    ...RESOURCE_NAMES.map((resource: ResourceName) => village.rates[resource]),
  ]);
  return [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(","))
    .join("\r\n") + "\r\n";
}

export function parseTradeRatesCsv(text: string): ExchangeRates {
  const rows = parseRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) {
    throw new Error("Trade CSV must contain a header and at least one resource.");
  }

  const headers = rows[0].map((header) => header.trim());
  if (
    headers.length !== 2 ||
    headers[0] !== "resource" ||
    headers[1] !== "gold_value_per_unit"
  ) {
    throw new Error(
      'Trade CSV header must contain "resource" and "gold_value_per_unit".',
    );
  }

  const goldPerUnit = zeroResources();
  const seen = new Set<ResourceName>();
  for (const [rowIndex, row] of rows.slice(1).entries()) {
    const rowNumber = rowIndex + 2;
    if (row.length !== headers.length) {
      throw new Error(
        `Trade CSV row ${rowNumber} has ${row.length} values; expected ${headers.length}.`,
      );
    }

    const resourceValue = row[0].trim();
    if (!isResourceName(resourceValue)) {
      throw new Error(
        `Trade CSV row ${rowNumber}: "${resourceValue}" is not a supported resource.`,
      );
    }
    if (seen.has(resourceValue)) {
      throw new Error(
        `Trade CSV row ${rowNumber}: duplicate resource "${resourceValue}".`,
      );
    }
    seen.add(resourceValue);

    const goldValue = parseNumber(
      row[1],
      `gold value per unit for ${resourceValue}`,
      rowNumber,
    );
    if (goldValue <= 0) {
      throw new Error(
        `Trade CSV row ${rowNumber}: gold value per unit for ${resourceValue} must be positive.`,
      );
    }
    goldPerUnit[resourceValue] = goldValue;
  }

  const missingResources = RESOURCE_NAMES.filter(
    (resource) => !seen.has(resource),
  );
  if (missingResources.length > 0) {
    throw new Error(
      `Trade CSV is missing resources: ${missingResources.join(", ")}.`,
    );
  }
  return new ExchangeRates(goldPerUnit);
}

export function serializeTradeRates(exchangeRates: ExchangeRates): string {
  const rows = [
    ["resource", "gold_value_per_unit"],
    ...RESOURCE_NAMES.map((resource: ResourceName) => [
      resource,
      exchangeRates.goldPerUnit[resource],
    ]),
  ];
  return rows
    .map((row) => row.map(escapeCsv).join(","))
    .join("\r\n") + "\r\n";
}

export function createInitialState(text: string): SimulationState {
  const imported = parseVillageCsv(text);
  return createSimulation(imported.villages, imported.tick);
}
