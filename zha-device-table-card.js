/*!
 * ZHA Device Table Card for Home Assistant
 * MIT License. Independent implementation; no code from other cards.
 * A sortable table of your ZHA (Zigbee) devices with signal quality, availability and last seen,
 * read from Home Assistant's ZHA websocket command "zha/devices".
 */
const CARD_VERSION = "1.0.1";
// Reserved for a future optional supporter tier. Nothing is gated today.
const PRO_ENABLED = false;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Column catalogue: label, how to read the sortable value, how to display it.
export const COLUMNS = {
  name: { label: "Name", get: (d) => d.user_given_name || d.name || "" },
  available: { label: "Online", get: (d) => (d.available ? 1 : 0), show: (d) => (d.available ? "Online" : "Offline"), kind: "status" },
  manufacturer: { label: "Manufacturer", get: (d) => d.manufacturer || "" },
  model: { label: "Model", get: (d) => d.model || "" },
  ieee: { label: "IEEE", get: (d) => d.ieee || "" },
  nwk: { label: "NWK", get: (d) => (Number.isFinite(Number(d.nwk)) ? Number(d.nwk) : null), show: (d) => (d.nwk === undefined || d.nwk === null ? "" : "0x" + Number(d.nwk).toString(16).padStart(4, "0")) },
  lqi: { label: "LQI", get: (d) => num(d.lqi), kind: "lqi" },
  rssi: { label: "RSSI", get: (d) => num(d.rssi) },
  last_seen: { label: "Last seen", get: (d) => lastSeenMs(d.last_seen), kind: "age" },
  power_source: { label: "Power", get: (d) => d.power_source || "" },
  quirk_class: { label: "Quirk", get: (d) => d.quirk_class || "" },
  area_id: { label: "Area", get: (d) => d.area_id || "" },
};
const DEFAULT_COLUMNS = ["name", "available", "manufacturer", "model", "lqi", "rssi", "last_seen", "power_source"];

function num(v) { return v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null; }
export function lastSeenMs(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v > 1e12 ? v : v * 1000;
  if (typeof v === "string" && v) { const t = Date.parse(v); return Number.isFinite(t) ? t : null; }
  return null;
}
export function ageText(ms, now = Date.now()) {
  if (ms === null || ms === undefined) return "never";
  const m = Math.max(0, Math.round((now - ms) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
}
export function lqiLevel(v, warn = 100, bad = 50) {
  if (v === null || v === undefined) return "";
  return v < bad ? "bad" : v < warn ? "warn" : "ok";
}

// Normalise the "columns" option: strings or {key, name}; unknown keys are dropped.
export function resolveColumns(list) {
  const src = Array.isArray(list) && list.length ? list : DEFAULT_COLUMNS;
  const out = [];
  for (const c of src) {
    const key = typeof c === "string" ? c : c && c.key;
    if (!COLUMNS[key] || out.some((o) => o.key === key)) continue;
    out.push({ key, label: (c && typeof c === "object" && c.name) || COLUMNS[key].label });
  }
  return out.length ? out : DEFAULT_COLUMNS.map((key) => ({ key, label: COLUMNS[key].label }));
}

export function sortDevices(devices, key, dir = "asc") {
  const col = COLUMNS[key] || COLUMNS.name;
  const f = dir === "desc" ? -1 : 1;
  return [...devices].sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1; // empty values always last
    if (y === null) return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * f;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" }) * f;
  });
}

export function filterDevices(devices, text) {
  const t = String(text || "").trim().toLowerCase();
  if (!t) return devices;
  return devices.filter((d) => ["name", "user_given_name", "manufacturer", "model", "ieee", "quirk_class"].some((k) => String(d[k] ?? "").toLowerCase().includes(t)));
}

