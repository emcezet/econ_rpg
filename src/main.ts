import defaultCsv from "../data/initial_villages.csv?raw";
import defaultTradeCsv from "../data/trade.csv?raw";
import "./style.css";
import {
  RESOURCE_NAMES,
  commitTick,
  createSimulation,
  isResourceName,
  restoreSimulation,
  type ResourceName,
  type ResourceValues,
  type SimulationState,
  type Village,
  zeroResources,
} from "./model";
import {
  createInitialState,
  parseTradeRatesCsv,
  serializeSimulation,
  serializeTradeRates,
} from "./csv";
import {
  getNumberLocale,
  resourceLabel,
  setLocale,
  t,
  type Locale,
} from "./i18n";
import { ExchangeRates } from "./trade";

const STORAGE_KEY = "village-economy-state-v1";
const LANGUAGE_STORAGE_KEY = "village-economy-language-v1";
const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("App root element is missing.");
}
const root: HTMLDivElement = app;

function defaultExchangeRates(): ExchangeRates {
  return parseTradeRatesCsv(defaultTradeCsv);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isLocale(value: string): value is Locale {
  return value === "en" || value === "pl";
}

let languagePreferenceError: unknown;

function loadLocale(): Locale {
  try {
    const savedLocale = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (savedLocale && isLocale(savedLocale)) {
      return savedLocale;
    }
  } catch (error) {
    languagePreferenceError = error;
  }
  return navigator.language.toLowerCase().startsWith("pl") ? "pl" : "en";
}

let locale = loadLocale();
setLocale(locale);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restoreExchangeRates(value: unknown): ExchangeRates {
  if (!isRecord(value)) {
    throw new Error(t("errorSavedRatesStructure"));
  }

  const goldPerUnit = zeroResources();
  for (const resource of RESOURCE_NAMES) {
    const amount = value[resource];
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      throw new Error(
        t("errorSavedGoldValue", { resource: resourceLabel(resource) }),
      );
    }
    goldPerUnit[resource] = amount;
  }
  return new ExchangeRates(goldPerUnit);
}

function loadState(): {
  state: SimulationState;
  exchangeRates: ExchangeRates;
  warning: string;
} {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed: unknown = JSON.parse(saved);
      if (isRecord(parsed) && "simulation" in parsed) {
        return {
          state: restoreSimulation(parsed.simulation),
          exchangeRates:
            parsed.exchangeRates === undefined
              ? defaultExchangeRates()
              : restoreExchangeRates(parsed.exchangeRates),
          warning: "",
        };
      }
      return {
        state: restoreSimulation(parsed),
        exchangeRates: defaultExchangeRates(),
        warning: "",
      };
    }
  } catch (error) {
    return {
      state: createInitialState(defaultCsv),
      exchangeRates: defaultExchangeRates(),
      warning: t("statusRestoreFailure", { error: errorMessage(error) }),
    };
  }
  return {
    state: createInitialState(defaultCsv),
    exchangeRates: defaultExchangeRates(),
    warning: "",
  };
}

