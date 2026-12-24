import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, defaults } from "../plan.js";
import { assess } from "../engine.js";
import { discover, offline } from "../discover.js";
import { readFileSync } from "node:fs";
const sample = async () =>
  assess(
    await discover(
      offline(JSON.parse(readFileSync("examples/portal.json"))),
      "help",
    ),
  );
test("counts reusable definitions once and tests every placement", async () => {
  const p = plan(await sample());
  assert.equal(p.base, 6 + 24 + 5 + 4 * 2 + 16);
  assert.equal(p.budget, 71);
  assert.equal(p.weeks, 3);
  assert.throws(() => plan(null, { ...defaults, capacity: 0 }));
});
test("excludes inferred pages but follows embedded dependencies through cycles", async () => {
  const r = await sample();
  r.pages.push({ id: "other", origin: "Linked or supplied" });
  r.findings.push({
    ...r.findings[0],
    widget: "more",
    page: "other",
    slug: "more",
    instance: "more",
  });
  assert.equal(plan(r).selected.length, 4);
  assert.equal(plan(r, defaults, true).selected.length, 5);
  r.edges.push(
    { kind: "child", from: "a", value: "more" },
    { kind: "child", from: "more", value: "a" },
  );
  assert.equal(plan(r).selected.length, 5);
});
import { roadmap } from "../lux/src/lux/export.js";
test("roadmap exports escaped evidence and recalculated totals", async () => {
  const r = await sample();
  r.portal = "<script>alert(1)</script>";
  const p = plan(r, { ...defaults, rebuild: 30 });
  const result = roadmap(p);
  assert.doesNotMatch(result, /<script>/);
  assert.match(result, /65 base hours/);
  assert.match(result, /78 hours with reserve/);
});
