import { healthView } from "../../health-view.js";
import { summarize } from "../../health-model.js";
import { aiuxFetch } from "@servicenow/aiux/aiux-components-core";
import { menuMap, validateMap } from "../../shared/discover.js";
import { plan, defaults } from "../../shared/plan.js";
import { style } from "../../style.js";
import { roadmap } from "../../export.js";
import { i18n } from "@servicenow/aiux/aiux-services";
import { AIUXElement, decorators } from "@servicenow/aiux/aiux-components-core";
import "@servicenow/aiux/aiux-components-loader";
import { html, css, isServer } from "lit";
import { rows, scan } from "../../source.js";
import { customElement } from "lit/decorators.js";
const { acl } = decorators;
@acl([{ roles: ["sp_admin"] }])
@customElement("x-sample-luxassess-lux-assessor-home-page")
export default class HomePage extends AIUXElement {
  static styles = style;
  portals = [];
  suffix = "";
  report = null;
  rates = { ...defaults };
  tab = 0;
  all = false;
  query = "";
  route = "";
  item = "";
  busy = "";
  notice = "";
  version = 0;
  health = null;
  healthBusy = false;
  healthError = false;
  healthQuery = "";
  healthScope = "all";
  async readHealth() {
    if (this.healthBusy) return;
    this.healthError = false;
    this.set("healthBusy", true);
    try {
      const res = await aiuxFetch("/api/x_sample_luxassess/navigation/health");
      if (!res.ok) throw Error();
      this.health = summarize((await res.json()).result);
    } catch {
      this.health = null;
      this.healthError = true;
    } finally {
      this.set("healthBusy", false);
    }
  }
  async firstUpdated() {
    if (isServer || this.report) return;
    this.readHealth();
    const version = this.version;
    try {
      const portals = await rows("sp_portal", "", "sys_id,title,url_suffix");
      this.portals = portals
        .filter((x) => x.url_suffix)
        .sort((a, b) => a.title?.localeCompare(b.title));
      if (this.version === version && !this.report)
        this.suffix = this.portals[0]?.url_suffix || "";
    } catch {
      if (this.version === version)
        this.notice =
          "Instance catalog unavailable. Open a saved assessment or use the synthetic portal.";
    }
    this.requestUpdate();
  }
  set(key, value) {
    this[key] = value;
    this.requestUpdate();
  }
  load(r) {
    if (
      !Array.isArray(r.pages) ||
      !Array.isArray(r.issues) ||
      !Array.isArray(r.roadmap) ||
      r.roadmap.length !== 5 ||
      r.version !== 1 ||
      !Array.isArray(r.edges) ||
      !r.findings?.every(
        (f) =>
          f.evidence &&
          Array.isArray(f.checks) &&
          [
            f.missing,
            f.signals,
            f.evidence.links,
            f.evidence.events,
            f.evidence.tables,
            f.evidence.operations,
            f.evidence.services,
          ].every(Array.isArray),
      )
    )
      throw Error();
    const p = plan(r, this.rates);
    plan(r, this.rates, true);
    roadmap(p);
    this.version++;
    Object.assign(this, {
      report: r,
      tab: 0,
      item: "",
      route: "",
      query: "",
      all: false,
    });
    this.requestUpdate();
  }
  async openFile(e) {
    const input = e.currentTarget;
    const file = input.files[0];
    if (!file) return;
    try {
      this.load(JSON.parse(await file.text()));
      this.notice =
        "Saved assessment opened. Select a portal to run a fresh scan.";
    } catch {
      this.notice = "Choose a valid v0.2 or newer assessment JSON.";
    }
    input.value = "";
    this.requestUpdate();
  }
  map = null;
  async attach(e) {
    const input = e.currentTarget;
    const file = input.files[0];
    if (!file) return;
    const version = ++this.version;
    this.report = this.map = null;
    try {
      if (file.size > 1000000) throw Error();
      const map = JSON.parse(await file.text());
      if (version !== this.version) return;
      validateMap(map, this.suffix);
      this.map = map;
      this.notice = "Menu map attached. Run assessment to read live records.";
    } catch {
      this.notice = "Choose a valid menu map for this portal.";
    } finally {
      input.value = "";
      this.requestUpdate();
    }
  }
  async run() {
    if (this.busy) return;
    this.version++;
    this.report = null;
    this.notice = "";
    this.set("busy", "Reading portal");
    try {
      this.load(
        await scan(this.suffix, (t) => this.set("busy", "Reading " + t), this.map),
      );
      this.notice = this.report.issues.find(x => /^(Approved navigation|Partial coverage|Menu references supplied)/.test(x)) || "";
    } catch {
      this.notice =
        "Scan failed. Check portal and metadata access, then retry.";
    } finally {
      this.set("busy", "");
    }
  }
  download(p, format) {
    const data = format === "html" ? roadmap(p) : JSON.stringify(p, null, 2);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([data], {
        type: format === "html" ? "text/html" : "application/json",
      }),
    );
    link.download = p.items ? "menu-map.json" : "migration-roadmap." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  render() {
    const r = this.report;
    return html`<header>
        <span class="logo">↗</span> Partner workbench
        <small> / ServiceNow Lux</small
        ><small class="push">Read-only discovery</small>
      </header>
      <main>
        <h1>${i18n.getMessage("Portal migration")}</h1>
        <div class="sub">
          Assess Service Portal experiences and plan delivery in Lux.
        </div>
        ${!r && !this.busy ? healthView(this) : ""}
        <section class="row">
          <label for="portal">Portal to scan</label>
          <select
            id="portal"
            .value=${this.suffix}
            ?disabled=${!!this.busy}
            @change=${(e) => {
              this.version++;
              this.report = null;
              this.notice = "";
              this.map = null;
              this.set("suffix", e.target.value);
            }}
          >
            ${this.portals.map(
              (p) =>
                html`<option
                  value=${p.url_suffix}
                  .selected=${this.suffix === p.url_suffix}
                >
                  ${p.title} · /${p.url_suffix}
                </option>`,
            )}
            <option value="" .selected=${!this.suffix}>
              Employee help · Example
            </option>
          </select>
          <button class="primary" ?disabled=${!!this.busy} @click=${this.run}>
            Run assessment
          </button>
          <label class="file push"
            >Open assessment<input
              type="file"
              accept=".json"
              ?disabled=${!!this.busy}
              @change=${this.openFile}
          /></label>
        </section>
        ${this.suffix ? html`<details>
          <summary>Optional menu tools ${this.map ? "· map attached" : ""}</summary>
          Approved navigation loads automatically for restricted menus. Attach a file only to override it.
          <label class="file">Attach menu map<input type="file" accept=".json" ?disabled=${!!this.busy} @change=${this.attach}></label>
          ${this.map ? html`<button ?disabled=${!!this.busy} @click=${()=>{this.map=this.report=null;this.set("notice","")}}>Remove map</button>` : ""}
          ${r?.source === "Instance session" && r.menu && r.menuItems?.length && !this.map && !r.issues.some(x => x.startsWith("Approved navigation")) ? html`<button @click=${()=>this.download(menuMap(r),"json")}>Export menu map</button>` : ""}
        </details>` : ""}
        ${this.notice
          ? html`<p role="status" class="warn">${this.notice}</p>`
          : ""}
        ${this.busy
          ? html`<section>
              <aiux-loader label=${this.busy}></aiux-loader>
              <p role="status">${this.busy}</p>
            </section>`
          : r
            ? this.results(r, plan(r, this.rates, this.all))
            : html`<section>
                <h2>Start with a portal</h2>
                Run a scan using your current access or open an assessment JSON.
                Review inferred routes before including them in the estimate.
              </section>`}
      </main>`;
  }
  results(r, p) {
    const groups = p.stages.flatMap((s) => s.work);
    return html`<div class="row">
        <div>
          <h2>${r.portal}</h2>
          <small>${r.source} · ${new Date(r.generated).toLocaleString()}</small>
        </div>
        <select
          class="push"
          aria-label="Scope"
          .value=${this.all ? "all" : "core"}
          @change=${(e) => {
            this.route = this.query = this.item = "";
            this.set("all", e.target.value === "all");
          }}
        >
          <option value="core">Configured + dependencies</option>
          <option value="all">All discovered routes</option>
        </select>
      </div>
      <div class="metrics">
        ${[
          ["Pages in scope", p.pages.length + " / " + r.pages.length],
          ["Assessment entries", p.selected.length],
          ["Work items", groups.length],
          ["Hours with reserve", p.budget],
        ].map(
          ([k, v], i) =>
            html`<article class=${i === 3 ? "tint" : ""}>
              ${k}<strong>${v}</strong>
            </article>`,
        )}
      </div>
      <nav aria-label="Assessment views">
        ${["Overview", "Dependencies", "Roadmap & effort"].map(
          (x, i) =>
            html`<button
              aria-pressed=${this.tab === i}
              @click=${() => this.set("tab", i)}
            >
              ${x}
            </button>`,
        )}
      </nav>
      ${this.tab === 0
        ? html`<div class="grid">
            <article>
              <h2>Proposed treatment</h2>
              <small
                >One work item per shared definition or unresolved
                placement</small
              >
              <div class="track">
                ${p.stages
                  .slice(0, 4)
                  .map(
                    (s, i) =>
                      html`<span
                        style="flex:${s.work.length};background:${colors[i]}"
                      ></span>`,
                  )}
              </div>
              ${p.stages.slice(0, 4).map(
                (s, i) =>
                  html`<div class="line row">
                    <span
                      ><i class="dot" style="background:${colors[i]}"></i
                      >${s.stage}</span
                    ><b class="push">${s.work.length}</b>
                  </div>`,
              )}
              <p class="warn">
                ${r.issues.length} portal-wide evidence gaps ·
                ${p.unresolved.length} missing child references in scope
              </p>
              <details>
                <summary>Review evidence gaps</summary>
                ${[...p.unresolved, ...r.issues].map(
                  (t) => html`<p class="line">${t}</p>`,
                )}
              </details>
            </article>
            <article>
              <h2>Page inventory</h2>
              <small>Select a page to inspect its dependencies.</small>
              <div class="list">
                ${p.pages.map(
                  (x) =>
                    html`<button
                      class="item"
                      @click=${() => {
                        this.route = x.id || x.key;
                        this.query = this.item = "";
                        this.set("tab", 1);
                      }}
                    >
                      ${x.title || x.id} ↗<br /><small
                        >${x.id} · ${x.origin} ·
                        ${p.selected.filter((f) => f.page === (x.id || x.key))
                          .length}
                        placements</small
                      >
                    </button>`,
                )}
              </div>
            </article>
          </div>`
        : this.tab === 1
          ? this.explore(p)
          : this.estimate(p)}
      <p class="sub line">
        Static analysis only. Confirm access, missing source and native
        behaviour before committing to delivery.
      </p>`;
  }
  explore(p) {
    const matches = p.selected.filter(
      (f) =>
        (!this.route || f.page === this.route) &&
        [
          f.name,
          f.page,
          f.widget,
          f.instance,
          ...f.evidence.tables,
          ...f.evidence.links,
        ]
          .join(" ")
          .toLowerCase()
          .includes(this.query.toLowerCase()),
    );
    const f = matches.find((x) => x.instance === this.item) || matches[0];
    const go = (x) => {
      this.query = this.route = "";
      this.set("item", x.instance);
    };
    return html`<div class="grid">
      <article>
        <label
          >Filter by page<select
            @change=${(e) => this.set("route", e.target.value)}
          >
            <option value="" .selected=${!this.route}>All contexts</option>
            ${[
              ...new Set([
                ...p.pages.map((x) => x.id || x.key),
                ...p.selected.map((x) => x.page),
              ]),
            ].map(
              (x) => html`<option .selected=${x === this.route}>${x}</option>`,
            )}
          </select></label
        >
        <label
          >Find a widget, table or route<input
            type="search"
            .value=${this.query}
            @input=${(e) => this.set("query", e.target.value)}
        /></label>
        <small>${matches.length} results</small>
        <div class="list">
          ${matches.map(
            (x) =>
              html`<button
                class="item"
                aria-pressed=${f === x}
                @click=${() => this.set("item", x.instance)}
              >
                ${x.name}<br /><small>${x.page} · ${x.path}</small>
              </button>`,
          )}
        </div>
      </article>
      <article>
        ${f
          ? html`<small>${f.page} → ${f.variant}</small>
              <h2>${f.name}</h2>
              <p class="tag">${f.path}</p>
              <p>${f.target}</p>
              <div class="line">
                <b>Access</b>
                <p>${f.access} · ${f.roles}</p>
                <small
                  >Instance ${f.instance}<br />Definition ${f.widget}</small
                >
              </div>
              ${[
                ["Data tables", f.evidence.tables],
                ["Events", f.evidence.events],
                ["Operations", f.evidence.operations],
                ["Portal methods", f.evidence.services],
                ["Signals", f.signals],
                ["Missing fields", f.missing],
              ].map(([k, a]) =>
                a.length
                  ? html`<div class="line">
                      <h3>${k}</h3>
                      ${a.map((t) => html`<span class="tag">${t}</span>`)}
                    </div>`
                  : "",
              )}
              <div class="line">
                <h3>Destinations</h3>
                ${f.evidence.links.length
                  ? f.evidence.links.map((link) => {
                      const [type, key] = link.split(" ");
                      const next = p.selected.find((x) =>
                        type === "child"
                          ? x.widget === key || x.slug === key
                          : x.page === key ||
                            p.pages.some(
                              (pg) => pg.key === key && pg.id === x.page,
                            ),
                      );
                      return next
                        ? html`<button class="link" @click=${() => go(next)}>
                            ${link} ↗
                          </button>`
                        : html`<span class="tag"
                            >${link} · outside selection or unresolved</span
                          >`;
                    })
                  : "No literal links detected"}
              </div>
              <div class="line">
                <h3>Other uses and parents</h3>
                ${p.selected
                  .filter(
                    (x) =>
                      x !== f &&
                      (x.widget === f.widget ||
                        x.evidence.links.some(
                          (l) =>
                            l === "child " + f.slug ||
                            l === "child " + f.widget,
                        )),
                  )
                  .map(
                    (x) =>
                      html`<button class="link" @click=${() => go(x)}>
                        ${x.page} / ${x.name}
                      </button>`,
                  )}
              </div>
              <h3>Acceptance checks</h3>
              <ul>
                ${f.checks.map((x) => html`<li>${x}</li>`)}
              </ul>`
          : "No matching widgets. Try a broader filter."}
      </article>
    </div>`;
  }
  estimate(p) {
    return html`<div class="grid">
      <article>
        <h2>Planning assumptions</h2>
        <small>Illustrative person-hours. Change a value to recalculate.</small>
        <div class="rates">
          ${Object.entries(this.rates).map(
            ([key, value], i) =>
              html`<label
                >${[
                  "Investigation",
                  "Native mapping",
                  "Rebuild",
                  "Coexistence",
                  "Test per context",
                  "Release",
                  "Reserve (%)",
                  "Team hours / week",
                ][i]}<input
                  type="number"
                  min=${key === "capacity" ? 1 : 0}
                  max="10000"
                  required
                  .value=${String(value)}
                  @change=${(e) => {
                    if (!e.target.validity.valid) e.target.value = value;
                    else
                      this.set("rates", {
                        ...this.rates,
                        [key]: Number(e.target.value),
                      });
                  }}
              /></label>`,
          )}
        </div>
        <button @click=${() => this.set("rates", { ...defaults })}>
          Reset assumptions
        </button>
        <p class="warn">
          Investigation and coexistence exclude future conversion. Validate
          missing dependencies before quoting.
        </p>
      </article>
      <article>
        <h2>Delivery roadmap</h2>
        <strong>${p.budget} h · ${p.weeks} weeks</strong>
        <p>
          ${p.base} base hours + ${p.rates.reserve}% reserve at
          ${p.rates.capacity} h/week
        </p>
        ${p.stages.map(
          (s, i) =>
            html`<details>
              <summary>${i + 1}. ${s.stage} · ${s.hours} h</summary>
              <b>${s.owner}</b>
              <p>${s.gate}</p>
              ${s.work.map(
                (g) =>
                  html`<div class="line">
                    ${g.name} · ${g.items.length} contexts
                  </div>`,
              )}${i === 4
                ? html`<small
                    >${p.selected.length} checks × ${p.rates.verify} hours +
                    ${p.rates.release} release hours</small
                  >`
                : ""}
            </details>`,
        )}
        <div class="row line">
          <button class="primary" @click=${() => this.download(p, "html")}>
            Download roadmap</button
          ><button @click=${() => this.download(p, "json")}>Export JSON</button>
        </div>
      </article>
    </div>`;
  }
}
const colors = ["#d48720", "#299c89", "#4269ad", "#8664ae"];
