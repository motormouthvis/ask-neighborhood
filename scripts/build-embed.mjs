// Bundles embed/ask-embed.js (+ the Dream Neighborhood address detector) into
// one self-contained script at public/embed/ask.js. Runs before `astro build`.
//
// The address detector is NOT part of this repository and is not covered by
// its license. It is downloaded from its public publication on first build,
// into vendor/address-detector/ (git-ignored), and checked against pinned
// SHA-256 digests so a changed upstream file fails the build.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SRC = "https://app.dreamneighborhood.com/explorer/address-detector";
const expect = {
  "detect-address.js": "c48e55980899985a42966b8b6aaff0da936cfcb985db7e53d6e45f6a7e4761b6",
  "extract-address.js": "85c412183a7d70ec951e7793e75b10f746ca65104c36c42327abdeb1c9c6cd12",
};
mkdirSync("vendor/address-detector", { recursive: true });
for (const [name, hash] of Object.entries(expect)) {
  const f = `vendor/address-detector/${name}`;
  if (!existsSync(f)) {
    const r = await fetch(`${SRC}/${name}`);
    if (!r.ok) throw new Error(`could not download ${name}: HTTP ${r.status}`);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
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
