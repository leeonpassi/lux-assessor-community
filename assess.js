import { parseArgs } from "node:util";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { discover, remote, offline } from "./discover.js";
import { assess } from "./engine.js";
import { render } from "./report.js";
const { values: v } = parseArgs({
  options: Object.fromEntries(
    ["url", "file", "portal", "pages", "out"].map((k) => [
      k,
      { type: "string" },
    ]),
  ),
});
if ([v.url, v.file].filter(Boolean).length !== 1 || !v.out)
  throw Error(
    "Use --url https://INSTANCE.service-now.com/sp OR --file snapshot.json --portal sp plus --out reports/run",
  );
const url = v.url && new URL(v.url);
if (
  url &&
  (url.username || url.password || !/^\/[-\w]+\/?$/.test(url.pathname))
)
  throw Error("Expected portal root URL");
const read = url
    ? remote(url.origin, process.env.SN_TOKEN)
    : offline(JSON.parse(readFileSync(v.file, "utf8")));
const suffix = url ? url.pathname.split("/")[1] : v.portal;
const result = assess(await discover(read, suffix, v.pages?.split(",") || []));
result.source = url ? "Table API" : "Offline snapshot";
result.generated = new Date().toISOString();
mkdirSync(dirname(v.out), { recursive: true });
for (const [ext, body] of Object.entries({
  json: JSON.stringify(result, null, 2),
  html: render(result),
}))
  writeFileSync(v.out + "." + ext, body, { mode: 0o600 });
console.log(v.out, result.inventory, result.issues.length, "evidence gaps");
