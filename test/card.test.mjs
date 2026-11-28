import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { mockHass, devices } from "./fixtures.mjs";

const dom = new JSDOM("<!doctype html><body></body>", { pretendToBeVisual: true, url: "http://localhost/" });
for (const k of ["window", "document", "HTMLElement", "customElements", "CustomEvent", "Event", "history"]) {
  Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true });
}
const m = await import("../zha-device-table-card.js");
const tick = () => new Promise((r) => setTimeout(r, 0));
const make = async (config, hass = mockHass()) => {
  const el = document.createElement("zha-device-table-card");
  document.body.appendChild(el);
  el.setConfig(config);
  el.hass = hass;
  await tick();
  return el;
};
const q = (el, s) => el.shadowRoot.querySelector(s);
const qa = (el, s) => [...el.shadowRoot.querySelectorAll(s)];
const names = (el) => qa(el, "tbody tr").map((r) => r.querySelector("td").textContent.trim());

test("registers element, editor and customCards entry", () => {
  assert.ok(customElements.get("zha-device-table-card"));
  assert.ok(customElements.get("zha-device-table-card-editor"));
  assert.ok(window.customCards.some((c) => c.type === "zha-device-table-card"));
});
test("rejects bad config", () => {
  const el = document.createElement("zha-device-table-card");
  assert.throws(() => el.setConfig(null));
});
test("calls zha/devices once and renders a row per device, user name preferred", async () => {
  const h = mockHass();
  const el = await make({}, h);
  assert.deepEqual(h.calls, [{ type: "zha/devices" }]);
  assert.deepEqual(names(el), ["Back door", "Coordinator", "Kitchen light", "LUMI lumi.weather"]);
});
test("shows loading before data arrives", () => {
  const el = document.createElement("zha-device-table-card");
  document.body.appendChild(el);
  el.setConfig({});
  assert.match(q(el, ".msg").textContent, /Loading/);
});
test("click on header sorts, second click reverses", async () => {
  const el = await make({});
  q(el, 'th[data-key="lqi"]').click();
  assert.deepEqual(names(el), ["Back door", "LUMI lumi.weather", "Kitchen light", "Coordinator"]); // null lqi last
  q(el, 'th[data-key="lqi"]').click();
  assert.deepEqual(names(el), ["Kitchen light", "LUMI lumi.weather", "Back door", "Coordinator"]);
  assert.equal(q(el, 'th[data-key="lqi"]').getAttribute("aria-sort"), "descending");
});
test("configured sort and columns, unknown columns ignored", async () => {
  const el = await make({ columns: ["name", { key: "ieee", name: "Address" }, "bogus", "nwk"], sort_by: "nwk" });
  assert.deepEqual(qa(el, "th").map((t) => t.textContent), ["Name", "Address", "NWK"]);
  assert.deepEqual(names(el), ["Coordinator", "LUMI lumi.weather", "Back door", "Kitchen light"]);
  assert.equal(qa(el, "tbody tr")[0].querySelectorAll("td")[2].textContent, "0x0000");
});
test("LQI colouring, availability and relative last seen", async () => {
  const el = await make({ sort_by: "name" });
  const rows = qa(el, "tbody tr");
  const lqiCell = (r) => r.querySelectorAll("td")[4];
  assert.ok(lqiCell(rows[0]).classList.contains("bad"));   // Back door 20
  assert.ok(lqiCell(rows[2]).classList.contains("ok"));    // Kitchen 212
  assert.ok(lqiCell(rows[3]).classList.contains("warn"));  // LUMI 74
  assert.match(rows[0].textContent, /Offline/);
  assert.match(rows[0].textContent, /never/);
  assert.equal(m.lqiLevel(null), "");
});
test("search filters rows and keeps focus handling", async () => {
  const el = await make({ show_search: true });
  const s = q(el, "input.search");
  s.value = "aqara"; s.dispatchEvent(new Event("input"));
  assert.deepEqual(names(el), ["Back door"]);
  assert.match(q(el, ".count").textContent, /1 of 4/);
  q(el, "input.search").value = "zzz"; q(el, "input.search").dispatchEvent(new Event("input"));
  assert.match(q(el, ".msg").textContent, /No devices match/);
});
test("device text is escaped", async () => {
  const el = await make({ columns: ["name", "model"], sort_by: "model" });
  assert.equal(el.shadowRoot.innerHTML.includes("<b>"), false);
  const el2 = await make({}, mockHass([{ name: "<img src=x onerror=1>", available: true }]));
  assert.equal(el2.shadowRoot.querySelector("img"), null);
});
test("clicking a row navigates to the device page; clickable false disables", async () => {
  let seen = null;
  window.addEventListener("location-changed", () => (seen = window.location.pathname));
  const el = await make({ sort_by: "name" });
  qa(el, "tbody tr")[2].click();
  assert.equal(seen, "/config/devices/device/reg1");
  const el2 = await make({ clickable: false });
  assert.equal(qa(el2, "tr.row.click").length, 0);
  // device without registry id is not clickable
  assert.equal(qa(el, "tr.row.click").length, 3);
});
test("failed first request shows an error; later failure keeps the table", async () => {
  const el = await make({}, mockHass([], { fail: "Unknown command." }));
  assert.match(q(el, ".msg").textContent, /ZHA is not available.*Unknown command/);
  const el2 = await make({});
  el2._hass = mockHass([], { fail: "boom" });
  await el2._fetch(true);
  assert.equal(names(el2).length, 4);
  assert.match(el2.shadowRoot.textContent, /Update failed: boom/);
});
test("refresh timer re-fetches, and stops on disconnect", async () => {
  const el = await make({ refresh_seconds: 10 });
  const h = el._hass;
  const before = h.calls.length;
  await el._fetch(true);
  assert.equal(h.calls.length, before + 1);
  el.remove();
  assert.equal(el._timer, null);
});
test("refresh_seconds is clamped to 10 and only one request in flight", async () => {
  const el = document.createElement("zha-device-table-card");
  el.setConfig({ refresh_seconds: 1 });
  assert.equal(el._config.refresh_seconds, 10);
  let n = 0, release;
  const hass = { callWS: () => { n++; return new Promise((r) => (release = () => r([]))); } };
  document.body.appendChild(el); el.hass = hass;
  el._fetch(true); el._fetch(true);
  assert.equal(n, 1); release(); await tick();
});
test("empty ZHA list", async () => {
  const el = await make({}, mockHass([]));
  assert.match(q(el, ".msg").textContent, /no devices/);
});
test("helpers", () => {
  assert.equal(m.ageText(null), "never");
  assert.equal(m.ageText(1000, 1000 + 90 * 60000), "2 h ago");
  assert.equal(m.lastSeenMs("garbage"), null);
  assert.equal(m.lastSeenMs(1700000000), 1700000000000);
  assert.equal(m.resolveColumns(["x"]).length, 8);
  assert.equal(m.sortDevices(devices(), "bogus")[0].user_given_name, "Back door");
});
test("editor builds a form and emits config-changed", () => {
  const ed = document.createElement("zha-device-table-card-editor");
  document.body.appendChild(ed);
  ed.setConfig({ title: "T" });
  const form = ed.querySelector("ha-form");
  assert.ok(form.schema.some((s) => s.name === "sort_by"));
  let got; ed.addEventListener("config-changed", (e) => (got = e.detail.config));
  form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { title: "T", show_search: true, sort_by: "" } } }));
  assert.deepEqual(got, { title: "T", show_search: true });
});
test("search box does not steal focus on render", async () => {
  const el = await make({ show_search: true });
  assert.equal(el.shadowRoot.activeElement, null);
});
