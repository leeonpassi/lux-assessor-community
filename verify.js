import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const prefix = process.argv[2];
const r = JSON.parse(readFileSync(prefix + ".json"));
const html = readFileSync(prefix + ".html", "utf8");
const ids = new Set(r.pages.flatMap((x) => [x.id, x.key]));
const items = r.roadmap.flatMap((s) => s.items);
assert.equal(new Set(items).size, r.findings.length);
assert.equal(items.length, r.findings.length);
const inv = r.inventory;
assert.equal(
  inv.activePlacements + inv.shell + inv.embedded,
  r.findings.length,
);
assert.equal(
  inv.definitions,
  new Set(r.findings.filter((f) => f.resolved).map((f) => f.widget)).size,
);
for (const [j, f] of r.findings.entries()) {
  if (f.context === "placement") assert(ids.has(f.page));
  assert(r.roadmap[f.wave].items.includes(f.instance));
  assert(f.checks.length && f.target);
  assert(html.includes('id="item-' + j + '"'));
  assert(html.includes('href="#item-' + j + '"'));
}
console.log(
  "Verified",
  r.findings.length,
  "assessment cards and work assignments",
);
