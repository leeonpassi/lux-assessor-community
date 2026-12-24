# Lux Portal Assessor

Assess a ServiceNow Service Portal before planning a move to Lux. Explore page layout, widget reuse, dependencies and missing evidence. Compare a configured scope with inferred routes and export a roadmap with adjustable effort assumptions. This tool does not convert or modify source portals.

## Try the synthetic portal

Use Node.js 22.15 or newer. The CLI uses built-in modules.

```sh
npm test
npm run demo
node verify.js reports/sample
node handoff.js reports/sample.json
```

Open `reports/sample.html` and inspect the two placements sharing one list definition. The generated handoffs pair the assessment with analyst, architect and reviewer instructions. See [the rules](pack/rules.md) and [six skill templates](pack/skills/). Review and adapt the text for your Build Agent environment.

## Read an authorized portal

Set SN_TOKEN through a secure environment provider with read-only access. Use an approved nonproduction instance.

```sh
node assess.js --url https://INSTANCE.service-now.com/sp --out reports/review
```

The collector follows portal references, theme and menu links, nested layouts, widget definitions and static child references. Dynamic routes and ACL-filtered rows can be absent. Review findings with the portal owner and check estimates against delivery evidence. Do not publish reports or prompts containing live metadata.

## Build the optional native workbench

The [Lux source](lux/src/lux) and [Fluent definitions](lux/src/fluent) are a template. Confirm platform compatibility, SDK and AIUX package access, application naming rights and [deployment safeguards](SECURITY.md). See [Exploring Lux](https://www.servicenow.com/docs/r/application-development/exploring-lux.html).

1. Start with a fresh copy. Choose a new application scope for your own vendor. The configuration command generates a fresh application ID and changes the template references. Run it once, before building.
2. Install the dependencies using your authorized package registry. Keep generated IDs stable in your own deployment repository. The template excludes generated files by default.
3. Review the generated metadata and permissions before installing with your approved SDK workflow. Use a sandbox with the route available.

```sh
node configure.mjs x_yourvendor_luxassess
cd lux
npm install
npm run build
node check-reader.js
cd ..
npm test
```

After installation, allow the hourly job to run. Open `/aiux/lux-assessor/home` as an authorized internal portal administrator. Review **Navigation health**, search portal details, and select a portal to run a live assessment. The health view shows fresh snapshots among visible portals, last successful refresh, outstanding failures and stale entries. Refresh status only rereads health. Snapshots expire after three hours. Manual map attachment is optional.

## Validate exported plans

Compare both exports with a current authorized assessment using the same scope and access.

```sh
node verify-plan.js reports/plan.json reports/review.json
node verify-roadmap.js reports/plan.json reports/roadmap.html
```

This independent example is provided for evaluation. Test access, static analysis coverage and delivery assumptions in your own environment before use.
