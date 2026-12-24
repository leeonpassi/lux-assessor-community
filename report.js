const e = (v) =>
  String(v ?? "Unknown")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const list = (a) =>
  "<ul>" + a.map((x) => "<li>" + e(x) + "</li>").join("") + "</ul>";
export function render(r) {
  const refs = (items) =>
    items
      .map((f) => `<a href="#item-${r.findings.indexOf(f)}">${e(f.name)}</a>`)
      .join(" · ");
  const groups = r.findings.reduce(
    (m, f) => m.set(f.widget, [...(m.get(f.widget) || []), f]),
    new Map(),
  );
  const facts = (f) =>
    Object.entries({
      Tables: f.evidence.tables,
      Operations: f.evidence.operations,
      Events: f.evidence.events,
      "Portal methods": f.evidence.services,
      Destinations: f.evidence.links,
    })
      .filter(([, a]) => a.length)
      .map(([k, v]) => `<div><b>${k}</b> ${e(v.join(", "))}</div>`)
      .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>${e(r.portal)} | Lux assessment</title>
<style>a{color:#00695c}article:target{outline:3px solid #00a883}nav{position:sticky;top:0;padding:12px;background:white}article{scroll-margin-top:90px}body{margin:auto;max-width:1050px;padding:4vw;background:#f3f6f6;color:#16333b;font:16px/1.55 system-ui;overflow-wrap:anywhere}header{background:#10343e;color:white;padding:32px;border-radius:16px}h1{font-size:clamp(30px,5vw,54px);margin:10px 0}small{letter-spacing:.09em;text-transform:uppercase}header small{color:#8de9cd}section{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}article,aside{background:white;border:1px solid #d8e2e3;border-radius:12px;padding:18px;margin:10px 0;break-inside:avoid}aside{flex:1;min-width:130px}b{color:#00695c}aside b{display:block;font-size:30px}h2{margin-top:36px}h3{margin:0}code{font-size:13px}nav a{color:#005858;margin-right:20px}summary{cursor:pointer}li{margin:5px 0}.warn{background:#fff1d5} @media print{body{padding:0;font-size:11pt}nav{display:none}header{background:white;color:black}}</style>
<header><small>Lux / Migration assessment · ${e(r.source)}</small><h1>${e(r.portal)}</h1>/${e(r.suffix)} · ${e(r.generated)}<p>${e(r.scope)}</p></header>
<section>${[
    ["Pages", r.pages.length],
    ["Active placements", r.inventory.activePlacements],
    ["Definitions", r.inventory.definitions],
    ["Evidence gaps", r.issues.length],
  ]
    .map(([k, v]) => `<aside><b>${v}</b>${k}</aside>`)
    .join("")}</section>
<nav><a href="#directory">Pages</a><a href="#reuse">Reuse</a><a href="#plan">Roadmap</a><a href="#scope">Coverage</a><a href="#detail">Widget evidence</a></nav>
<h2 id="plan">Migration roadmap</h2>
${r.roadmap.map((s, n) => `<article><small>0${n + 1} / ${s.owner}</small><h3>${s.stage}</h3>${s.gate}<p>${r.findings.filter((f) => f.wave === n).length} assessment items</p>${refs([...groups.values()].map((a) => a.find((f) => f.wave === n)).filter(Boolean))}</article>`).join("")}
<h2 id="scope">Coverage and unknowns</h2>
<p>Page references include configured destinations and inferred links from code. Recheck conditional routes, external links and redirects. Counts exclude invisible records. Shell and embedded-only rows are separate from page placements.</p>
<h3>Menu</h3>${list(r.menuItems.map((m) => m.label + " · " + m.type))}
<h2 id="directory">Page directory</h2>
<article><b>Shared shell</b><p>${refs(r.findings.filter((f) => f.context === "shell"))}</p><b>Embedded dependencies without a page placement</b><p>${refs(r.findings.filter((f) => f.context === "embedded"))}</p></article>
${r.pages.map((p) => `<article><small>${e(p.origin)}</small><h3>${e(p.title || p.id)} · ${e(p.id)}</h3>Public flag ${e(p.public)} · Found via ${e([...new Set(p.provenance)].join(", "))}<p>${refs(r.findings.filter((f) => f.page === (p.id || p.key)))}</p></article>`).join("")}
<h2 id="reuse">Reusable definitions</h2>
${list(
  [...groups.values()]
    .filter((a) => a.length > 1)
    .sort((a, b) => b.length - a.length)
    .map(
      (a) =>
        a[0].name +
        " × " +
        a.length +
        " · " +
        [...new Set(a.map((f) => f.page))].join(", "),
    ),
)}
<h2>Evidence gaps</h2>
<article class="warn">Missing records and fields may indicate empty configuration or limited visibility. No finding proves readiness.${list(r.issues)}</article>
<h2 id="detail">Widget evidence</h2>
${r.findings.map((f, j) => `<article id="item-${j}"><small>${e(f.page)} / ${e(f.path)}</small><h3>${e(f.name)}</h3><code>Instance ${e(f.instance)} · Widget ${e(f.widget)}</code><p>${e(f.target)}</p>${facts(f)}<p>Template / server / client / link / CSS characters · ${e(f.evidence.sizes.join(" / "))}</p><b>Page → widget</b> ${e(f.access)} · Page, instance or widget roles ${e(f.roles)}<br>${e(f.variant)} · Options ${e(f.options)}<p>Static signals · ${e(f.signals.join(", ") || "None observed")}</p>${list(f.checks)}</article>`).join("")}</html>`;
}