let { state, exchangeRates, warning } = loadState();
if (languagePreferenceError !== undefined) {
  const languageWarning = t("statusLanguageLoadFailure", {
    error: errorMessage(languagePreferenceError),
  });
  warning = warning ? `${warning} ${languageWarning}` : languageWarning;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatNumber(value: number, resource: ResourceName): string {
  return resource === "manpower"
    ? String(value)
    : new Intl.NumberFormat(getNumberLocale(), {
        maximumFractionDigits: 2,
      }).format(value);
}

function renderResourceHeaders(): string {
  return RESOURCE_NAMES.map(
    (resource) => `<th scope="col">${escapeHtml(resourceLabel(resource))}</th>`,
  ).join("");
}

function sumResources(resourceValues: readonly ResourceValues[]): ResourceValues {
  const totals = zeroResources();
  for (const values of resourceValues) {
    for (const resource of RESOURCE_NAMES) {
      totals[resource] += values[resource];
    }
  }
  return totals;
}

function renderRateInputs(): string {
  const rows = state.villages
    .map(
      (village) => `
        <tr>
          <th scope="row">${escapeHtml(village.name)}</th>
          ${RESOURCE_NAMES.map(
            (resource) => `
              <td>
                <label class="sr-only" for="rate-${escapeHtml(village.id)}-${resource}">
                  ${escapeHtml(
                    t("rateInputLabel", {
                      village: village.name,
                      resource: resourceLabel(resource),
                    }),
                  )}
                </label>
                <input
                  id="rate-${escapeHtml(village.id)}-${resource}"
                  data-village-id="${escapeHtml(village.id)}"
                  data-resource="${resource}"
                  type="number"
                  step="${resource === "manpower" ? "1" : "any"}"
                  value="${village.rates[resource]}"
                  required
                />
              </td>`,
          ).join("")}
        </tr>`,
    )
    .join("");
  const totals = sumResources(state.villages.map((village) => village.rates));
  const totalRow = `
    <tr class="totals-row">
      <th scope="row">${t("allVillages")}</th>
      ${RESOURCE_NAMES.map(
        (resource) =>
          `<td data-rate-total="${resource}">${formatNumber(totals[resource], resource)}</td>`,
      ).join("")}
    </tr>`;
  return rows + totalRow;
}

function renderCurrentStockpiles(): string {
  const rows = state.villages
    .map(
      (village) => `
        <tr>
          <th scope="row">${escapeHtml(village.name)}</th>
          ${RESOURCE_NAMES.map(
            (resource) => `<td>${formatNumber(village.resources[resource], resource)}</td>`,
          ).join("")}
        </tr>`,
    )
    .join("");
  const totals = sumResources(state.villages.map((village) => village.resources));
  return `${rows}
    <tr class="totals-row">
      <th scope="row">${t("allVillages")}</th>
      ${RESOURCE_NAMES.map(
        (resource) => `<td>${formatNumber(totals[resource], resource)}</td>`,
      ).join("")}
    </tr>`;
}

function renderHistory(): string {
  return state.history
    .map((snapshot) => {
      const rows = snapshot.villages
        .map(
          (village, index) => `
              <tr${index === 0 ? ' class="tick-start"' : ""}>
                <td>${snapshot.tick}</td>
                <th scope="row">${escapeHtml(village.name)}</th>
                ${RESOURCE_NAMES.map(
                  (resource) =>
                    `<td>${formatNumber(village.resources[resource], resource)}</td>`,
                ).join("")}
              </tr>`,
        )
        .join("");
      const totals = sumResources(
        snapshot.villages.map((village) => village.resources),
      );
      return `${rows}
        <tr class="totals-row tick-total">
          <td>${snapshot.tick}</td>
          <th scope="row">${t("allVillages")}</th>
          ${RESOURCE_NAMES.map(
            (resource) => `<td>${formatNumber(totals[resource], resource)}</td>`,
          ).join("")}
        </tr>`;
    })
    .join("");
}

function renderExchangeRates(): string {
  return RESOURCE_NAMES.map(
    (fromResource) => `
      <tr>
        <th scope="row">${escapeHtml(resourceLabel(fromResource))}</th>
        ${RESOURCE_NAMES.map((toResource) => {
          const rate = exchangeRates.exchangeRate(fromResource, toResource);
          const formattedRate = new Intl.NumberFormat(getNumberLocale(), {
            maximumFractionDigits: 4,
          }).format(rate);
          return `<td${fromResource === toResource ? ' class="same-resource"' : ""}>${formattedRate}</td>`;
        }).join("")}
      </tr>`,
  ).join("");
}

function renderTradeValues(): string {
  return RESOURCE_NAMES.map(
    (resource) => `
      <tr>
        <th scope="row">
          <label for="trade-value-${resource}">${escapeHtml(resourceLabel(resource))}</label>
        </th>
        <td>
          <input
            id="trade-value-${resource}"
            data-trade-resource="${resource}"
            type="number"
            min="0"
            step="any"
            value="${exchangeRates.goldPerUnit[resource]}"
            required
          />
        </td>
      </tr>`,
  ).join("");
}

function render(message = warning, messageType = "info"): void {
  warning = "";
  document.documentElement.lang = locale;
  document.title = t("appTitle");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", t("metaDescription"));
  root.innerHTML = `
    <header class="page-header">
      <div>
        <p class="eyebrow">${t("appEyebrow")}</p>
        <h1>${t("appTitle")}</h1>
        <p class="subtitle">${t("appSubtitle")}</p>
      </div>
      <div class="toolbar">
        <label class="button secondary" for="csv-file">${t("loadCsv")}</label>
        <input id="csv-file" class="file-input" type="file" accept=".csv,text/csv" />
        <button id="export-csv" class="secondary" type="button">${t("exportCsv")}</button>
        <label class="button secondary" for="trade-csv-file">${t("loadTradeCsv")}</label>
        <input id="trade-csv-file" class="file-input" type="file" accept=".csv,text/csv" />
        <button id="export-trade-csv" class="secondary" type="button">${t("exportTradeCsv")}</button>
        <button id="reset" class="quiet" type="button">${t("resetSample")}</button>
        <label for="language-select">${t("language")}</label>
        <select id="language-select" aria-label="${t("language")}">
          <option value="en"${locale === "en" ? " selected" : ""}>${t("languageEnglish")}</option>
          <option value="pl"${locale === "pl" ? " selected" : ""}>${t("languagePolish")}</option>
        </select>
      </div>
    </header>

    <p id="status" class="status ${messageType}" role="status" aria-live="polite">${escapeHtml(message)}</p>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">${t("tick", { tick: state.tick })}</p>
          <h2>${t("currentStockpiles")}</h2>
        </div>
        <span class="muted">${t("villageCount", { count: state.villages.length })}</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr><th scope="col">${t("village")}</th>${renderResourceHeaders()}</tr></thead>
          <tbody>${renderCurrentStockpiles()}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">${t("manualUpdate")}</p>
          <h2>${t("nextTickRates")}</h2>
        </div>
        <p class="muted">${t("rateHelp")}</p>
      </div>
      <form id="rates-form">
        <div class="table-scroll">
          <table class="rates-table">
            <thead><tr><th scope="col">${t("village")}</th>${renderResourceHeaders()}</tr></thead>
            <tbody>${renderRateInputs()}</tbody>
          </table>
        </div>
        <div class="form-footer">
          <span class="muted">${t("rateFooter")}</span>
          <button type="submit">${t("commitTick", { tick: state.tick + 1 })}</button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">${t("timeline")}</p>
          <h2>${t("resourceHistory")}</h2>
        </div>
        <span class="muted">${t("snapshotCount", { count: state.history.length })}</span>
      </div>
      <div class="table-scroll history-scroll">
        <table>
          <thead><tr><th scope="col">${t("tickColumn")}</th><th scope="col">${t("village")}</th>${renderResourceHeaders()}</tr></thead>
          <tbody>${renderHistory()}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">${t("trade")}</p>
          <h2>${t("conversionRates")}</h2>
        </div>
        <p class="muted">${t("tradeHelp")}</p>
      </div>
      <form id="trade-rates-form">
        <div class="table-scroll">
          <table class="trade-values-table">
            <thead><tr><th scope="col">${t("resource")}</th><th scope="col">${t("goldValuePerUnit")}</th></tr></thead>
            <tbody>${renderTradeValues()}</tbody>
          </table>
        </div>
        <div class="form-footer">
          <span class="muted">${t("tradeFooter")}</span>
          <button type="submit">${t("applyTradeRates")}</button>
        </div>
      </form>
      <h3 class="matrix-heading">${t("pairwiseConversions")}</h3>
      <p class="muted matrix-description">${t("matrixHelp")}</p>
      <div class="table-scroll">
        <table class="exchange-table">
          <thead>
            <tr>
              <th scope="col">${t("fromTo")}</th>
              ${RESOURCE_NAMES.map(
                (resource) =>
                  `<th scope="col">${escapeHtml(resourceLabel(resource))}</th>`,
              ).join("")}
            </tr>
          </thead>
          <tbody>${renderExchangeRates()}</tbody>
        </table>
      </div>
    </section>

    <footer>${t("footer")}</footer>
  `;

  bindEvents();
}

function showStatus(message: string, type = "info"): void {
  const status = document.querySelector<HTMLParagraphElement>("#status");
  if (status) {
    status.textContent = message;
    status.className = `status ${type}`;
  }
}

function saveState(): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      simulation: state,
      exchangeRates: exchangeRates.goldPerUnit,
    }),
  );
}