const CSS = `
:host{display:block}
ha-card{overflow:hidden}
.head{display:flex;align-items:center;gap:12px;padding:12px 16px 4px}
.title{flex:1;font-size:var(--ha-card-header-font-size,20px);color:var(--primary-text-color);font-weight:500}
.count{font-size:13px;color:var(--secondary-text-color)}
input.search{font:inherit;font-size:14px;padding:6px 10px;border-radius:8px;border:1px solid var(--divider-color,#8884);background:transparent;color:var(--primary-text-color);width:150px;max-width:40%}
.scroll{overflow:auto;padding:4px 8px 12px}
table{border-collapse:collapse;width:100%;font-size:13px;color:var(--primary-text-color)}
th{position:sticky;top:0;background:var(--card-background-color,#1c1c1c);text-align:left;font-weight:500;color:var(--secondary-text-color);padding:8px;cursor:pointer;white-space:nowrap;user-select:none;border:0;font:inherit;font-weight:500}
th[aria-sort="ascending"]::after{content:" \\25B2";font-size:10px}
th[aria-sort="descending"]::after{content:" \\25BC";font-size:10px}
td{padding:7px 8px;border-top:1px solid var(--divider-color,#8883);white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis}
tr.row.click{cursor:pointer}
tr.row.click:hover td,tr.row.click:focus td{background:var(--secondary-background-color,#8882)}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:middle;background:var(--error-color,#db4437)}
.dot.on{background:var(--success-color,#43a047)}
.ok{color:var(--success-color,#43a047)}.warn{color:var(--warning-color,#ffa600)}.bad{color:var(--error-color,#db4437)}
.msg{padding:16px;color:var(--secondary-text-color);font-size:14px}
`;

