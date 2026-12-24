const recipes = [
  [
    /login|sign in|register|registration|password|sso|authentication|sign up/i,
    "Keep identity flows on the supported authentication route until provider and recovery behaviour are verified.",
    "Test expired sessions, safe return URLs, cancellation and guest recovery.",
  ],
  [
    /checkout|cart|catalog item|cat item|order guide|variable editor|shopping|order status/i,
    "Preserve the catalog operation and evaluate native presentation separately.",
    "Compare variable dependencies, mandatory rules, pricing and single submission using a test item.",
  ],
  [
    /breadcrumb|menu|header|footer|navigation|quick links/i,
    "Compose shell navigation from authorized destinations. Retain existing deep links during transition.",
    "Check active route, collapsed menu, keyboard order, back navigation and hidden destinations.",
  ],
  [
    /search|typeahead|autocomplete/i,
    "Use an authorized search provider with equivalent scope and result rendering.",
    "Compare ranking, suggestions, denied content, no results and query persistence.",
  ],
  [
    /knowledge|article|faq|\bkb\b/i,
    "Use a permission-aware content provider with native article or disclosure views.",
    "Compare published versions, restricted articles, language fallback and accessible expansion.",
  ],
  [
    /case|request|list|product|ticket|table|card/i,
    "Evaluate native list and record providers behind a server-authorized query.",
    "Compare filters, counts, paging, empty states and denied records across accounts.",
  ],
  [
    /attachment|upload/i,
    "Retain authorized file operations behind a native attachment control.",
    "Check file limits and unauthorized reads and uploads.",
  ],
  [
    /banner|hero|image|carousel|html|content/i,
    "Map presentation to responsive content blocks and theme tokens.",
    "Compare mobile crop, alternatives, focus order and translated copy.",
  ],
  [
    /form|profile|details/i,
    "Evaluate a native form with server validation and explicit field policies.",
    "Verify read-only fields, mandatory inputs, cancellation and error recovery.",
  ],
];
export function profile(w, i, code, edges) {
  const label = [w.name, w.id].join(" ").replace(/[-_]/g, " ");
  const recipe = recipes.find(([re]) => re.test(label));
  const unique = (items) => [...new Set(items.filter(Boolean))];
  const capture = (re) => unique([...code.matchAll(re)].map((m) => m[1]));
  const tables = capture(
    /Glide(?:Record(?:Secure)?|Aggregate)\s*\(\s*['"]([\w]+)['"]/g,
  );
  const events = capture(/\$(?:emit|broadcast|on)\s*\(\s*["']([\w.:-]+)["']/g);
  const operations = capture(
    /\.(insert|update|deleteRecord|deleteMultiple|updateMultiple|addToCart|orderNow)\s*\(/g,
  );
  const services = capture(
    /\b(?:spUtil|\$sp|spModal|spAriaUtil|spAttachmentManager)\.([\w]+)\s*\(/g,
  );
  const links = unique(
    edges
      .filter(
        (x) => [w.sys_id, i.sys_id].includes(x.from) && x.kind !== "widget",
      )
      .map((x) => x.kind + " " + x.value),
  );
  const sizes = ["template", "script", "client_script", "link", "css"].map(
    (k) => w[k]?.length ?? "?",
  );
  return {
    tables,
    events,
    operations,
    services,
    links,
    sizes,
    target:
      recipe?.[1] ||
      "Review the installed Lux inventory against the observed inputs, outputs and server contract.",
    test:
      recipe?.[2] ||
      "Replay the primary action, empty response, denied response and service failure.",
    hold: recipes.slice(0, 2).includes(recipe) || operations.length > 0,
  };
}
