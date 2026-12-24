import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [plan, roadmap] = process.argv.slice(2);
const p = JSON.parse(readFileSync(plan));
const html = readFileSync(roadmap, "utf8");
assert(html.includes(p.scope), "Wrong scope");
assert(html.includes(`${p.base} base hours · ${p.budget} hours with reserve · ${p.weeks} capacity weeks`), "Estimate mismatch");
assert(html.includes(`${p.selected.length} validation contexts.`), "Context mismatch");
const sections = html.split(/<h2>\d+\. /).slice(1);
assert.equal(sections.length, p.stages.length);
p.stages.forEach(({stage, hours, work}, i) => {
  const section = sections[i];
  assert(section.startsWith(`${stage} · ${hours} h</h2>`), stage);
  const ids = Array.from(section.matchAll(/<li>[^<]* · ([^<]+)<br>/g), m => m[1]);
  assert.deepEqual(ids, work.map(w => w.key), stage);
});
console.log("Roadmap matches plan", p.scope);