function saveAndReport(successMessage: string): void {
  try {
    saveState();
    showStatus(successMessage, "success");
  } catch (error) {
    showStatus(
      t("statusSaveFailure", { error: errorMessage(error) }),
      "error",
    );
  }
}

function readDraftRates(form: HTMLFormElement): Map<string, ResourceValues> {
  const rates = new Map<string, ResourceValues>();
  for (const village of state.villages) {
    rates.set(village.id, zeroResources());
  }

  for (const input of form.querySelectorAll<HTMLInputElement>(
    "input[data-village-id][data-resource]",
  )) {
    const villageId = input.dataset.villageId;
    const resourceValue = input.dataset.resource;
    if (!villageId || !resourceValue || !isResourceName(resourceValue)) {
      throw new Error(t("errorRateInputMissing"));
    }
    const villageRates = rates.get(villageId);
    if (!villageRates) {
      throw new Error(t("errorRateUnknownVillage", { village: villageId }));
    }
    if (!input.value.trim()) {
      throw new Error(
        t("errorRateEmpty", { resource: resourceLabel(resourceValue) }),
      );
    }

    const value = Number(input.value);
    if (!Number.isFinite(value)) {
      throw new Error(
        t("errorRateFinite", { resource: resourceLabel(resourceValue) }),
      );
    }
    if (resourceValue === "manpower" && !Number.isInteger(value)) {
      throw new Error(t("errorManpowerRateInteger"));
    }
    villageRates[resourceValue] = value;
  }

  return rates;
}

