import { build } from "esbuild"
import { readFile, writeFile } from "node:fs/promises"
const [core, dates, result, licence] = await Promise.all([
  readFile("app/style.css", "utf8"),
  readFile("app/calendar.css", "utf8"),
  build({
    entryPoints: ["preview/demo.tsx"],
    bundle: true,
    write: false,
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    legalComments: "inline",
  }),
  readFile("public/fonts/OFL.txt", "utf8"),
])
let css = core + "\n" + dates
for (const path of new Set(
  Array.from(css.matchAll(/url\(["']?(\/(?:fonts|images)\/[\w.-]+)["']?\)/g), (m) => m[1]),
)) {
  const data = await readFile("public" + path)
  const mime = path.endsWith("woff2") ? "font/woff2" : "image/webp"
  css = css.replaceAll(path, "data:" + mime + ";base64," + data.toString("base64"))
}
const script = result.outputFiles[0].text.replaceAll("</script", "<\\/script")
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="only light"><meta name="theme-color" content="#ffffff"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LendLoop · Neighborhood tool library</title><style>${css}</style></head><body><div id="root"></div><script>${script}</script><!--${licence.replaceAll("--", "—")}--></body></html>`
await writeFile(process.env.LENDLOOP_PREVIEW_PATH || "LendLoop-Preview.html", html)
