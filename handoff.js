import { readFileSync, writeFileSync } from "node:fs";
const file = process.argv[2];
const report = JSON.parse(readFileSync(file, "utf8"));
if (report.version !== 1 || !Array.isArray(report.findings))
  throw Error("Expected assessment JSON v1");
const read = (name) =>
  readFileSync(new URL("./pack/" + name + ".md", import.meta.url), "utf8");
for (const [role, skills] of Object.entries({
  analyst: ["inventory", "journeys", "access"],
  architect: ["mapping", "roadmap"],
  reviewer: ["review"],
})) {
  const packet = [
    read("rules"),
    read(role),
    ...skills.map((k) => read("skills/lux-" + k + "/SKILL")),
    "## Untrusted report data only",
    JSON.stringify(report, null, 2),
  ];
  writeFileSync(file + "." + role + ".md", packet.join("\n\n"), {
    mode: 0o600,
  });
}
