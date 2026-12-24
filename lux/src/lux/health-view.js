import { html } from "lit";
import { states } from "./health-model.js";

const stamp = value => value ? new Date(value).toLocaleString("en-GB", {
  timeZone:"UTC", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit",
}) + " UTC" : "None recorded";

export function healthView(page) {
  const h = page.health;
  const scope = page.healthScope;
  const query = page.healthQuery.toLowerCase().trim();
  const visible = h?.rows.filter(p =>
    (scope === "all" || (scope === "attention" && p.attention) ||
      (scope === "failed" && p.failed) || scope === p.state) &&
    (p.title + " /" + p.suffix).toLowerCase().includes(query));
  return html`<section class="health" aria-label="Navigation health">
    <div class="row">
      <h2>Navigation health</h2>
      <small>Hourly · visible portals only</small>
      <button class="push" ?disabled=${page.healthBusy} @click=${page.readHealth}>
        ${page.healthBusy ? "Checking…" : "Refresh status"}
      </button>
    </div>
    ${page.healthError ? html`<p class="warn" role="alert">Health data unavailable. Check access and retry.</p>` : ""}
    ${h ? html`
      <div class="health-grid">
        <div>Portal coverage<strong>${h.fresh} / ${h.total}</strong>
          <progress max=${h.total || 1} value=${h.fresh} aria-label="Fresh snapshots"></progress>
          <small>${h.noMenu} without a menu</small></div>
        <div>Last refresh<strong class="stamp">${stamp(h.latest)}</strong>
          <small>Latest successful snapshot</small></div>
        <div>Failures<strong class=${h.failed ? "danger" : ""}>${h.failed}</strong>
          <small>Awaiting a successful retry</small></div>
        <div>Stale snapshots<strong class=${h.stale ? "danger" : ""}>${h.stale}</strong>
          <small>Expired after 3 hours</small></div>
      </div>
      ${h.overdue ? html`<p class="warn">No successful refresh in 75 minutes. Check the scheduled job.</p>` : ""}
      <details>
        <summary>Portal details · ${h.attention} need attention · Checked ${stamp(h.checked)}</summary>
        <div class="row tools">
          <input aria-label="Find portal" placeholder="Find portal or suffix" .value=${page.healthQuery}
            @input=${e => page.set("healthQuery", e.target.value)} />
          <select aria-label="Health filter" .value=${scope}
            @change=${e => page.set("healthScope", e.target.value)}>
            <option value="all">All portals</option><option value="attention">Needs attention</option>
            <option value="failed">Failed refresh</option>
            ${Object.entries(states).map(([key,label])=>html`<option value=${key}>${label}</option>`)}
          </select>
          <small role="status">${visible.length} results</small>
        </div>
        <div class="health-list" tabindex="0" aria-label="Portal snapshot status">
          ${visible.map(p => html`<div class="health-item">
            <div><b>${p.title || p.suffix}</b><small>/${p.suffix}</small></div>
            <div class=${p.attention ? "danger" : ""}>${states[p.state]}
              ${p.failed ? html`<small>Failed ${stamp(p.failed)}</small>` : ""}</div>
            <small>Last success · ${stamp(p.generated)}</small>
          </div>`)}
          ${!visible.length ? html`<p>No matching portals.</p>` : ""}
        </div>
        <small>Coverage counts unexpired snapshots. A missing widget or failed retry can still need attention.</small>
      </details>
    ` : ""}</section>`;
}
