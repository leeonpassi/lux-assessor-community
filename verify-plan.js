import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const [file, assessment] = process.argv.slice(2);
const p = JSON.parse(readFileSync(file));
const r = JSON.parse(readFileSync(assessment));
assert.equal(p.portal, r.portal);
const full = p.scope === "All discovered";
const routes = r.pages.filter((x) => full || x.origin === "Configured");
assert.deepEqual(
  p.pages.map((x) => x.key).sort(),
  routes.map((x) => x.key).sort(),
);
const expected = r.findings.filter(
  (f) =>
    f.context === "placement" &&
    routes.some((pg) => (pg.id || pg.key) === f.page),
);
const actual = p.selected.filter((f) => f.context === "placement");
assert.deepEqual(
  actual.map((x) => x.instance).sort(),
  expected.map((x) => x.instance).sort(),
);
const groups = p.stages.flatMap((x) => x.work);
assert.equal(new Set(groups.map((x) => x.key)).size, groups.length);
assert.deepEqual(
  groups.flatMap((x) => x.items.map((f) => f.instance)).sort(),
  p.selected.map((x) => x.instance).sort(),
);
const rates = p.rates;
const totals = [rates.discovery, rates.map, rates.rebuild, rates.coexist].map(
  (rate, i) => rate * p.stages[i].work.length,
);
totals.push(rates.release + rates.verify * p.selected.length);
assert.deepEqual(
  p.stages.map((x) => x.hours),
  totals,
);
const base = totals.reduce((a, b) => a + b, 0);
assert.equal(p.base, base);
assert.equal(p.budget, Math.ceil((base * (100 + rates.reserve)) / 100));
assert.equal(p.weeks, Math.ceil(p.budget / rates.capacity));
console.log(
  p.scope,
  "pages",
  p.pages.length,
  "placements",
  actual.length,
  "entries",
  p.selected.length,
  "groups",
  groups.length,
  "stage hours",
  totals,
  "base",
  base,
  "budget",
  p.budget,
  "weeks",
  p.weeks,
);
const reference = new Map(r.findings.map((f) => [f.instance, f]));
for (const f of p.selected) {
  const ref = f.instance.startsWith("dependency-")
    ? r.findings.find((x) => x.widget === f.widget)
    : reference.get(f.instance);
  assert(ref, "No matching evidence for " + f.instance);
  assert.equal(f.widget, ref.widget);
  for (const field of ["tables", "events", "services", "operations", "links"]) {
    assert.deepEqual(
      [...f.evidence[field]].sort(),
      [...ref.evidence[field]].sort(),
      f.name + " " + field,
    );
  }
}
if (full) assert.equal(p.selected.length, r.findings.length);
console.log("Dependency comparison passed");
