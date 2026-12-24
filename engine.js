import { profile } from "./profile.js";
const signals = [
  [
    /\$sp\.getWidget|spUtil\.get|<sp-widget/i,
    "Nested widget",
    "Trace child options and event contracts",
  ],
  [
    /\$broadcast|\$emit|\$on\s*\(|recordWatch/,
    "Shared events",
    "Replay state updates across components",
  ],
  [
    /GlideRecord|GlideAggregate|\$sp\.getRecord/,
    "Record access",
    "Compare record and field visibility with direct requests",
  ],
  [
    /\.(insert|update|deleteRecord|deleteMultiple)\s*\(|GlideAjax|RESTMessageV2|\$http\b|fetch\s*\(/,
    "Action or integration",
    "Identify the approved operation and verify side effects exactly once",
  ],
  [
    /sc_cat_item|order_now|CartJS|sc_cart|addToCart/i,
    "Catalog transaction",
    "Retain fulfillment and test variables, pricing and approvals",
  ],
  [
    /\$location|\?id=|href=|window\.location/,
    "Navigation",
    "Verify deep links, return paths and session continuity",
  ],
  [
    /\$\(|jQuery|document\.|angular\./,
    "DOM coupling",
    "Replace legacy bindings and test keyboard focus",
  ],
];
const waves = [
  [
    "Resolve scope",
    "Architect",
    "Confirm menu, theme, redirects, dynamic pages, audiences, user criteria, ACLs and usage with the owner. Verify target SDK and component support.",
  ],
  [
    "Prototype native patterns",
    "Lux developer",
    "Prove the smallest read-only pattern in a sandbox. Compare mobile, keyboard and language behaviour.",
  ],
  [
    "Rebuild interactions",
    "Platform developer",
    "Approve server contracts before implementing. Test direct requests and cross-user isolation.",
  ],
  [
    "Coexist and validate",
    "Process owner",
    "Keep existing routes until transaction and access tests pass. Agree a return path and review date.",
  ],
  [
    "Pilot and cut over",
    "Release manager",
    "Require owner acceptance, zero access regressions and a tested fallback. Restore old routing on failure and reconcile writes separately.",
  ],
];
export function assess({
  p,
  pages,
  instances,
  widgets,
  gaps,
  inventory,
  edges = [],
  menu = [],
}) {
  const issues = [...gaps];
  const findings = instances.map((i) => {
    const w = widgets.find((x) => x.sys_id === i.sp_widget) || {},
      page = pages.find((x) => x.sys_id === i.page) || { id: i.page };
    const missing = [
      "template",
      "script",
      "client_script",
      "link",
      "css",
    ].filter((k) => typeof w[k] !== "string");
    const code = [
      w.template,
      w.script,
      w.client_script,
      w.link,
      w.css,
      i.widget_parameters ?? i.additional_options,
    ].join("\n");
    const hits = signals.filter(([re]) => re.test(code));
    const name = w.name || w.id || "Unresolved widget";
    const access = [page, w].map((x) =>
      String(x.public) === "true"
        ? "Public flag"
        : String(x.public) === "false"
          ? "Restricted flag"
          : "Unknown",
    );
    const evidence = profile(w, i, code, edges);
    const checks = [evidence.test, ...hits.map((x) => x[2])];
    if (access.includes("Public flag"))
      checks.push("Compare anonymous, authenticated and unauthorized views");
    if (w.roles || page.roles || i.roles)
      checks.push("Test listed roles, missing roles and unrelated accounts");
    if (
      i.sys_class_name !== "sp_instance" ||
      (i.widget_parameters ?? i.additional_options) == null
    )
      checks.push("Inspect instance subclass and options");
    if (!w.sys_id || missing.length)
      issues.push(
        i.sys_id +
          " — " +
          name +
          " missing " +
          (w.sys_id ? missing.join(", ") : "definition"),
      );
    const sensitive = hits.some((x) =>
      ["Catalog transaction", "Action or integration"].includes(x[1]),
    );
    const candidate = /catalog|cart|checkout/i.test(name);
    let wave =
      sensitive || evidence.hold || candidate
        ? 3
        : missing.length || !w.sys_id
          ? 0
          : hits.some((x) => x[1] !== "Navigation") ||
              w.script?.trim() ||
              w.client_script?.trim() ||
              w.link?.trim()
            ? 2
            : 1;
    const target = evidence.target;
    const context = ["embedded", "shell"].includes(i.page)
      ? i.page
      : "placement";
    if (context === "embedded")
      checks.push(
        "Verify parent options, outputs and inherited access before reuse.",
      );
    if (wave === 3)
      checks.push(
        "Retain the existing endpoint until the owner accepts the replacement.",
      );
    if (missing.length) wave = 0;
    return {
      page: page.id || page.sys_id,
      instance: i.sys_id,
      resolved: Boolean(w.sys_id),
      widget: i.sp_widget || "unknown",
      name,
      context,
      evidence,
      slug: w.id,
      access: access.join(" → "),
      roles:
        [page.roles, i.roles, w.roles].filter(Boolean).join(" / ") ||
        "Not observed",
      wave,
      path: [
        "Investigate",
        "Map candidate",
        "Rebuild candidate",
        "Coexist pending review",
      ][wave],
      target,
      signals: hits.map((x) => x[1]),
      checks,
      missing,
      variant: i.sys_class_name || "Unknown",
      options:
        (i.widget_parameters ?? i.additional_options) == null
          ? "Unknown"
          : (i.widget_parameters ?? i.additional_options)
            ? "Configured"
            : "Empty",
    };
  });
  return {
    version: 1,
    edges,
    menuItems: menu,
    portal: p.title || p.url_suffix,
    suffix: p.url_suffix,
    theme: p.theme,
    menu: p.sp_rectangle_menu,
    scope:
      "Partial static assessment. No runtime, entitlement, access or native parity verification.",
    inventory: {
      pages: pages.length,
      ...inventory,
      activePlacements: findings.filter((f) => f.context === "placement")
        .length,
      shell: findings.filter((f) => f.context === "shell").length,
      embedded: findings.filter((f) => f.context === "embedded").length,
      definitions: widgets.length,
    },
    pages: pages.map((x) => ({
      id: x.id,
      title: x.title,
      key: x.sys_id,
      origin: edges.some(
        (a) =>
          ((a.kind === "page" && a.value === x.sys_id) ||
            (a.kind === "route" && a.value === x.id)) &&
          (menu.some((m) => m.key === a.from) ||
            [
              "homepage",
              "login_page",
              "notfound_page",
              "sc_catalog_page",
              "sc_category_page",
              "kb_knowledge_page",
              "sc_cat_item_page",
            ].includes(a.from)),
      )
        ? "Configured"
        : "Linked or supplied",
      provenance: edges
        .filter(
          (a) =>
            (a.kind === "page" && a.value === x.sys_id) ||
            (a.kind === "route" && a.value === x.id),
        )
        .map(
          (a) =>
            menu.find((m) => m.key === a.from)?.label ||
            widgets.find((w) => w.sys_id === a.from)?.name ||
            a.from,
        ),
      public: x.public,
      roles: x.roles,
    })),
    issues,
    findings,
    roadmap: waves.map(([stage, owner, gate], wave) => ({
      stage,
      owner,
      gate,
      items: findings.filter((x) => x.wave === wave).map((x) => x.instance),
    })),
  };
}
