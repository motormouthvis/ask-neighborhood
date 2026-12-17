import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { acceptUsAddress } from "../netlify/functions/us-address.mjs";
import { classifyUpstream, publicApiError, API_MESSAGES } from "../netlify/functions/upstream-error.mjs";
import { buildGrokPrompt, grokHref, DN_MCP_URL, GROK_PROMPT_PREFIX } from "../embed/grok-prompt.js";
import { resolveMode, resolveShow } from "../embed/mode.js";

process.env.ALLOWED_ORIGINS = "https://homes.example";
process.env.DN_DATA_API_KEY = "";
const { default: handler } = await import("../netlify/functions/ask.mjs");

const SECRET = "dn-live-key-should-never-leak";
const ADDR = "233 Peachtree Street NE, Atlanta, GA 30303";

test("Talk to Grok prompt keeps the connector URL, then asks about the address", () => {
  const prompt = buildGrokPrompt("  10 Market St, San Francisco, CA 94105  ");
  assert.equal(
    prompt,
    "Use the Dream Neighborhood connector at https://data.dreamneighborhood.com/mcp. Then ask the user what it can tell them about 10 Market St, San Francisco, CA 94105.",
  );
  assert.equal(GROK_PROMPT_PREFIX.includes(DN_MCP_URL), true);
  assert.ok(prompt.indexOf(DN_MCP_URL) < prompt.indexOf("ask the user what it can tell them about"));
  assert.equal(prompt.includes("ask the user what it can tell them about 10 Market St, San Francisco, CA 94105."), true);
  const href = grokHref("10 Market St, San Francisco, CA 94105");
  assert.equal(new URL(href).searchParams.get("q"), buildGrokPrompt("10 Market St, San Francisco, CA 94105"));
  assert.equal(grokHref("   "), "");
  const voice = readFileSync(new URL("../examples/voice-mode/voice-buttons.js", import.meta.url), "utf8");
  const embed = readFileSync(new URL("../embed/grok-prompt.js", import.meta.url), "utf8");
  assert.ok(voice.includes(DN_MCP_URL));
  assert.ok(voice.includes("ask the user what it can tell them about "));
  assert.ok(embed.includes(DN_MCP_URL));
  assert.ok(voice.indexOf(DN_MCP_URL) < voice.indexOf("ask the user what it can tell them about "));
});

test("mode: plain script is popup; inline via attribute or container", () => {
  assert.equal(resolveMode({}), "popup");
  assert.equal(resolveMode({ scriptMode: "inline" }), "inline");
  assert.equal(resolveMode({ scriptMode: "pop-up" }), "popup");
  assert.equal(resolveMode({ scriptMode: "POPUP" }), "popup");
  assert.equal(resolveMode({ hasContainer: true }), "inline");
  assert.equal(resolveMode({ hasContainer: true, scriptMode: "popup" }), "popup");
  assert.equal(resolveMode({ hasContainer: true, containerMode: "inline", scriptMode: "popup" }), "popup");
  assert.equal(resolveMode({ containerMode: "inline" }), "inline");
  assert.equal(resolveMode({ scriptMode: "sideways", hasContainer: false }), "popup");
});

test("data-show picks ask, talk, or both, and unknown values show both", () => {
  assert.deepEqual(resolveShow({}), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "ask" }), { ask: true, talk: false });
  assert.deepEqual(resolveShow({ scriptShow: "TALK" }), { ask: false, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "ask,talk" }), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: " talk , ask " }), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "ask,voice" }), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "" }), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "nope" }), { ask: true, talk: true });
  assert.deepEqual(resolveShow({ containerShow: "talk" }), { ask: false, talk: true });
  assert.deepEqual(resolveShow({ scriptShow: "ask", containerShow: "talk" }), { ask: true, talk: false });
  assert.deepEqual(resolveShow({ scriptShow: "sideways", containerShow: "talk" }), { ask: true, talk: true });
});

