export const defaults = {
  discovery: 8,
  map: 6,
  rebuild: 24,
  coexist: 5,
  verify: 2,
  release: 16,
  reserve: 20,
  capacity: 30,
};
export function plan(report, rates = defaults, all = false) {
  for (const k of Object.keys(defaults))
    if (
      !Number.isFinite(rates[k]) ||
      rates[k] < (k === "capacity" ? 1 : 0) ||
      rates[k] > 10000
    )
      throw Error("Check estimate assumptions");
  const pages = report.pages.filter((p) => all || p.origin === "Configured");
  const scope = new Set(pages.map((p) => p.id || p.key));
  const selected = report.findings.filter(
    (f) => all || f.context === "shell" || scope.has(f.page),
  );
  const dependencies = new Set(selected.map((f) => f.widget));
  const links = new Map();
  for (const edge of report.edges.filter((x) => x.kind === "child")) {
    if (!links.has(edge.from)) links.set(edge.from, []);
    links.get(edge.from).push(edge.value);
  }
  const byKey = new Map();
  for (const f of report.findings) {
    byKey.set(f.widget, f);
    if (f.slug) byKey.set(f.slug, f);
  }
  const unresolved = new Set();
  for (const key of dependencies)
    for (const ref of links.get(key) || []) {
      const child = byKey.get(ref);
      if (!child) unresolved.add(ref);
      else if (!dependencies.has(child.widget)) {
        dependencies.add(child.widget);
        selected.push({
          ...child,
          page: "Embedded dependency",
          context: "embedded",
          instance: "dependency-" + child.widget,
        });
      }
    }
  const groups = new Map();
  for (const f of selected) {
    const key = f.resolved ? f.widget : f.instance;
    const g = groups.get(key) || { key, name: f.name, wave: f.wave, items: [] };
    g.items.push(f);
    g.wave = [0, 2, 3, 1].find((n) => g.wave === n || f.wave === n);
    groups.set(key, g);
  }
  const stages = report.roadmap.map(({ stage, owner, gate }, index) => {
    const work = [...groups.values()].filter((g) => g.wave === index);
    const hours =
      index === 4
        ? rates.release + selected.length * rates.verify
        : work.length *
          [rates.discovery, rates.map, rates.rebuild, rates.coexist][index];
    return { stage, owner, gate, hours, work };
  });
  const base = stages.reduce((n, s) => n + s.hours, 0);
  const budget = Math.ceil(base * (1 + rates.reserve / 100));
  return {
    portal: report.portal,
    generated: report.generated,
    scope: all
      ? "All discovered"
      : "Configured + shell and embedded dependencies",
    pages,
    selected,
    unresolved: [...unresolved],
    rates,
    stages,
    base,
    budget,
    weeks: Math.ceil(budget / rates.capacity),
    issues: report.issues,
  };
}
