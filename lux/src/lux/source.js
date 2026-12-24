import { aiuxFetch } from "@servicenow/aiux/aiux-components-core";
import { discover, offline, schema, validateMap } from "./shared/discover.js";
import { assess } from "./shared/engine.js";
import sample from "./shared/fixture.js";
export async function rows(table, query, fields) {
  const out = [];
  for (let offset = 0; offset < 10000; offset += 100) {
    const params = new URLSearchParams({
      sysparm_fields: fields,
      sysparm_query: (query ? query + "^" : "") + "ORDERBYsys_id",
      sysparm_limit: "100",
      sysparm_offset: String(offset),
      sysparm_exclude_reference_link: "true",
    });
    const response = await aiuxFetch("/api/now/table/" + table + "?" + params);
    if (!response.ok) throw Error("Unable to read " + table);
    const { result } = await response.json();
    if (!Array.isArray(result)) throw Error("Missing records");
    out.push(...result);
    if (
      result.length < 100 &&
      !response.headers.get("link")?.includes('rel="next"')
    )
      return out;
  }
  throw Error("Page limit reached");
}
export async function scan(suffix, progress, map) {
  const read = async (table, key, values) => {
    progress(table);
    const records = [];
    for (let n = 0; n < values.length; n += 30)
      records.push(
        ...(await rows(
          table,
          key + "IN" + values.slice(n, n + 30).join(","),
          "sys_id," + schema[table],
        )),
      );
    return records;
  };
  let automatic = false, restricted = false, emptyShell = false;
  async function resolve(portal) {
    if (map || !suffix || Object.hasOwn(portal, "sp_rectangle_menu") ||
        !/^[a-f0-9]{32}$/.test(portal.sys_id)) return map;
    try {
      progress("approved navigation");
      const res = await aiuxFetch("/api/x_sample_luxassess/navigation/published?portal=" + portal.sys_id);
      if (res.status !== 200) return null;
      const result = (await res.json()).result;
      if (result?.emptyShell === true) {
        emptyShell = true;
        return null;
      }
      if (result?.noMenu === true) {
        portal.sp_rectangle_menu = "";
        return null;
      }
      const candidate = result?.map;
      restricted = result?.restricted === true;
      validateMap(candidate, suffix);
      automatic = true;
      map = candidate;
      return candidate;
    } catch {
      return null;
    }
  }
  const data = await discover(suffix ? read : offline(sample), suffix || "help", [], resolve);
  if (automatic) data.gaps.unshift("Approved navigation loaded automatically. Snapshot from " +
    new Date(map.generated).toISOString() + ". Verify dynamic destinations with the owner.");
  if (restricted) data.gaps.unshift("Partial coverage. Some menu destinations are unavailable to this session.");
  if (emptyShell) data.gaps.unshift("Partial coverage. The configured menu has no widget. Review the shell with the portal owner.");
  else if (suffix && !map && (!Object.hasOwn(data.p, "sp_rectangle_menu") ||
      (data.p.sp_rectangle_menu && (!data.menu.length || !data.instances.some(i => i.sys_id === data.p.sp_rectangle_menu)))))
    data.gaps.unshift("Partial coverage. Menu metadata is unavailable or empty. Ask the owner to refresh approved navigation before estimating.");
  const r = assess(data);
  r.generated = new Date().toISOString();
  r.source = suffix ? "Instance session" : "Synthetic example";
  return r;
}
