// Run after staging. Substitute the platform transport only, leaving discovery and assessment intact.
import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import sample from "./src/lux/shared/fixture.js";
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (name === "@servicenow/aiux/aiux-components-core")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const aiuxFetch=(url)=>globalThis.readTable(url)",
      };
    return next(name, ctx);
  },
});
const { rows, scan } = await import("./src/lux/source.js");
hooks.deregister();
const calls = [];
globalThis.readTable = async (path) => {
  assert(path.startsWith("/api/now/table/"));
  const u = new URL(path, "https://example.invalid");
  const table = u.pathname.split("/").pop();
  calls.push(table);
  const q = u.searchParams.get("sysparm_query").split("^")[0];
  const [key, values] = q.split("IN");
  const result = (sample[table] || []).filter(
    (x) => q === "ORDERBYsys_id" || values.split(",").includes(x[key]),
  );
  return Response.json({ result });
};
const [portal] = await rows("sp_portal", "", "sys_id,title,url_suffix");
const r = await scan(portal.url_suffix, () => {});
assert.equal(r.inventory.activePlacements, 4);
assert.equal(r.inventory.definitions, 3);
assert.match(r.issues[0], /^Partial coverage/);
sample.sp_portal[0].sp_rectangle_menu = "";
assert.equal((await scan(portal.url_suffix, () => {})).issues.length, 0);
delete sample.sp_portal[0].sp_rectangle_menu;
assert(calls.includes("sp_widget"));
globalThis.readTable = async () => new Response("", { status: 403 });
await assert.rejects(scan(portal.url_suffix, () => {}));
console.log("Portal list, scan and denied read checks passed");

// Simulate a filtered portal field, a published snapshot and an expired snapshot.
sample.sp_portal[0].sys_id = "1".repeat(32);
const published = {
  suffix: "help", generated: new Date().toISOString(),
  menu: "2".repeat(32), widget: "3".repeat(32),
  items: [{key: "4".repeat(32), links: []}],
};
let response = () => Response.json({result:{map:published}});
const transport = async path => {
  if (path.startsWith("/api/x_sample_luxassess/navigation/")) {
    assert.equal(new URL(path, "https://example.invalid").searchParams.get("portal"), sample.sp_portal[0].sys_id);
    return response();
  }
  const u = new URL(path, "https://example.invalid");
  const table = u.pathname.split("/").pop();
  const [key, values] = u.searchParams.get("sysparm_query").split("^")[0].split("IN");
  return Response.json({result:(sample[table] || []).filter(x=>values.split(",").includes(x[key]))});
};
globalThis.readTable = transport;
const live = await scan("help", () => {});
assert.match(live.issues[0], /^Approved navigation/);
assert(live.issues.some(x => x.includes(published.widget)));
for (const status of [204,403,500]) {
  response = () => new Response(null, {status});
  assert.match((await scan("help", () => {})).issues[0], /^Partial coverage/);
}
response = () => Response.json({result:{map:{...published,suffix:"other"}}});
assert.match((await scan("help", () => {})).issues[0], /^Partial coverage/);
console.log("Automatic, missing, denied and invalid navigation checks passed");
response = () => Response.json({result:{noMenu:true}});
assert.equal((await scan("help", () => {})).issues.length, 0);
response = () => Response.json({result:{emptyShell:true}});
assert.match((await scan("help", () => {})).issues[0], /no widget/);
