import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const scope = process.argv[2];
if (!/^x_[a-z0-9]+_[a-z0-9_]+$/.test(scope || "") || scope.length > 30)
  throw Error("Provide your own new scoped application name");
const config = "lux/now.config.json";
const current = JSON.parse(readFileSync(config));
if (current.scopeId || existsSync("lux/src/fluent/generated/keys.ts"))
  throw Error("Start from a fresh template to create a new app identity");
const files = ["lux/aiux.json","lux/check-reader.js","test/hosted.test.js",
  ...readdirSync("lux/src", {recursive:true}).filter(f=>/\.(ts|js)$/.test(f)).map(f=>"lux/src/"+f)];
for (const file of files) {
  const text = readFileSync(file,"utf8");
  const next = text.replaceAll(current.scope,scope)
    .replaceAll(current.scope.replaceAll("_","-"),scope.replaceAll("_","-"));
  if (text !== next) writeFileSync(file,next);
}
current.scope = scope;
current.scopeId = randomUUID().replaceAll("-","");
writeFileSync(config,JSON.stringify(current,null,2)+"\n");