function updateRateTotals(form: HTMLFormElement): void {
  const totalCells = form.querySelectorAll<HTMLElement>("[data-rate-total]");
  const showInvalidTotals = () => {
    for (const cell of totalCells) {
      cell.textContent = "—";
    }
  };
  const expectedInputs = state.villages.length * RESOURCE_NAMES.length;
  const inputs = form.querySelectorAll<HTMLInputElement>(
    "input[data-village-id][data-resource]",
  );
  if (inputs.length !== expectedInputs) {
    showInvalidTotals();
    return;
  }

  const totals = zeroResources();
  for (const input of inputs) {
    const resource = input.dataset.resource;
    if (!resource || !isResourceName(resource) || !input.value.trim()) {
      showInvalidTotals();
      return;
    }
    const value = Number(input.value);
    if (
      !Number.isFinite(value) ||
      (resource === "manpower" && !Number.isInteger(value))
    ) {
      showInvalidTotals();
      return;
    }
    totals[resource] += value;
  }

  for (const cell of totalCells) {
    const resource = cell.dataset.rateTotal;
    if (resource && isResourceName(resource)) {
      cell.textContent = formatNumber(totals[resource], resource);
    }
  }
}

function downloadCsv(): void {
  const blob = new Blob([serializeSimulation(state)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `village-economy-tick-${state.tick}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadTradeCsv(): void {
  const blob = new Blob([serializeTradeRates(exchangeRates)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "trade.csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindEvents(): void {
  document
    .querySelector<HTMLSelectElement>("#language-select")
    ?.addEventListener("change", (event) => {
      const selectedLocale = (event.currentTarget as HTMLSelectElement).value;
      if (!isLocale(selectedLocale)) {
        return;
      }
      locale = selectedLocale;
      setLocale(locale);
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
        render(t("statusLanguageChanged"), "success");
      } catch (error) {
        render(
          t("statusLanguageSaveFailure", { error: errorMessage(error) }),
          "error",
        );
      }
    });

  const form = document.querySelector<HTMLFormElement>("#rates-form");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const draftRates = readDraftRates(form);
      state = commitTick(state, draftRates);
      render(t("statusTickCommitted", { tick: state.tick }), "success");
      saveAndReport(t("statusTickCommitted", { tick: state.tick }));
    } catch (error) {
      showStatus(errorMessage(error), "error");
    }
  });

  form?.addEventListener("input", () => {
    updateRateTotals(form);
  });

  form?.addEventListener("change", () => {
    try {
      const draftRates = readDraftRates(form);
      state = {
        ...state,
        villages: state.villages.map((village) => {
          const rates = draftRates.get(village.id);
          if (!rates) {
            throw new Error(
              t("errorMissingRates", { village: village.name }),
            );
          }
          return { ...village, rates };
        }),
      };
      updateRateTotals(form);
      saveAndReport(t("statusRateSaved"));
    } catch (error) {
      showStatus(errorMessage(error), "error");
    }
  });

  const tradeForm = document.querySelector<HTMLFormElement>("#trade-rates-form");
  tradeForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const goldPerUnit = zeroResources();
      const inputs = tradeForm.querySelectorAll<HTMLInputElement>(
        "input[data-trade-resource]",
      );
      if (inputs.length !== RESOURCE_NAMES.length) {
        throw new Error(t("errorTradeFormMissing"));
      }
      for (const input of inputs) {
        const resource = input.dataset.tradeResource;
        if (!resource || !isResourceName(resource) || !input.value.trim()) {
          throw new Error(t("errorTradeValueMissing"));
        }
        const amount = Number(input.value);
        if (!Number.isFinite(amount) || amount <= 0) {
          throw new Error(
            t("errorTradeValuePositive", { resource: resourceLabel(resource) }),
          );
        }
        goldPerUnit[resource] = amount;
      }
      exchangeRates = new ExchangeRates(goldPerUnit);
      render(t("statusTradeUpdated"), "success");
      saveAndReport(t("statusTradeUpdated"));
    } catch (error) {
      showStatus(errorMessage(error), "error");
    }
  });

  document.querySelector<HTMLInputElement>("#csv-file")?.addEventListener(
    "change",
    async (event) => {
      const input = event.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) {
        return;
      }
      try {
        state = createInitialState(await file.text());
        const message = t("statusVillagesLoaded", {
          count: state.villages.length,
          file: file.name,
        });
        render(message, "success");
        saveAndReport(message);
      } catch (error) {
        showStatus(
          t("statusVillageLoadFailure", { error: errorMessage(error) }),
          "error",
        );
      } finally {
        input.value = "";
      }
    },
  );

  document
    .querySelector<HTMLInputElement>("#trade-csv-file")
    ?.addEventListener("change", async (event) => {
      const input = event.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) {
        return;
      }
      try {
        exchangeRates = parseTradeRatesCsv(await file.text());
        const message = t("statusTradeCsvLoaded", { file: file.name });
        render(message, "success");
        saveAndReport(message);
      } catch (error) {
        showStatus(
          t("statusTradeLoadFailure", { error: errorMessage(error) }),
          "error",
        );
      } finally {
        input.value = "";
      }
    });

  document.querySelector<HTMLButtonElement>("#export-csv")?.addEventListener("click", () => {
    downloadCsv();
    showStatus(t("statusVillageCsvExported", { tick: state.tick }), "success");
  });

  document
    .querySelector<HTMLButtonElement>("#export-trade-csv")
    ?.addEventListener("click", () => {
      downloadTradeCsv();
      showStatus(t("statusTradeCsvExported"), "success");
    });

  document.querySelector<HTMLButtonElement>("#reset")?.addEventListener("click", () => {
    if (!window.confirm(t("resetConfirmation"))) {
      return;
    }
    try {
      state = createInitialState(defaultCsv);
      exchangeRates = defaultExchangeRates();
      render(t("statusReset"), "success");
      saveAndReport(t("statusReset"));
    } catch (error) {
      showStatus(errorMessage(error), "error");
    }
  });
}

render();