test("US addresses are accepted and everything else is refused before a data call", () => {
  assert.equal(acceptUsAddress(ADDR), ADDR);
  assert.equal(
    acceptUsAddress("123 main st, springfield, illinois 62701"),
    "123 main st, springfield, IL 62701",
  );
  assert.equal(
    acceptUsAddress("1600 Pennsylvania Avenue NW, Washington, DC 20500"),
    "1600 Pennsylvania Avenue NW, Washington, DC 20500",
  );
  assert.equal(acceptUsAddress("123 Oak Street NE"), null);
  assert.equal(acceptUsAddress("Springfield, IL"), null);
  assert.equal(acceptUsAddress("10 Downing Street, London"), null);
  assert.equal(acceptUsAddress("not an address"), null);
  assert.equal(acceptUsAddress(""), null);
  assert.equal(acceptUsAddress("123 Main St, Springfield, IL"), "123 Main St, Springfield, IL");
});

test("upstream statuses become friendly key and limit messages", () => {
  const quota = classifyUpstream(429, JSON.stringify({
    error: { code: "quota_exceeded", message: "Monthly call limit reached", resets_at: "2026-11-18T00:00:00Z", plan: "Developer" },
  }));
  assert.equal(quota.kind, "limit_reached");
  assert.equal(quota.reset, "2026-11-18");
  const pub = publicApiError(quota.kind, quota.reset);
  assert.match(pub.message, /limit for the month/);
  assert.match(pub.message, /2026-11-18/);
  assert.equal(pub.message.includes("Developer"), false);
  assert.equal(classifyUpstream(401, "").kind, "invalid_key");
  assert.equal(classifyUpstream(403, JSON.stringify({ error: { code: "plan_not_configured" } })).kind, "plan_not_configured");
  assert.equal(classifyUpstream(404, "").kind, "outside_coverage");
  assert.equal(classifyUpstream(400, "").kind, "address_rejected");
  assert.equal(classifyUpstream(500, "nope").kind, "upstream");
  assert.match(API_MESSAGES.not_configured, /DN_DATA_API_KEY/);
  assert.match(API_MESSAGES.invalid_key, /isn't valid/);
});

function post(body, { origin = "https://homes.example", ip = "203.0.113.10", url = "https://ask.example/api/ask" } = {}) {
  const headers = { "content-type": "application/json" };
  if (origin) headers.origin = origin;
  return handler(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }), { ip });
}

