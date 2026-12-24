import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { offline, remote, discover } from "../discover.js";
import { assess } from "../engine.js";
import { render } from "../report.js";
const sample = () => JSON.parse(readFileSync("examples/portal.json"));
const run = async (d) => assess(await discover(offline(d), "help"));
test("routes reused placements independently", async () => {
  const r = await run(sample());
  assert.deepEqual(
    r.findings.map((x) => x.wave),
    [1, 2, 2, 3],
  );
  assert.equal(r.inventory.definitions, 3);
  assert.equal(r.issues.length, 0);
});
test("missing definitions block mapping", async () => {
  const d = sample();
  delete d.sp_widget;
  assert.equal((await run(d)).findings[0].wave, 0);
});
test("rejects query injection and unsupported host", async () => {
  await assert.rejects(discover(offline(sample()), "sp^ORactive=true"));
  assert.throws(() => remote("https://example.org", "abc"));
});
test("source is never printed or executed", async () => {
  const d = sample();
  d.sp_widget[0].script = 'throw Error("private marker")';
  d.sp_portal[0].title = "<script>alert(1)</script>";
  const r = await run(d);
  assert.doesNotMatch(render(r) + JSON.stringify(r), /private marker/);
  assert.doesNotMatch(render(r), /<script>/);
});
test("inactive placements excluded and reference objects normalized", async () => {
  const d = sample();
  d.sp_instance[0].active = "false";
  d.sp_column[0].sp_row = { value: "r" };
  assert.equal((await run(d)).findings.length, 3);
});
test("API paginates and sends read requests only", async (t) => {
  let n = 0;
  t.mock.method(global, "fetch", async (url, opts) => {
    assert.equal(opts.method ?? "GET", "GET");
    assert.equal(opts.redirect, "error");
    assert.equal(url.searchParams.get("sysparm_offset"), String(n * 100));
    return Response.json({ result: n++ ? [] : Array(100).fill({}) });
  });
  assert.equal(
    (
      await remote("https://example.service-now.com", "test")("sp_page", "id", [
        "a",
      ])
    ).length,
    100,
  );
  assert.equal(n, 2);
});
test("nested rows, shell, circular page and embedded references terminate", async () => {
  const d = sample();
  Object.assign(d.sp_portal[0], { theme: "theme", sp_rectangle_menu: "menu" });
  d.sp_theme = [{ sys_id: "theme", header: "hd" }];
  d.sp_header_footer = [{ sys_id: "hd", template: "?id=home" }];
  d.sp_rectangle_menu_item = [
    { sys_id: "mi", sp_rectangle_menu: "menu", url: "?id=other" },
  ];
  d.sp_page.push({ sys_id: "other", id: "other" });
  d.sp_row.push({ sys_id: "nested", sp_column: "col" });
  d.sp_column.push({ sys_id: "inner", sp_row: "nested" });
  d.sp_instance.push(
    { sys_id: "menu", sp_widget: "a" },
    { sys_id: "five", sp_column: "inner", sp_widget: "b" },
  );
  d.sp_widget[0].script = '$sp.getWidget("child")';
  d.sp_widget.push({ sys_id: "z", id: "child", script: 'spUtil.get("child")' });
  const x = await discover(offline(d), "help");
  assert.equal(x.pages.length, 2);
  assert.equal(x.widgets.length, 5);
  assert.equal(x.instances.find((i) => i.sys_id === "five").page, "h");
  assert.equal(x.instances.filter((i) => i.page === "embedded").length, 1);
  assert.equal(x.menu.length, 1);
});
test("report distinguishes embedded dependencies and shell from placements", async () => {
  const d = sample();
  d.sp_portal[0].theme = "t";
  d.sp_theme = [{ sys_id: "t", footer: "f" }];
  d.sp_header_footer = [
    {
      ...d.sp_widget[0],
      sys_id: "f",
      name: "Footer",
      script: '$sp.getWidget("sub")',
    },
  ];
  d.sp_widget.push({ ...d.sp_widget[0], sys_id: "subid", id: "sub" });
  const r = await run(d);
  assert.equal(r.inventory.activePlacements, 4);
  assert.equal(r.inventory.embedded, 1);
  assert.equal(r.inventory.shell, 1);
  assert.deepEqual(r.findings.find((x) => x.widget === "b").evidence.tables, [
    "sc_request",
  ]);
  assert.match(render(r), /child sub/);
});
test("instance options follow named and sys_id routes without exporting raw options", async () => {
  const d = sample();
  const key = "9".repeat(32);
  d.sp_page.push(
    { sys_id: "second", id: "target" },
    { sys_id: key, id: "third" },
  );
  Object.assign(d.sp_instance[0], {
    widget_parameters: JSON.stringify({
      case_view_page: { value: "target" },
      other: "private string",
    }),
    roles: "reader",
    url: "?id=" + key,
  });
  const r = await run(d);
  assert.equal(r.pages.length, 3);
  assert.equal(r.pages.filter((p) => p.origin === "Configured").length, 1);
  assert.equal(r.findings[0].roles, "reader");
  assert.doesNotMatch(JSON.stringify(r), /private string/);
});
test("non-JSON instance option expressions are flagged without evaluation", async () => {
  const d = sample();
  d.sp_instance[0].widget_parameters = "{value: compute()}";
  assert.deepEqual((await run(d)).issues, ["Review unparsed options one"]);
});

test("menu maps supply references only and respect live widget visibility", async () => {
  const d = sample();
  const map = {
    suffix: "help", generated: new Date().toISOString(),
    menu: "a".repeat(32), widget: "b".repeat(32),
    items: [{ key: "c".repeat(32), links: [{ kind: "route", value: "help" }] }],
  };
  const scan = () => discover(offline(d), "help", [], map);
  const data = await scan();
  assert(data.gaps.some(g => g.includes("Menu references supplied")));
  assert(data.gaps.some(g => g.includes(map.widget)));
  assert(!data.widgets.some(w => w.sys_id === map.widget));
  map.suffix = "different";
  await assert.rejects(scan(), /Invalid menu map/);
  map.suffix = "help";
  map.items[0].links[0].value = "help^ORactive=true";
  await assert.rejects(scan(), /Invalid menu map/);
});
