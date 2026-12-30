import polish from "./locales/pl.json";
import type { ResourceName } from "./model";

export type Locale = "en" | "pl";

const english = {
  appEyebrow: "Village simulation",
  appTitle: "Economy tracker",
  metaDescription: "Track village resources and commit resource changes over time.",
  appSubtitle: "Adjust per-tick resource rates, then commit them to the stockpiles.",
  language: "Language",
  languageEnglish: "English",
  languagePolish: "Polski",
  loadCsv: "Load CSV",
  exportCsv: "Export CSV",
  loadTradeCsv: "Load Trade CSV",
  exportTradeCsv: "Export Trade CSV",
  resetSample: "Reset sample",
  tick: "Tick {tick}",
  tickColumn: "Tick",
  currentStockpiles: "Current stockpiles",
  allVillages: "All villages",
  villageCount: "{count} villages",
  village: "Village",
  rateInputLabel: "{village} {resource} rate",
  manualUpdate: "Manual update",
  nextTickRates: "Rates for the next tick",
  rateHelp: "Positive adds stock; negative consumes it. Manpower rates are whole people.",
  rateFooter: "Rates are applied once per committed tick.",
  commitTick: "Commit tick {tick}",
  timeline: "Timeline",
  resourceHistory: "Resource history",
  snapshotCount: "{count} snapshots",
  trade: "Trade",
  conversionRates: "Resource conversion rates",
  tradeHelp: "Set each resource's value in gold; pairwise rates are derived from those values.",
  resource: "Resource",
  goldValuePerUnit: "Gold value per unit",
  tradeFooter: "Values must be positive. Conversion rates update when applied.",
  applyTradeRates: "Apply trade rates",
  pairwiseConversions: "Pairwise conversions",
  matrixHelp: "Each cell shows units of the column resource per 1 unit of the row resource.",
  fromTo: "From / To",
  footer: "Simulation and trade rates are saved in this browser. Use the separate CSV controls to save or restore each.",
  statusLanguageChanged: "Language changed.",
  statusTickCommitted: "Tick {tick} committed.",
  statusRateSaved: "Rate edits saved locally; stockpiles change only when you commit a tick.",
  statusTradeUpdated: "Trade rates updated.",
  statusVillagesLoaded: "Loaded {count} villages from {file}.",
  statusTradeCsvLoaded: "Loaded trade rates from {file}.",
  statusVillageCsvExported: "Tick {tick} exported as CSV.",
  statusTradeCsvExported: "Trade rates exported as trade.csv.",
  statusReset: "Reset to the sample villages.",
  statusSaveFailure: "Changes are active for this page but could not be saved in the browser: {error}",
  statusVillageLoadFailure: "Could not load CSV: {error}",
  statusTradeLoadFailure: "Could not load trade CSV: {error}",
  statusRestoreFailure: "Could not restore saved browser data: {error}. Loaded the sample instead.",
  statusLanguageLoadFailure: "Could not load the saved language preference: {error}",
  statusLanguageSaveFailure: "Language changed, but the preference could not be saved: {error}",
  resetConfirmation: "Reset the simulation to the sample villages? Current browser data will be replaced.",
  savedTickLabel: "Saved tick",
  villageResourcesLabel: "Village {village} resources",
  villageRatesLabel: "Village {village} rates",
  historyResourcesLabel: "History entry {index}, village {village} resources",
  resourceFood: "Food",
  resourceFuel: "Fuel",
  resourceTools: "Tools",
  resourceWeapons: "Weapons",
  resourceTradeGoods: "Trade goods",
  resourceMedicine: "Medicine",
  resourceManpower: "Manpower",
  resourceGold: "Gold",
  errorSavedRatesStructure: "Saved exchange rates have an invalid structure.",
  errorSavedGoldValue: "Saved gold value for {resource} must be positive and finite.",
  errorRateInputMissing: "A rate input is missing its village or resource.",
  errorRateUnknownVillage: 'Rate input refers to unknown village "{village}".',
  errorRateEmpty: "{resource} rate cannot be empty.",
  errorRateFinite: "{resource} rate must be a finite number.",
  errorManpowerRateInteger: "Manpower rates must be whole numbers.",
  errorTradeFormMissing: "Trade value form is missing a resource.",
  errorTradeValueMissing: "Every resource needs a valid gold value.",
  errorTradeValuePositive: "Gold value for {resource} must be positive and finite.",
  errorMissingRates: 'Missing rates for village "{village}".',
  errorVillageRateFinite: "Rate for {resource} in {village} must be finite.",
  errorVillageManpowerInteger: "Manpower rate for {village} must be an integer.",
  errorObjectExpected: "{label} must be an object.",
  errorAmountFinite: "{label}.{resource} must be a finite number.",
  errorAmountInteger: "{label}.manpower must be an integer.",
  errorTickNonnegative: "{label} must be a non-negative integer.",
  errorSavedSimulationStructure: "Saved simulation data has an invalid structure.",
  errorVillageIdentity: "Saved village {index} has invalid identity fields.",
  errorVillageEmpty: "Saved village {index} has an empty ID or name.",
  errorDuplicateVillage: 'Saved data contains duplicate village ID "{village}".',
  errorHistoryEntry: "Saved history entry {index} is invalid.",
  errorHistoryVillage: "History entry {index}, village {villageIndex} is invalid.",
  errorHistoryTick: "History entry {index} tick",
  errorHistoryNotCurrent: "Saved history does not end at the current tick.",
  errorCsvQuoteInField: "CSV has a quote inside an unquoted field.",
  errorCsvUnterminatedQuote: "CSV contains an unterminated quoted field.",
  errorCsvFieldEmpty: 'CSV row {row}: "{field}" cannot be empty.',
  errorCsvFieldFinite: 'CSV row {row}: "{field}" must be finite.',
  errorCsvFieldInteger: 'CSV row {row}: "{field}" must be an integer.',
  errorCsvVillageRequired: "CSV must contain a header and at least one village.",
  errorCsvDuplicateHeader: "CSV header contains duplicate columns.",
  errorCsvMissingHeaders: "CSV is missing columns: {headers}.",
  errorCsvUnsupportedHeaders: "CSV contains unsupported columns: {headers}.",
  errorCsvRowLength: "CSV row {row} has {actual} values; expected {expected}.",
  errorCsvIdentityRequired: "CSV row {row}: village ID and name are required.",
  errorCsvDuplicateId: 'CSV row {row}: duplicate village ID "{village}".',
  errorCsvTickInvalid: "CSV row {row}: tick must be a non-negative integer.",
  errorCsvTicksMismatch: "All CSV rows must have the same tick.",
  errorTradeCsvRequired: "Trade CSV must contain a header and at least one resource.",
  errorTradeCsvHeader: 'Trade CSV header must contain "resource" and "gold_value_per_unit".',
  errorTradeCsvRowLength: "Trade CSV row {row} has {actual} values; expected {expected}.",
  errorTradeCsvResource: 'Trade CSV row {row}: "{resource}" is not a supported resource.',
  errorTradeCsvDuplicate: 'Trade CSV row {row}: duplicate resource "{resource}".',
  errorTradeCsvPositive: "Trade CSV row {row}: gold value per unit for {resource} must be positive.",
  errorTradeCsvMissing: "Trade CSV is missing resources: {resources}.",
  errorGoldValuePositive: "Gold value for {resource} must be a positive finite number.",
  errorAmountNonnegative: "Amount must be a non-negative finite number.",
} as const;

type TranslationKey = keyof typeof english;
type TranslationParams = Record<string, string | number>;

const translations = {
  en: english,
  pl: polish,
} satisfies Record<Locale, Record<TranslationKey, string>>;

const resourceKeys = {
  food: "resourceFood",
  fuel: "resourceFuel",
  tools: "resourceTools",
  weapons: "resourceWeapons",
  trade_goods: "resourceTradeGoods",
  medicine: "resourceMedicine",
  manpower: "resourceManpower",
  gold: "resourceGold",
} satisfies Record<ResourceName, TranslationKey>;

let currentLocale: Locale = "en";

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

export function getNumberLocale(): string {
  return currentLocale === "pl" ? "pl-PL" : "en-US";
}

export function resourceLabel(resource: ResourceName): string {
  return t(resourceKeys[resource]);
}

export function t(key: TranslationKey, params: TranslationParams = {}): string {
  return translations[currentLocale][key].replace(
    /\{(\w+)\}/g,
    (match, name: string) => String(params[name] ?? match),
  );
}
