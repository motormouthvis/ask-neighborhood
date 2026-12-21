import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chrome = process.env.CHROME || "/usr/bin/google-chrome";

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css" };

function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (req.method === "POST" && url.pathname === "/api/suggest") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ results: [] }));
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/ask") {
      let raw = "";
      req.on("data", (c) => { raw += c; });
      req.on("end", () => {
        const body = raw ? JSON.parse(raw) : {};
        if (body.key || body.apiKey || JSON.stringify(body).includes("Api-Key")) {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "upstream", message: "key leaked into the browser request" }));
          return;
        }
        if (body.topic === "demographics") {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({
            address: body.address,
            live: true,
            topics: ["demographics"],
            answers: [{
              title: "Demographics",
              text: "Census figures for the tract around this home.",
              facts: [
                { label: "Neighborhood population", value: "4,120" },
                { label: "Median age", value: "36.4" },
                { label: "Under 18", value: "18%" },
                { label: "Speak English", value: "91%" },
                { label: "Born in USA", value: "78%" },
                { label: "Population density", value: "2,590 per sq mi" },
                { label: "City or town population", value: "498,715", sub: "Atlanta, GA" },
              ],
            }],
          }));
          return;
        }
        res.writeHead(429, { "content-type": "application/json" });
        res.end(JSON.stringify({
          error: "limit_reached",
          message: "This site has reached its Dream Neighborhood data limit for the month. Questions will work again when the plan resets.",
        }));
      });
      return;
    }
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const file = join(root, rel);
    if (!file.startsWith(root) || !existsSync(file)) {
      res.writeHead(404);
      res.end("missing " + rel);
      return;
    }
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  });
  server.listen(0, "127.0.0.1");
  return once(server, "listening").then(() => ({ server, port: server.address().port }));
}

function dumpDom(port, path, { width, height, budget }) {
  const url = `http://127.0.0.1:${port}${path}`;
  return new Promise((resolve, reject) => {
    const args = [
      "--headless=new", "--disable-gpu", "--no-sandbox",
      `--window-size=${width},${height}`,
      `--virtual-time-budget=${budget}`,
      "--timeout=20000",
      "--dump-dom",
      url,
    ];
    const child = spawn(chrome, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", reject);
    child.on("close", (code) => {
      if (!out.includes("PASS") && !out.includes("FAIL")) reject(new Error("chrome " + code + " " + err.slice(0, 500) + " " + out.slice(0, 300)));
      else resolve(out);
    });
  });
}

function resultOf(dom) {
  const m = dom.match(/<pre id="out">([^<]*)<\/pre>/);
  return m ? m[1].trim() : "";
}

test("embed popup, inline, and limit message in a browser", { timeout: 120000 }, async () => {
  if (!existsSync(join(root, "public/embed/ask.js"))) {
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ["scripts/build-embed.mjs"], { cwd: root, stdio: "inherit" });
      child.on("exit", (code) => code === 0 ? resolve() : reject(new Error("build failed")));
    });
  }
  const { server, port } = await startServer();
  try {
    const cases = [
      ["/test/fixtures/harness.html?case=popup", 1280, 800, "PASS popup"],
      ["/test/fixtures/harness.html?case=popup", 390, 844, "PASS popup"],
      ["/test/fixtures/harness.html?case=inline", 1280, 800, "PASS inline"],
      ["/test/fixtures/harness.html?case=container", 1100, 800, "PASS container"],
      ["/test/fixtures/harness.html?case=override", 1100, 800, "PASS override"],
      ["/test/fixtures/harness.html?case=noaddress", 1100, 800, "PASS friendly prompt"],
      ["/test/fixtures/harness.html?case=limit", 1100, 800, "PASS limit message"],
      ["/test/fixtures/harness.html?case=chips", 1100, 800, "PASS chips"],
      ["/test/fixtures/harness.html?case=talk-prompt", 1100, 800, "PASS talk prompt"],
      ["/test/fixtures/harness.html?case=popup-explicit", 1100, 800, "PASS script mode wins"],
      ["/test/fixtures/harness.html?case=show-ask", 1100, 800, "PASS ask only"],
      ["/test/fixtures/harness.html?case=show-talk", 1100, 800, "PASS talk only"],
      ["/test/fixtures/harness.html?case=show-unknown", 1100, 800, "PASS unknown shows both"],
      ["/test/fixtures/harness.html?case=show-talk-type", 1100, 800, "PASS talk needs an address"],
      ["/test/fixtures/harness.html?case=show-script-wins", 1100, 800, "PASS script show wins"],
      ["/test/fixtures/harness.html?case=show-container", 1100, 800, "PASS container talk"],
      ["/test/fixtures/harness.html?case=size", 1280, 800, "PASS size"],
      ["/test/fixtures/harness.html?case=size-phone", 390, 844, "PASS phone close"],
      ["/test/fixtures/harness.html?case=bubble", 1100, 800, "PASS bubble"],
      ["/test/fixtures/harness.html?case=bubble-off", 1100, 800, "PASS tooltip off"],
      ["/test/fixtures/harness.html?case=bubble-custom", 1100, 800, "PASS custom tooltip"],
      ["/test/fixtures/harness.html?case=demo-inline", 1280, 800, "PASS demographics inline"],
      ["/test/fixtures/harness.html?case=demo-popup", 1280, 800, "PASS demographics popup"],
      ["/test/fixtures/harness.html?case=demo-popup", 390, 844, "PASS demographics popup"],
    ];
    for (const [path, width, height, expect] of cases) {
      const dom = await dumpDom(port, path, { width, height, budget: 8000 });
      const got = resultOf(dom);
      assert.equal(got, expect, path + " @ " + width + " got " + got);
    }
  } finally {
    server.close();
  }
});
