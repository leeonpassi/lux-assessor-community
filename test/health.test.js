import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const script = name => readFileSync("lux/src/fluent/" + name + ".js", "utf8");
const now = Date.parse("2026-12-24T17:00:00Z");
const iso = offset => new Date(now + offset).toISOString();
class Clock extends Date { static now() { return now; } }
const incoming = ["ok", "expired", "blank", "shell", "broken", "new", "hidden"];
function simulate(role) {
  let status = 200, body;
  const portals = incoming.map(id => ({id, url_suffix:id, title:id}));
  const cache = incoming.filter(id => id !== "new").map(id => ({
    portal_id:id, failed_at:id === "expired" ? iso(-10) : "",
    payload:id === "broken" ? "{" : JSON.stringify({
      portal:id, instance:"demo", suffix:id, generated:iso(-3600000),
      expires:iso(id === "expired" ? 0 : 1000), menu:id !== "blank",
      widget:id !== "shell", items:[{key:"sensitive"}],
    }),
  }));
  class Rows {
    constructor(rows) { this.rows = [...rows]; }
    query() {}
    next() { return this.row = this.rows.shift(); }
    getUniqueValue() { return this.row.id; }
    getValue(key) { return this.row[key]; }
    canRead() { return this.row.id !== "hidden"; }
  }
  runInNewContext(script("health"), {
    Date:Clock, request:{}, gs:{hasRole:()=>role, getProperty:()=>"demo"},
    response:{setHeader(){},setStatus:n=>status=n,setBody:v=>body=v},
    GlideRecordSecure:class extends Rows {constructor(){super(portals);}},
    GlideRecord:class extends Rows {constructor(){super(cache);}},
  });
  return {status,body};
}
test("health denies access without a role and filters unreadable portals and payloads", () => {
  assert.deepEqual(simulate(false), {status:403,body:undefined});
  const {body} = simulate(true);
  assert.doesNotMatch(JSON.stringify(body), /hidden|sensitive|payload/);
  assert.deepEqual(Array.from(body.entries, x=>x.state),
    ["ready","stale","noMenu","emptyShell","invalid","missing"]);
  assert.equal(body.entries[1].failed,iso(-10));
});

test("failure retains previous payload, successful retry clears failure marker", () => {
  const saved = {payload:"old"};
  class Cache {
    get() {return true;}
    setValue(k,v) {saved[k]=v;}
    update() {return "row";}
  }
  for (const allowed of [false,true]) {
    class Portal {
      sp_rectangle_menu = {canRead:()=>allowed};
      query() {}
      next(){ return !this.done && (this.done=true); }
      getUniqueValue(){return "id";}
      getValue(k){return k==="url_suffix" ? "test" : null;}
    }
    runInNewContext(script("refresh"), {
      Date:Clock, GlideRecord:Cache, GlideRecordSecure:Portal,
      gs:{getProperty:()=>"demo",warn(){},info(){}},
    });
    assert.equal(saved.failed_at,allowed ? "" : iso(0));
    if (!allowed) assert.equal(saved.payload,"old");
    else assert.equal(JSON.parse(saved.payload).generated,iso(0));
  }
});

import { summarize } from "../lux/src/lux/health-model.js";
test("coverage separates snapshot freshness, current failures and shell gaps", () => {
  const h = summarize(simulate(true).body);
  assert.deepEqual([h.total,h.fresh,h.failed,h.stale,h.noMenu,h.attention], [6,3,1,1,1,4]);
  assert.equal(h.overdue,false);
  assert.equal(h.rows[0].attention,true);
  assert.equal(summarize({checked:iso(0), entries:[]}).latest,null);
  assert.equal(summarize({checked:iso(0), entries:[{state:"missing"}]}).overdue,true);
  assert.throws(()=>summarize({checked:iso(0), entries:[{state:"other"}]}));
});
