import { mkdirSync, copyFileSync, writeFileSync, readFileSync } from "node:fs";
const dest = "src/lux/shared/";
mkdirSync(dest, { recursive: true });
for (const file of ["discover", "engine", "profile", "plan", "report"])
  copyFileSync("../" + file + ".js", dest + file + ".js");
writeFileSync(
  dest + "fixture.js",
  "export default " +
    JSON.stringify(JSON.parse(readFileSync("../examples/portal.json"))),
);
