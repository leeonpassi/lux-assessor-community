import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const { build } = await import("esbuild").catch(
  () =>
    import(
      "./node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/lib/main.js"
    ),
);
const page = JSON.parse(readFileSync("dist/manifest.json")).pages[0];
const bundle = await build({
  entryPoints: ["dist/client/" + page.bundle],
  write: false,
  format: "iife",
  bundle: true,
  minify: true,
  plugins: [
    {
      name: "offline",
      setup(b) {
        b.onResolve(
          { filter: /^(\/aiux\/assets\/core|@servicenow\/aiux-services)/ },
          (a) => ({ path: a.path, namespace: "offline" }),
        );
        b.onLoad({ filter: /.*/, namespace: "offline" }, () => ({
          resolveDir: process.cwd(),
          contents: `
 export {LitElement as AIUXElement} from 'lit'
 export const aiuxFetch=async()=>{throw Error('Offline preview')}
 export const i18n={getMessage:s=>s},decorators={acl:()=>x=>x}
 `,
        }));
      },
    },
  ],
});
const snapshot = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2]))
  : null;
const text = JSON.stringify(snapshot).replaceAll("<", "\\u003c");
mkdirSync("../reports", { recursive: true });
writeFileSync(
  "../reports/workbench.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline'"><title>Portal migration · Offline preview</title><style>body{margin:0}</style><${page.tagName}></${page.tagName}><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}
const app=document.querySelector('${page.tagName}'),saved=${text}
app.updateComplete.then(()=>setTimeout(()=>{if(saved)app.load(saved);app.set('notice','Offline preview · '+(saved?'Saved assessment loaded. ':'')+'Run assessment uses the synthetic example.')},0))
</script></html>`,
  { mode: 0o600 },
);
