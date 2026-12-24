export const states = {
  ready: "Menu ready",
  noMenu: "No menu configured",
  emptyShell: "Missing widget",
  invalid: "Invalid snapshot",
  stale: "Stale",
  missing: "No snapshot",
};

export function summarize(data) {
  if (!Array.isArray(data?.entries) || !Number.isFinite(Date.parse(data.checked)))
    throw Error("Invalid health response");
  const rows = data.entries.map((p) => {
    if (!Object.hasOwn(states, p.state)) throw Error("Unknown snapshot state");
    const fresh = ["ready", "noMenu", "emptyShell"].includes(p.state);
    const attention = !!p.failed || !fresh || p.state === "emptyShell";
    return { ...p, fresh, attention };
  }).sort((a, b) => Number(b.attention) - Number(a.attention) ||
    (a.title || a.suffix).localeCompare(b.title || b.suffix));
  const total = rows.length;
  const count = predicate => rows.filter(predicate).length;
  const fresh = count(p => p.fresh);
  const latest = rows.reduce((time, p) => Math.max(time, Date.parse(p.generated) || 0), 0);
  return {
    rows, total, fresh, checked:data.checked,
    latest: latest ? new Date(latest).toISOString() : null,
    overdue: total > 0 && Date.parse(data.checked) - latest > 75 * 60000,
    failed:count(p => p.failed), stale:count(p => p.state === "stale"),
    attention:count(p => p.attention), noMenu:count(p => p.state === "noMenu"),
  };
}
