import { resolve } from "node:path";
import { build } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
const assets = "../src/main/resources/static/";
const pages = process.argv.includes("--pages");
const out = pages ? "../docs/" : assets;
if (pages) {
  for (const f of ["logo.svg", "bike.webp", "coupe.webp", "parts.webp"])
    copyFileSync(assets + f, out + f);
  const html = readFileSync(assets + "index.html", "utf8")
    .replaceAll('="/', '="./')
    .replace("<title>", "<meta name='referrer' content='no-referrer'><title>");
  writeFileSync(out + "index.html", html);
  writeFileSync(out + ".nojekyll", "");
}

const css = await postcss([
  tailwindcss({ content: ["./src/**/*.jsx"] }),
]).process(readFileSync("./src/design.css", "utf8"), {
  from: "./src/design.css",
});
writeFileSync(out + "app.css", css.css);
for (const font of ["dm-sans", "manrope"]) {
  const base = "./node_modules/@fontsource-variable/" + font + "/";
  copyFileSync(
    base + "files/" + font + "-latin-wght-normal.woff2",
    out + font + ".woff2",
  );
  copyFileSync(base + "LICENSE", out + font + "-license.txt");
}
await build({
  plugins: pages
    ? [
        {
          name: "local-demo",
          setup(builder) {
            builder.onResolve({ filter: /^\.\/transport$/ }, () => ({
              path: resolve("src/pages.js"),
            }));
          },
        },
      ]
    : [],
  entryPoints: ["./src/app.jsx"],
  outfile: out + "app.js",
  bundle: true,
  minify: true,
  jsx: "automatic",
  legalComments: "external",
  target: ["es2020"],
  define: { "process.env.NODE_ENV": '"production"' },
});
const bn = "./node_modules/@fontsource-variable/noto-sans-bengali/";
copyFileSync(
  bn + "files/noto-sans-bengali-bengali-wght-normal.woff2",
  out + "bangla.woff2",
);
copyFileSync(bn + "LICENSE", out + "bangla-license.txt");
