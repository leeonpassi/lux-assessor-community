import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = (file) =>
  readFileSync(new URL("../lux/" + file, import.meta.url), "utf8");
const app = JSON.parse(source("aiux.json"));
const sdk = JSON.parse(source("now.config.json"));

test("scope template keeps the application identity and stable landing route", () => {
  assert.match(sdk.scope, /^x_[a-z0-9]+_[a-z0-9_]+$/);
  assert.equal(app.basename, "lux-assessor");
  assert.equal(app.landing, "/home");
  assert.equal(
    app.projectId,
    sdk.scope.replaceAll("_", "-") + "-" + app.basename,
  );
  if (!sdk.scopeId) return;
  const keys = source("src/fluent/generated/keys.ts");
  assert(keys.includes("aiux-experience|" + app.basename + "'"));
  assert(keys.includes("aiux-page|" + app.projectId + "-home-page'"));
  assert(!keys.includes("x-snc-lux-assess"));
});

test("hosted experience and page both retain the portal administrator role", () => {
  assert.deepEqual(app.experienceAcls, [
    { decision: "allow_if", roles: ["sp_admin"] },
  ]);
  if (!sdk.scopeId) return;
  const keys = source("src/fluent/generated/keys.ts");
  for (const id of [
    "experience:" + app.basename,
    app.projectId + "-home-page",
  ]) {
    assert(keys.includes("aiux-acl|" + id + "|read|allow_if|sp_admin'"));
  }
});

test("navigation service requires execute access, secure portal visibility and an unexpired publication", () => {
  const route = source("src/fluent/navigation.now.ts");
  assert.match(route, /type: 'rest_endpoint'/);
  assert.match(route, /roles: \['sp_admin'\]/);
  assert.match(route, /authentication: true/);
  assert.match(route, /authorization: true/);
  assert.match(route, /enforceAcl: \[navigationAccess\]/);
  assert.match(route, /new GlideRecordSecure\('sp_portal'\)/);
  assert.match(route, /Date.parse\(data.expires\) > Date.now\(\)/);
  assert.doesNotMatch(route, /sp_rectangle_menu_item|new GlideRecord\(.sp_portal/);
});

test("scheduled refresh writes only private snapshots and secures source reads", () => {
  const job = source("src/fluent/refresh.js");
  const config = source("src/fluent/refresh.now.ts");
  assert.match(config, /allowWebServiceAccess: false/);
  assert.match(config, /accessibleFrom: 'package_private'/);
  assert.equal(config.match(/roles: \['admin'\]/g).length, 4);
  for (const table of ["sp_portal", "sp_instance", "sp_rectangle_menu_item"])
    assert(job.includes("new GlideRecordSecure('" + table + "')"));
  assert.deepEqual([...new Set([...job.matchAll(/new GlideRecord\('([^']+)'\)/g)].map(m=>m[1]))],
    ["x_sample_luxassess_snapshot"]);
  assert.match(job, /row.get\('portal_id', p.getUniqueValue\(\)\)/);
  assert.match(job, /existing \? row.update\(\) : row.insert\(\)/);
});
