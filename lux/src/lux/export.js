const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function roadmap(p) {
  return `<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Migration roadmap</title><style>body{max-width:900px;margin:5% auto;padding:20px;font:16px/1.6 system-ui;color:#153742}h2{border-top:2px solid #38bda2;padding-top:20px}li{margin:8px 0}small{display:block}strong{color:#00675c}</style>
<h1>${esc(p.portal)} · Migration roadmap</h1>${esc(p.generated)} · ${esc(p.scope)}
<p><strong>${p.base} base hours · ${p.budget} hours with reserve · ${p.weeks} capacity weeks</strong></p>
<p>Planning scenario only. Investigation and retained routes exclude subsequent conversion. Confirm unresolved dependencies, access and reuse before quoting.</p>
<h2>Assumptions</h2>${Object.entries(p.rates)
    .map(
      ([k, v]) =>
        esc(k) +
        " " +
        v +
        (k === "reserve" ? "%" : k === "capacity" ? " h/week" : " h"),
    )
    .join(" · ")}
<p>${p.selected.length} validation contexts. Routes in scope include ${p.pages.map((x) => esc(x.id)).join(", ")}.</p>
${p.stages.map((s, i) => `<h2>${i + 1}. ${esc(s.stage)} · ${s.hours} h</h2><strong>${esc(s.owner)}</strong><p>${esc(s.gate)}</p><ol>${s.work.map((g) => `<li>${esc(g.name)} · ${esc(g.key)}<br>${esc(g.items[0].target)}<small>${g.items.map((x) => esc(x.page)).join(" / ")}</small>${[...new Set(g.items.flatMap((x) => x.checks))].map((c) => "<small>□ " + esc(c) + "</small>").join("")}</li>`).join("")}</ol>`).join("")}
<h2>Portal-wide evidence gaps</h2><ul>${[...p.issues, ...p.unresolved].map((x) => "<li>" + esc(x) + "</li>").join("")}</ul>`;
}