export class ZhaDeviceTableCard extends HTMLElement {
  static getConfigElement() { return document.createElement("zha-device-table-card-editor"); }
  static getStubConfig() { return { title: "Zigbee devices" }; }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._devices = null; this._error = null; this._search = ""; this._inflight = false; this._lastFetch = 0;
  }
  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const refresh = num(config.refresh_seconds);
    this._config = { show_search: false, clickable: true, sort_by: "name", sort_dir: "asc", lqi_warn: 100, lqi_bad: 50, ...config };
    this._config.refresh_seconds = refresh === null ? 60 : Math.max(10, refresh);
    this._cols = resolveColumns(config.columns);
    this._sortKey = COLUMNS[this._config.sort_by] ? this._config.sort_by : "name";
    this._sortDir = this._config.sort_dir === "desc" ? "desc" : "asc";
    this._built = false;
    this._render();
  }
  getCardSize() { return 6; }
  connectedCallback() { this._startTimer(); }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  _startTimer() {
    clearInterval(this._timer);
    if (this._config && typeof setInterval === "function") this._timer = setInterval(() => this._fetch(true), this._config.refresh_seconds * 1000);
  }
  set hass(hass) {
    this._hass = hass;
    if (this._lastFetch === 0) this._fetch(true);
  }
  // Ask ZHA for its device list. One request at a time; a failed request keeps the last good table.
  async _fetch(force) {
    if (!this._hass || typeof this._hass.callWS !== "function" || this._inflight) return;
    if (!force && Date.now() - this._lastFetch < this._config.refresh_seconds * 1000) return;
    this._inflight = true; this._lastFetch = Date.now() || 1;
    try {
      const res = await this._hass.callWS({ type: "zha/devices" });
      this._devices = Array.isArray(res) ? res : [];
      this._error = null;
    } catch (e) {
      const msg = (e && e.message) || "";
      // Without the ZHA integration Home Assistant answers "unknown_command" ("Unknown command."), which says nothing useful.
      this._error = (e && e.code === "unknown_command") || /^unknown command\.?$/i.test(msg)
        ? `ZHA is not available. Is the ZHA integration set up? (Home Assistant answered: ${msg || "unknown command"})`
        : msg || "Could not read ZHA devices. Is the ZHA integration set up?";
    } finally {
      this._inflight = false;
      this._render();
    }
  }
  _view() {
    const list = filterDevices(this._devices || [], this._search);
    return sortDevices(list, this._sortKey, this._sortDir);
  }
  _render() {
    if (!this._config) return;
    const c = this._config;
    const rows = this._devices ? this._view() : [];
    const now = Date.now();
    let body;
    if (this._error && !this._devices) body = `<div class="msg" role="alert">${esc(this._error)}</div>`;
    else if (!this._devices) body = `<div class="msg">Loading ZHA devices…</div>`;
    else if (!rows.length) body = `<div class="msg">${this._search ? "No devices match." : "ZHA reports no devices."}</div>`;
    else {
      const head = this._cols.map((col) => {
        const sort = col.key === this._sortKey ? (this._sortDir === "asc" ? "ascending" : "descending") : "none";
        return `<th scope="col" tabindex="0" data-key="${esc(col.key)}" aria-sort="${sort}">${esc(col.label)}</th>`;
      }).join("");
      const trs = rows.map((d, i) => {
        const tds = this._cols.map((col) => {
          const def = COLUMNS[col.key];
          if (def.kind === "status") return `<td><span class="dot${d.available ? " on" : ""}"></span>${esc(def.show(d))}</td>`;
          if (def.kind === "lqi") { const v = def.get(d); return `<td class="${lqiLevel(v, c.lqi_warn, c.lqi_bad)}">${v === null ? "" : esc(v)}</td>`; }
          if (def.kind === "age") return `<td>${esc(ageText(def.get(d), now))}</td>`;
          const v = def.show ? def.show(d) : def.get(d);
          return `<td title="${esc(v)}">${esc(v ?? "")}</td>`;
        }).join("");
        const click = c.clickable && d.device_reg_id;
        return `<tr class="row${click ? " click" : ""}" data-i="${i}"${click ? ' tabindex="0" role="link"' : ""}>${tds}</tr>`;
      }).join("");
      body = `<div class="scroll"${c.max_height ? ` style="max-height:${Number(c.max_height) || 400}px"` : ""}><table><thead><tr>${head}</tr></thead><tbody>${trs}</tbody></table></div>`;
    }
    const active = this.shadowRoot.activeElement;
    const keepFocus = !!active && active === this.shadowRoot.querySelector("input.search");
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="head"><div class="title">${esc(c.title || "ZHA devices")}</div>` +
      (this._devices ? `<span class="count">${rows.length} of ${this._devices.length}</span>` : "") +
      (c.show_search ? `<input class="search" type="search" placeholder="Filter" aria-label="Filter devices" value="${esc(this._search)}">` : "") +
      `</div>${body}${this._error && this._devices ? `<div class="msg" role="alert">Update failed: ${esc(this._error)}</div>` : ""}</ha-card>`;
    this._rows = rows;
    this._wire();
    if (keepFocus) { const s = this.shadowRoot.querySelector("input.search"); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
  }
  _wire() {
    const root = this.shadowRoot;
    root.querySelectorAll("th").forEach((th) => {
      const go = () => {
        const k = th.dataset.key;
        if (k === this._sortKey) this._sortDir = this._sortDir === "asc" ? "desc" : "asc"; else { this._sortKey = k; this._sortDir = "asc"; }
        this._render();
      };
      th.addEventListener("click", go);
      th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    root.querySelectorAll("tr.row.click").forEach((tr) => {
      const open = () => {
        const d = this._rows[Number(tr.dataset.i)];
        if (!d || !d.device_reg_id) return;
        history.pushState(null, "", `/config/devices/device/${encodeURIComponent(d.device_reg_id)}`);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      };
      tr.addEventListener("click", open);
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    });
    const s = root.querySelector("input.search");
    if (s) s.addEventListener("input", () => { this._search = s.value; this._render(); });
  }
}

const EDITOR_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "sort_by", selector: { select: { mode: "dropdown", options: Object.keys(COLUMNS).map((k) => ({ value: k, label: COLUMNS[k].label })) } } },
  { name: "sort_dir", selector: { select: { mode: "dropdown", options: [{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }] } } },
  { name: "show_search", selector: { boolean: {} } },
  { name: "clickable", selector: { boolean: {} } },
  { name: "refresh_seconds", selector: { number: { min: 10, max: 3600, step: 5, unit_of_measurement: "s", mode: "box" } } },
  { name: "max_height", selector: { number: { min: 100, max: 1500, step: 10, unit_of_measurement: "px", mode: "box" } } },
];

export class ZhaDeviceTableCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this._render(); }
  set hass(h) { this._hass = h; if (this._form) this._form.hass = h; }
  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => (s.name || "").replace(/_/g, " ");
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const config = { ...(this._config || {}), ...(ev.detail.value || {}) };
        for (const k of Object.keys(config)) if (config[k] === "" || config[k] === undefined || config[k] === null) delete config[k];
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = EDITOR_SCHEMA;
    this._form.data = { sort_by: "name", sort_dir: "asc", show_search: false, clickable: true, refresh_seconds: 60, ...this._config };
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("zha-device-table-card")) customElements.define("zha-device-table-card", ZhaDeviceTableCard);
  if (!customElements.get("zha-device-table-card-editor")) customElements.define("zha-device-table-card-editor", ZhaDeviceTableCardEditor);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === "zha-device-table-card")) {
    window.customCards.push({ type: "zha-device-table-card", name: "ZHA Device Table Card", description: "Sortable table of ZHA devices with LQI, RSSI, availability and last seen.", preview: false });
  }
  console.info(`%c ZHA-DEVICE-TABLE-CARD %c v${CARD_VERSION} `, "color:white;background:#03a9f4;font-weight:700", "color:#03a9f4;background:white");
}