describe("ask handler", { concurrency: 1 }, () => {
  let calls;
  test("refuses a disallowed or missing origin without calling the data API", async () => {
    calls = [];
    globalThis.fetch = async () => { calls.push("nope"); throw new Error("should not fetch"); };
    const denied = await post({ question: "How are the schools?", address: ADDR }, { origin: "https://evil.example", ip: "203.0.113.1" });
    assert.equal(denied.status, 403);
    const deniedBody = await denied.json();
    assert.equal(deniedBody.error, "origin_not_allowed");
    assert.match(deniedBody.message, /ALLOWED_ORIGINS/);
    const anon = await post({ question: "How are the schools?", address: ADDR }, { origin: null, ip: "203.0.113.2" });
    assert.equal(anon.status, 403);
    assert.equal(calls.length, 0);
  });

  test("missing key and a bad address never call the data API", async () => {
    calls = [];
    process.env.DN_DATA_API_KEY = "";
    globalThis.fetch = async () => { calls.push("nope"); throw new Error("should not fetch"); };
    const missing = await post({ question: "How are the schools?", address: ADDR, topic: "summary" }, { ip: "203.0.113.3" });
    assert.equal(missing.status, 503);
    const missingBody = await missing.json();
    assert.equal(missingBody.error, "not_configured");
    assert.match(missingBody.message, /DN_DATA_API_KEY/);
    assert.equal(missingBody.message.includes("stack"), false);
    const bad = await post({ question: "How are the schools?", address: "hello there" }, { ip: "203.0.113.4" });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).error, "bad_address");
    const slug = await post({ question: "How are the schools?", listing: "2436-lake-view-ave", topic: "summary" }, { ip: "203.0.113.5" });
    assert.equal(slug.status, 503);
    const unknown = await post({ question: "How are the schools?", listing: "no-such-home" }, { ip: "203.0.113.6" });
    assert.equal(unknown.status, 400);
    assert.equal((await unknown.json()).error, "unknown_listing");
    process.env.DN_DATA_API_KEY = "your-dream-neighborhood-api-key";
    const placeholder = await post({ question: "How are the schools?", address: ADDR, topic: "summary" }, { ip: "203.0.113.7" });
    assert.equal(placeholder.status, 503);
    assert.equal(calls.length, 0);
  });

  test("a real key stays in the Authorization header and out of the URL and the browser response", async () => {
    calls = [];
    process.env.DN_DATA_API_KEY = SECRET;
    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), auth: opts.headers.Authorization || opts.headers.authorization });
      return new Response(JSON.stringify({}), { status: 200, headers: { "content-type": "application/json" } });
    };
    const ok = await post({ question: "Give me a summary of this neighborhood.", address: ADDR, topic: "summary" }, { ip: "203.0.113.8" });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.address, ADDR);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.includes(SECRET), false);
    assert.equal(calls[0].auth, "Api-Key " + SECRET);
    assert.equal(JSON.stringify(body).includes(SECRET), false);
    assert.match(calls[0].url, /233(%20|\+)Peachtree/);

    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), auth: opts.headers.Authorization || opts.headers.authorization });
      return new Response(JSON.stringify({
        error: { code: "quota_exceeded", message: "Monthly call limit reached for USA Location Insights — Developer (1000 calls).", resets_at: "2026-11-18T00:00:00Z" },
      }), { status: 429 });
    };
    const limited = await post({ question: "Give me a summary of this neighborhood.", address: "500 West 2nd Street, Austin, TX 78701", topic: "summary" }, { ip: "203.0.113.9" });
    const limitedBody = await limited.json();
    assert.equal(limited.status, 429);
    assert.equal(limitedBody.error, "limit_reached");
    assert.match(limitedBody.message, /limit for the month/);
    assert.match(limitedBody.message, /2026-11-18/);
    assert.equal(JSON.stringify(limitedBody).includes(SECRET), false);
    assert.equal(limitedBody.message.includes("USA Location Insights"), false);

    globalThis.fetch = async (url, opts) => {
      calls.push({ url: String(url), auth: opts.headers.Authorization || opts.headers.authorization });
      return new Response("invalid", { status: 401 });
    };
    const invalid = await post({ question: "Give me a summary of this neighborhood.", address: "1 Main Street, Boston, MA 02101", topic: "summary" }, { ip: "203.0.113.11" });
    const invalidBody = await invalid.json();
    assert.equal(invalid.status, 401);
    assert.equal(invalidBody.error, "invalid_key");
    assert.match(invalidBody.message, /isn't valid/);
    assert.equal(JSON.stringify(invalidBody).includes(SECRET), false);
    assert.equal(calls.every((c) => !c.url.includes(SECRET) && c.auth === "Api-Key " + SECRET), true);
  });

  test("rate limit trips before another data call", async () => {
    process.env.DN_DATA_API_KEY = "";
    let n = 0;
    globalThis.fetch = async () => { n += 1; throw new Error("should not fetch"); };
    const ip = "203.0.113.50";
    let last;
    for (let i = 0; i < 21; i++) {
      last = await post({ question: "Hi", address: "nope" }, { ip });
    }
    assert.equal(last.status, 429);
    assert.equal((await last.json()).error, "rate_limited");
    assert.equal(n, 0);
  });
});

test("readme documents customer setup and both snippets", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.match(readme, /DN_DATA_API_KEY/);
  assert.match(readme, /ALLOWED_ORIGINS/);
  assert.match(readme, /data-mode="inline"/);
  assert.match(readme, /<script src="https:\/\/YOUR-SITE\.example\/embed\/ask\.js" async><\/script>/);
  assert.match(readme, /data-dn-ask/);
  assert.match(readme, /data-show="ask"/);
  assert.match(readme, /data-show="talk"/);
  assert.match(readme, /data-show="ask,talk"/);
  assert.match(readme, /https:\/\/data\.dreamneighborhood\.com\/mcp/);
  assert.equal(readme.includes("only answers for addresses in"), false);
});
