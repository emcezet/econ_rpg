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
import { ExchangeRates } from "./trade";

const STORAGE_KEY = "village-economy-state-v1";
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restoreExchangeRates(value: unknown): ExchangeRates {
  if (!isRecord(value)) {
    throw new Error("Saved exchange rates have an invalid structure.");
  }

  const goldPerUnit = zeroResources();
  for (const resource of RESOURCE_NAMES) {
    const amount = value[resource];
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      throw new Error(`Saved gold value for ${resource} must be positive and finite.`);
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
      warning: `Could not restore saved browser data: ${errorMessage(error)}. Loaded the sample instead.`,
    };
  }
  return {
    state: createInitialState(defaultCsv),
    exchangeRates: defaultExchangeRates(),
    warning: "",
  };
}

let { state, exchangeRates, warning } = loadState();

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
    : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

function renderResourceHeaders(): string {
  return RESOURCE_NAMES.map(
    (resource) => `<th scope="col">${escapeHtml(resource.replace("_", " "))}</th>`,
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
                  ${escapeHtml(village.name)} ${escapeHtml(resource.replace("_", " "))} rate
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
      <th scope="row">All villages</th>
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
      <th scope="row">All villages</th>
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
          <th scope="row">All villages</th>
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
        <th scope="row">${escapeHtml(fromResource.replace("_", " "))}</th>
        ${RESOURCE_NAMES.map((toResource) => {
          const rate = exchangeRates.exchangeRate(fromResource, toResource);
          const formattedRate = new Intl.NumberFormat(undefined, {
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
          <label for="trade-value-${resource}">${escapeHtml(resource.replace("_", " "))}</label>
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
  root.innerHTML = `
    <header class="page-header">
      <div>
        <p class="eyebrow">Village simulation</p>
        <h1>Economy tracker</h1>
        <p class="subtitle">Adjust per-tick resource rates, then commit them to the stockpiles.</p>
      </div>
      <div class="toolbar">
        <label class="button secondary" for="csv-file">Load CSV</label>
        <input id="csv-file" class="file-input" type="file" accept=".csv,text/csv" />
        <button id="export-csv" class="secondary" type="button">Export CSV</button>
        <label class="button secondary" for="trade-csv-file">Load Trade CSV</label>
        <input id="trade-csv-file" class="file-input" type="file" accept=".csv,text/csv" />
        <button id="export-trade-csv" class="secondary" type="button">Export Trade CSV</button>
        <button id="reset" class="quiet" type="button">Reset sample</button>
      </div>
    </header>

    <p id="status" class="status ${messageType}" role="status" aria-live="polite">${escapeHtml(message)}</p>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Tick ${state.tick}</p>
          <h2>Current stockpiles</h2>
        </div>
        <span class="muted">${state.villages.length} villages</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead><tr><th scope="col">Village</th>${renderResourceHeaders()}</tr></thead>
          <tbody>${renderCurrentStockpiles()}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Manual update</p>
          <h2>Rates for the next tick</h2>
        </div>
        <p class="muted">Positive adds stock; negative consumes it. Manpower rates are whole people.</p>
      </div>
      <form id="rates-form">
        <div class="table-scroll">
          <table class="rates-table">
            <thead><tr><th scope="col">Village</th>${renderResourceHeaders()}</tr></thead>
            <tbody>${renderRateInputs()}</tbody>
          </table>
        </div>
        <div class="form-footer">
          <span class="muted">Rates are applied once per committed tick.</span>
          <button type="submit">Commit tick ${state.tick + 1}</button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Timeline</p>
          <h2>Resource history</h2>
        </div>
        <span class="muted">${state.history.length} snapshots</span>
      </div>
      <div class="table-scroll history-scroll">
        <table>
          <thead><tr><th scope="col">Tick</th><th scope="col">Village</th>${renderResourceHeaders()}</tr></thead>
          <tbody>${renderHistory()}</tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Trade</p>
          <h2>Resource conversion rates</h2>
        </div>
        <p class="muted">Set each resource's value in gold; pairwise rates are derived from those values.</p>
      </div>
      <form id="trade-rates-form">
        <div class="table-scroll">
          <table class="trade-values-table">
            <thead><tr><th scope="col">Resource</th><th scope="col">Gold value per unit</th></tr></thead>
            <tbody>${renderTradeValues()}</tbody>
          </table>
        </div>
        <div class="form-footer">
          <span class="muted">Values must be positive. Conversion rates update when applied.</span>
          <button type="submit">Apply trade rates</button>
        </div>
      </form>
      <h3 class="matrix-heading">Pairwise conversions</h3>
      <p class="muted matrix-description">Each cell shows units of the column resource per 1 unit of the row resource.</p>
      <div class="table-scroll">
        <table class="exchange-table">
          <thead>
            <tr>
              <th scope="col">From \\ To</th>
              ${RESOURCE_NAMES.map(
                (resource) =>
                  `<th scope="col">${escapeHtml(resource.replace("_", " "))}</th>`,
              ).join("")}
            </tr>
          </thead>
          <tbody>${renderExchangeRates()}</tbody>
        </table>
      </div>
    </section>

    <footer>Simulation and trade rates are saved in this browser. Use the separate CSV controls to save or restore each.</footer>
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
      `Changes are active for this page but could not be saved in the browser: ${errorMessage(error)}`,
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
      throw new Error("A rate input is missing its village or resource.");
    }
    const villageRates = rates.get(villageId);
    if (!villageRates) {
      throw new Error(`Rate input refers to unknown village "${villageId}".`);
    }
    if (!input.value.trim()) {
      throw new Error(`${resourceValue} rate cannot be empty.`);
    }

    const value = Number(input.value);
    if (!Number.isFinite(value)) {
      throw new Error(`${resourceValue} rate must be a finite number.`);
    }
    if (resourceValue === "manpower" && !Number.isInteger(value)) {
      throw new Error("Manpower rates must be whole numbers.");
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
  const form = document.querySelector<HTMLFormElement>("#rates-form");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const draftRates = readDraftRates(form);
      state = commitTick(state, draftRates);
      render(`Tick ${state.tick} committed and saved.`, "success");
      saveAndReport(`Tick ${state.tick} committed.`);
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
            throw new Error(`Missing rates for village "${village.name}".`);
          }
          return { ...village, rates };
        }),
      };
      updateRateTotals(form);
      saveAndReport("Rate edits saved locally; stockpiles change only when you commit a tick.");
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
        throw new Error("Trade value form is missing a resource.");
      }
      for (const input of inputs) {
        const resource = input.dataset.tradeResource;
        if (!resource || !isResourceName(resource) || !input.value.trim()) {
          throw new Error("Every resource needs a valid gold value.");
        }
        const amount = Number(input.value);
        if (!Number.isFinite(amount) || amount <= 0) {
          throw new Error(`Gold value for ${resource} must be positive and finite.`);
        }
        goldPerUnit[resource] = amount;
      }
      exchangeRates = new ExchangeRates(goldPerUnit);
      render("Trade rates updated.", "success");
      saveAndReport("Trade rates updated.");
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
        render(`Loaded ${state.villages.length} villages from ${file.name}.`, "success");
        saveAndReport(`Loaded ${state.villages.length} villages from ${file.name}.`);
      } catch (error) {
        showStatus(`Could not load CSV: ${errorMessage(error)}`, "error");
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
        render(`Loaded trade rates from ${file.name}.`, "success");
        saveAndReport(`Loaded trade rates from ${file.name}.`);
      } catch (error) {
        showStatus(`Could not load trade CSV: ${errorMessage(error)}`, "error");
      } finally {
        input.value = "";
      }
    });

  document.querySelector<HTMLButtonElement>("#export-csv")?.addEventListener("click", () => {
    downloadCsv();
    showStatus(`Tick ${state.tick} exported as CSV.`, "success");
  });

  document
    .querySelector<HTMLButtonElement>("#export-trade-csv")
    ?.addEventListener("click", () => {
      downloadTradeCsv();
      showStatus("Trade rates exported as trade.csv.", "success");
    });

  document.querySelector<HTMLButtonElement>("#reset")?.addEventListener("click", () => {
    if (!window.confirm("Reset the simulation to the sample villages? Current browser data will be replaced.")) {
      return;
    }
    try {
      state = createInitialState(defaultCsv);
      exchangeRates = defaultExchangeRates();
      render("Reset to the sample villages.", "success");
      saveAndReport("Reset to the sample villages.");
    } catch (error) {
      showStatus(errorMessage(error), "error");
    }
  });
}

render();
