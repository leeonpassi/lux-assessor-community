export const schema = {
  sp_portal:
    "title,url_suffix,homepage,login_page,kb_knowledge_page,sc_catalog_page,sc_category_page,notfound_page,dark_theme,theme,sp_rectangle_menu",
  sp_page: "id,title,public,roles",
  sp_container: "sp_page",
  sp_row: "sp_container,sp_column",
  sp_column: "sp_row",
  sp_instance:
    "sp_column,sp_widget,active,sys_class_name,widget_parameters,roles,url,order",
  sp_theme: "header,footer",
  sp_header_footer:
    "name,id,public,roles,template,script,client_script,link,css",
  sp_rectangle_menu_item: "sp_rectangle_menu,label,type,sp_page,url,active",
  sp_instance_link: "sp_page,url",
  sp_widget: "name,id,public,roles,template,script,client_script,link,css",
};
export function remote(origin, token) {
  if (!/^https:\/\/[a-z0-9-]+\.service-now\.com$/i.test(origin) || !token)
    throw Error("Use an HTTPS ServiceNow instance origin and SN_TOKEN");
  return async (table, key, values) => {
    const result = [];
    for (let i = 0; i < values.length; i += 30) {
      const url = new URL("/api/now/table/" + table, origin);
      const batch = values.slice(i, i + 30);
      for (let offset = 0; offset < 10000; offset += 100) {
        url.search = new URLSearchParams({
          sysparm_query: key + "IN" + batch.join(",") + "^ORDERBYsys_id",
          sysparm_fields: "sys_id," + schema[table],
          sysparm_exclude_reference_link: "true",
          sysparm_limit: 100,
          sysparm_offset: offset,
        });
        const r = await fetch(url, {
          headers: {
            Authorization: "Bearer " + token,
            Accept: "application/json",
          },
          redirect: "error",
          signal: AbortSignal.timeout(30000),
        });
        if (!r.ok) throw Error(table + " HTTP " + r.status);
        const rows = (await r.json()).result;
        if (!Array.isArray(rows)) throw Error("Invalid Table API result");
        result.push(...rows);
        if (!r.headers.get("link")?.includes('rel="next"') && rows.length < 100)
          break;
        if (offset === 9900) throw Error("Pagination limit reached");
      }
    }
    return result;
  };
}
export const offline = (data) => async (table, key, values) => {
  if (!Array.isArray(data[table])) throw Error("Missing " + table);
  return data[table]
    .map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k, v?.value ?? v]),
      ),
    )
    .filter((row) => values.includes(row[key]));
};
export async function discover(read, suffix, extra = [], map = null) {
  const gaps = [],
    inventory = {};
  async function get(t, key, ids, optional = false) {
    const values = [...new Set(ids.filter(Boolean))];
    if (!values.length) return [];
    if (values.some((v) => !/^[-a-z0-9_]+$/i.test(v)))
      throw Error("Invalid identifier for " + t);
    let rows;
    try {
      rows = await read(t, key, values);
    } catch (e) {
      if (t === "sp_portal") throw e;
      gaps.push(t + " unavailable. Check export, access and connectivity.");
      return [];
    }
    if (
      rows.some((r) => !r.sys_id || !values.includes(r[key])) ||
      new Set(rows.map((r) => r.sys_id)).size !== rows.length
    )
      throw Error("Invalid or duplicate rows in " + t);
    if (!optional)
      for (const v of values)
        if (!rows.some((r) => r[key] === v))
          gaps.push(t + " has no visible match for " + key + " " + v);
    return rows;
  }
  const portals = await get("sp_portal", "url_suffix", [suffix]);
  if (portals.length !== 1) throw Error("Expected exactly one visible portal");
  if (typeof map === "function") map = await map(portals[0]);
  const p = portals[0],
    pages = [],
    widgets = [],
    instances = [],
    edges = [],
    menu = [],
    seen = new Set(),
    queue = [];
  const add = (from, kind, value) => {
    if (!value) return;
    edges.push({ from, kind, value });
    if (!seen.has(kind + ":" + value)) {
      queue.push({ kind, value });
      seen.add(kind + ":" + value);
    }
  };
  function scan(from, source) {
    for (const m of source.matchAll(/(?:\?|&amp;|&)id=([\w-]+)/g))
      add(from, /^[a-f0-9]{32}$/i.test(m[1]) ? "page" : "route", m[1]);
    for (const m of source.matchAll(
      /(?:\$sp\.getWidget|spUtil\.get)\s*\(\s*["']([\w-]+)["']|<widget\s+id=["']([\w-]+)["']/gi,
    ))
      add(from, "child", m[1] || m[2]);
    if (
      /(?:\$sp\.getWidget|spUtil\.get)\s*\(\s*[^\s"']|[?&]id=(?:['"{}]|$)/m.test(
        source,
      )
    )
      gaps.push("Runtime reference in " + from);
  }
  const enabled = (x) => !["false", "0"].includes(String(x.active));
  function place(x, page) {
    if (!enabled(x) || instances.some((y) => y.sys_id === x.sys_id)) return;
    instances.push({ ...x, page });
    add(x.sys_id, "widget", x.sp_widget);
    inspectOptions(x, scan, add, gaps);
  }
  function definition(w, shell = false) {
    if (widgets.some((x) => x.sys_id === w.sys_id)) return;
    widgets.push(w);
    if (shell)
      instances.push({
        sys_id: w.sys_id,
        page: "shell",
        sp_widget: w.sys_id,
        sys_class_name: "sp_header_footer",
      });
    scan(w.sys_id, [w.script, w.client_script, w.template, w.link].join("\n"));
  }
  for (const k of [
    "homepage",
    "notfound_page",
    "login_page",
    "kb_knowledge_page",
    "sc_catalog_page",
    "sc_category_page",
    "sc_cat_item_page",
  ])
    add(k, "page", p[k]);
  if (!p.homepage) gaps.push("Homepage missing");
  extra.forEach((x) =>
    add("manual", /^[a-f0-9]{32}$/i.test(x) ? "page" : "route", x),
  );
  const themes = await get("sp_theme", "sys_id", [p.theme, p.dark_theme]);
  const headers = themes.flatMap((t) => [t.header, t.footer]);
  for (const w of await get("sp_header_footer", "sys_id", headers))
    definition(w, true);
  for (const x of await get("sp_instance", "sys_id", [p.sp_rectangle_menu]))
    place(x, "shell");
  for (const x of await get(
    "sp_rectangle_menu_item",
    "sp_rectangle_menu",
    [p.sp_rectangle_menu],
    true,
  )) {
    if (!enabled(x)) continue;
    menu.push({ key: x.sys_id, label: x.label, type: x.type });
    add(x.sys_id, "page", x.sp_page);
    scan(x.sys_id, x.url || "");
    if (!x.sp_page && !x.url) gaps.push("Review menu destination " + x.label);
  }
  if (map) {
    validateMap(map, suffix);
    if (p.sp_rectangle_menu && p.sp_rectangle_menu !== map.menu)
      throw Error("Menu changed");
    place({sys_id:map.menu, sp_widget:map.widget, sys_class_name:"sp_instance_menu"}, "shell");
    for (const {key, links} of map.items) {
      if (!menu.some(item => item.key === key))
        menu.push({key, label:"Supplied menu destination"});
      for (const {kind,value} of links) add(key, kind, value);
    }
    gaps.push("Menu references supplied from " + new Date(map.generated).toISOString() + ". Confirm freshness with the portal owner.");
  }
  const counted = {};
  async function layout(t, k, parents) {
    const rows = await get(
      t,
      k,
      parents.map((x) => x.sys_id),
      true,
    );
    const ids = (counted[t] ??= new Set());
    return rows
      .filter((x) => !ids.has(x.sys_id))
      .map((x) => {
        ids.add(x.sys_id);
        return { ...x, page: parents.find((y) => y.sys_id === x[k]).page };
      });
  }
  while (queue.length) {
    if (seen.size > 2000) {
      gaps.push("Traversal safety limit reached");
      break;
    }
    const batch = queue.splice(0);
    const keys = (k) => batch.filter((x) => x.kind === k).map((x) => x.value);
    const fresh = [];
    for (const [key, values] of [
      ["sys_id", keys("page")],
      ["id", keys("route")],
    ]) {
      for (const page of await get(
        "sp_page",
        key,
        values.filter((v) => !pages.some((x) => x[key] === v)),
      )) {
        pages.push(page);
        fresh.push({ ...page, page: page.sys_id });
      }
    }
    const containers = await layout("sp_container", "sp_page", fresh);
    let rows = await layout("sp_row", "sp_container", containers);
    while (rows.length) {
      const cols = await layout("sp_column", "sp_row", rows);
      const slots = await layout("sp_instance", "sp_column", cols);
      for (const x of slots) place(x, x.page);
      for (const l of await get(
        "sp_instance_link",
        "sys_id",
        slots
          .filter((x) => enabled(x) && x.sys_class_name === "sp_instance_link")
          .map((x) => x.sys_id),
      )) {
        add(l.sys_id, "page", l.sp_page);
        scan(l.sys_id, l.url || "");
      }
      rows = await layout("sp_row", "sp_column", cols);
    }
    const children = keys("child");
    for (const [key, values] of [
      [
        "sys_id",
        [...keys("widget"), ...children.filter((x) => x.length === 32)],
      ],
      ["id", children.filter((x) => x.length !== 32)],
    ]) {
      for (const w of await get(
        "sp_widget",
        key,
        values.filter((v) => !widgets.some((x) => x[key] === v)),
      ))
        definition(w);
    }
  }
  for (const w of widgets)
    if (!instances.some((x) => x.sp_widget === w.sys_id))
      instances.push({
        sys_id: "embedded-" + w.sys_id,
        page: "embedded",
        sp_widget: w.sys_id,
        sys_class_name: "embedded",
      });
  for (const [k, v] of Object.entries(counted)) inventory[k] = v.size;
  for (const page of pages)
    if (!instances.some((x) => x.page === page.sys_id))
      gaps.push("No visible active placement on " + page.id);
  inventory.menuItems = menu.length;
  return { p, pages, widgets, instances, inventory, gaps, edges, menu };
}

export function inspectOptions(x, scan, add, gaps) {
  const raw = x.widget_parameters ?? x.additional_options;
  scan(x.sys_id, [raw, x.url].join("\n"));
  if (raw && (x.widget_parameters != null || raw.trim().startsWith("{"))) {
    try {
      for (const [key, item] of Object.entries(JSON.parse(raw))) {
        const value = item?.value ?? item;
        if (
          /^(?:page|page_id|.*_page|.*_page_id)$/.test(key) &&
          key !== "articles_per_page" &&
          typeof value === "string" &&
          /^[a-z_][\w-]*$|^[a-f0-9]{32}$/i.test(value)
        )
          add(
            x.sys_id,
            /^[a-f0-9]{32}$/i.test(value) ? "page" : "route",
            value,
          );
      }
    } catch {
      gaps.push("Review unparsed options " + x.sys_id);
    }
  }
}

// Share identifiers only. All referenced definitions must still pass live reads.
export function menuMap(r) {
  const widget = r.findings.find(f => f.context === "shell" && f.instance === r.menu)?.widget;
  const items = r.menuItems.map(({key}) => ({
    key, links: r.edges.filter(e => e.from === key && ["page","route"].includes(e.kind))
      .map(({kind,value}) => ({kind,value}))
  }));
  return {suffix:r.suffix, generated:r.generated, menu:r.menu, widget, items};
}
export function validateMap(m, suffix) {
  const id = v => typeof v === "string" && /^[a-f0-9]{32}$/i.test(v);
  if (!suffix || m?.suffix !== suffix || !id(m.menu) || !id(m.widget) ||
      typeof m.generated !== "string" || !Number.isFinite(Date.parse(m.generated)) ||
      !Array.isArray(m.items) || m.items.length > 500 ||
      !m.items.every(i => id(i.key) && Array.isArray(i.links) && i.links.length <= 50 &&
        i.links.every(e => e.kind === "page" ? id(e.value) :
          e.kind === "route" && typeof e.value === "string" && /^[-a-z0-9_]{1,120}$/i.test(e.value))))
    throw Error("Invalid menu map");
}
