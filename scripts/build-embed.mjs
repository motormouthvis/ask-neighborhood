// Bundles embed/ask-embed.js (+ the Dream Neighborhood address detector) into
// one self-contained script at public/embed/ask.js. Runs before `astro build`.
//
// The address detector is vendored in vendor/address-detector/. It is Dream
// Neighborhood code, not covered by this repository's MIT license. The build
// checks pinned SHA-256 digests so a changed file fails the build. The old
// publication at https://app.dreamneighborhood.com/explorer/address-detector/
// now returns HTTP 404, so the build does not download it.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const expect = {
  "detect-address.js": "c48e55980899985a42966b8b6aaff0da936cfcb985db7e53d6e45f6a7e4761b6",
  "extract-address.js": "85c412183a7d70ec951e7793e75b10f746ca65104c36c42327abdeb1c9c6cd12",
};
for (const [name, hash] of Object.entries(expect)) {
  const f = `vendor/address-detector/${name}`;
  if (!existsSync(f)) throw new Error(`missing vendored ${f}`);
  const got = createHash("sha256").update(readFileSync(f)).digest("hex");
  if (got !== hash) throw new Error(`${f} differs from the published v7 detector (${got})`);
}

await build({
  entryPoints: ["embed/ask-embed.js"],
  outfile: "public/embed/ask.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2019"],
  legalComments: "none",
  banner: { js: "/* Ask the Neighborhood embed. Address detector: Dream Neighborhood v7. */" },
});
console.log("built public/embed/ask.js");
