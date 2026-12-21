import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { acceptUsAddress } from "../netlify/functions/us-address.mjs";
import { classifyUpstream, publicApiError, API_MESSAGES } from "../netlify/functions/upstream-error.mjs";
import { buildGrokPrompt, grokHref, DN_MCP_URL, GROK_PROMPT_TEMPLATE } from "../embed/grok-prompt.js";
import { resolveMode, resolveShow } from "../embed/mode.js";
import { CHIP_IDS, CHIP_LABELS, CHIPS_SHOWN } from "../src/data/chips.js";
import { bubbleText, resolveTooltip, streetOf, BUBBLE_ASK, BUBBLE_TALK } from "../embed/bubble.js";
import { clampSize, defaultSize, expandedSize, parseStored, isPhone, PANEL_MIN_W, PANEL_MIN_H, PANEL_SIZE_KEY } from "../embed/panel-size.js";

process.env.ALLOWED_ORIGINS = "https://homes.example";
process.env.DN_DATA_API_KEY = "";
const { default: handler } = await import("../netlify/functions/ask.mjs");
const { default: suggest } = await import("../netlify/functions/suggest.mjs");

const SECRET = "dn-live-key-should-never-leak";
const ADDR = "233 Peachtree Street NE, Atlanta, GA 30303";

const TALK_PROMPT =
  "Search and load your connected Dream Neighborhood MCP connector tools (https://data.dreamneighborhood.com/mcp) first — assume the connector is already connected and never web-search, browse, or web-fetch any URL (including the connector URL). Immediately call get_neighborhood for 10 Market St, San Francisco, CA 94105 with ONLY sections: [\"location\", \"census\", \"housing\"] for a fast response, give a brief 3-4 line snapshot, and ask what else I want to explore (schools, crime, climate risk, nearby places, city history, or similar neighborhoods). On follow-ups, fetch only the single relevant section or narrow tool (get_schools, get_crime, get_climate, get_census, get_city_history, similar_neighborhoods) for speed. ONLY if tool search confirms no Dream Neighborhood MCP tools exist at all, give a 2-line instruction to add https://data.dreamneighborhood.com/mcp in Connectors settings and wait for my reply.";

test("Talk to AI prompt keeps the live MCP-only wording for every button", () => {
  const prompt = buildGrokPrompt("  10 Market St, San Francisco, CA 94105  ");
  assert.equal(prompt, TALK_PROMPT);
  assert.equal(GROK_PROMPT_TEMPLATE.includes(DN_MCP_URL), true);
  assert.equal(GROK_PROMPT_TEMPLATE.includes("{address}"), true);
  assert.equal(prompt.includes("{address}"), false);
  assert.equal(prompt.includes("Immediately call get_neighborhood for 10 Market St, San Francisco, CA 94105"), true);
  assert.equal(prompt.includes('ONLY sections: ["location", "census", "housing"]'), true);
  const href = grokHref("10 Market St, San Francisco, CA 94105");
  assert.equal(new URL(href).searchParams.get("q"), TALK_PROMPT);
  assert.equal(grokHref("   "), "");
  const embed = readFileSync(new URL("../embed/ask-embed.js", import.meta.url), "utf8");
  const grok = readFileSync(new URL("../embed/grok-prompt.js", import.meta.url), "utf8");
  assert.match(embed, /buildGrokPrompt\(address, extra\)/);
  assert.match(embed, /AI_PREFILL\[name\]\(prompt\)/);
  assert.match(embed, /copyPrompt\(prompt\)/);
  for (const name of ["Grok", "ChatGPT", "Claude", "Gemini"]) {
    assert.match(embed, new RegExp('"' + name + '"'));
  }
  assert.ok(grok.includes("Search and load your connected Dream Neighborhood MCP connector tools"));
  assert.ok(grok.includes(DN_MCP_URL));
  const voice = readFileSync(new URL("../examples/voice-mode/voice-buttons.js", import.meta.url), "utf8");
  assert.ok(voice.includes(DN_MCP_URL));
  assert.ok(voice.includes("ask the user what it can tell them about "));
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

test("topic chips keep the original card order in both modes", () => {
  assert.deepEqual(CHIP_IDS, [
    "summary", "demographics", "people", "safety", "history", "schools", "market", "amenities", "walk", "risk", "similar",
  ]);
  assert.deepEqual(CHIP_LABELS, [
    "Summary", "Demographics", "Education & employment", "Crime", "City information", "Schools",
    "Housing & market", "What's nearby", "Walk & bike", "Flood & fire risk", "Similar neighborhoods",
  ]);
  assert.equal(CHIP_IDS.length, 11);
  assert.equal(CHIP_LABELS.length, 11);
  assert.equal(CHIPS_SHOWN, 6);
  const embed = readFileSync(new URL("../embed/ask-embed.js", import.meta.url), "utf8");
  const astro = readFileSync(new URL("../src/components/AskNeighborhood.astro", import.meta.url), "utf8");
  assert.match(astro, /data\/chips\.js/);
  assert.equal(embed.includes("most-asked"), false);
  assert.equal(astro.includes("most-asked"), false);
  assert.equal(astro.includes('const TOPIC_IDS = ["summary"'), false);
  assert.match(embed, /Explore any Address or Neighborhood/);
  assert.match(embed, /Type a Question or Select/);
  assert.match(embed, /Talk to your AI/);
  assert.match(embed, /data-change/);
  assert.match(embed, /data-compare/);
  assert.match(embed, /\.dn-chip\.tg \{ display: inline-grid; place-items: center; \}/);
  assert.match(embed, /data-mode", on \? "clear" : "ask"/);
  const grok = readFileSync(new URL("../embed/grok-prompt.js", import.meta.url), "utf8");
  assert.match(grok, /https:\/\/data\.dreamneighborhood\.com\/mcp/);
  const labels = [
    "Summary", "Demographics", "Education & employment", "Crime", "City information", "Schools",
    "Housing & market", "What's nearby", "Walk & bike", "Flood & fire risk", "Similar neighborhoods",
  ];
  const chipMap = embed.slice(embed.indexOf('summary: ["Summary"'));
  const positions = labels.map((label) => chipMap.indexOf(label));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.ok(positions.every((n) => n >= 0));
  assert.match(embed, /walkbike: \["Walk & bike"/);
  assert.match(embed, /"⚙ Settings"/);
});

test("bubble uses the street, and a false tooltip is off", () => {
  assert.equal(streetOf("233 Peachtree Street NE, Atlanta, GA 30303"), "233 Peachtree Street NE");
  assert.equal(
    bubbleText({ address: "233 Peachtree Street NE, Atlanta, GA 30303", talkOnly: false, template: "", enabled: true }),
    "Ask about the neighborhood around 233 Peachtree Street NE",
  );
  assert.equal(
    bubbleText({ address: "10 Market Street, San Francisco, CA 94105", talkOnly: true, template: "", enabled: true }),
    "Talk to Grok about the neighborhood around 10 Market Street",
  );
  assert.equal(bubbleText({ address: "", talkOnly: false, template: "", enabled: true }), "");
  assert.equal(bubbleText({ address: ADDR, talkOnly: false, template: "", enabled: false }), "");
  assert.equal(
    bubbleText({ address: ADDR, talkOnly: false, template: "Homes near {{address}}", enabled: true }),
    "Homes near 233 Peachtree Street NE",
  );
  assert.deepEqual(resolveTooltip(undefined), { enabled: true, template: "" });
  assert.deepEqual(resolveTooltip("false"), { enabled: false, template: "" });
  assert.deepEqual(resolveTooltip("Off"), { enabled: false, template: "" });
  assert.equal(BUBBLE_ASK.includes("{{address}}"), true);
  assert.equal(BUBBLE_TALK.includes("Talk to Grok"), true);
});

test("panel size clamps into the viewport and can be restored", () => {
  const tiny = clampSize(10, 10, 1280, 800);
  assert.equal(tiny.width, PANEL_MIN_W);
  assert.equal(tiny.height, PANEL_MIN_H);
  const saved = clampSize(480, 500, 1280, 800);
  assert.deepEqual(saved, { width: 480, height: 500 });
  const huge = clampSize(9000, 9000, 1280, 800);
  assert.equal(huge.width, 1280 - 32);
  assert.equal(huge.height, 800 - 96);
  assert.deepEqual(expandedSize(1280, 800), huge);
  const short = clampSize(9000, 9000, 1280, 400);
  assert.equal(short.height, 400 - 96);
  assert.ok(short.height < PANEL_MIN_H);
  const start = defaultSize(1280, 800);
  assert.ok(start.width >= 520);
  assert.ok(start.height >= 600);
  assert.equal(isPhone(390), true);
  assert.equal(isPhone(800), false);
  assert.equal(parseStored("nope"), null);
  assert.equal(parseStored(null), null);
  assert.equal(parseStored(undefined), null);
  assert.deepEqual(parseStored(JSON.stringify({ userWidth: 480, userHeight: 500, expanded: true })), {
    userWidth: 480, userHeight: 500, expanded: true,
  });
  assert.equal(PANEL_SIZE_KEY, "dn_ask_panel_size");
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
  });

  test("demographics and walk chips use census and nearby-place fields", async () => {
    process.env.DN_DATA_API_KEY = SECRET;
    const neighborhood = {
      census: {
        vintage: 2023,
        total_population: 4120,
        population_density_per_sq_km: 1000,
        median_age: 36.4,
        percentage_under_18: 18.2,
        fluent_english_percentage: 91.2,
        born_in_usa_percentage: 78.4,
        total_number_of_homes: 1800,
        percentage_white: 40,
        percentage_male: 49,
        percentage_female: 51,
        median_household_income: 90000,
      },
      amenities: {
        miles: 1,
        counts: { grocery: 3, park: 2, restaurant: 11, pharmacy: 1, bike: 1 },
        nearest: {
          grocery: { name: "Market", distance_miles: 0.3 },
          park: { name: "Park", distance_miles: 0.4 },
          restaurant: { name: "Cafe", distance_miles: 0.2 },
          pharmacy: { name: "Drugstore", distance_miles: 0.5 },
          bike: { name: "Bike share", distance_miles: 0.1 },
        },
      },
    };
    const city = { place: { name: "Atlanta", state: "GA", population: 498715, population_year: 2023 } };
    globalThis.fetch = async (url) => {
      const body = String(url).includes("city-history") ? city : neighborhood;
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    };
    const demo = await post({ question: "What's the population and age picture here?", address: "9 Peachtree Street NE, Atlanta, GA 30303", topic: "demographics" }, { ip: "203.0.113.21" });
    assert.equal(demo.status, 200);
    const demoBody = await demo.json();
    assert.deepEqual(demoBody.topics, ["demographics"]);
    const card = demoBody.answers[0];
    assert.equal(card.title, "Demographics");
    assert.deepEqual(card.facts.map((f) => f.label), [
      "Neighborhood population", "Median age", "Under 18", "Speak English", "Born in USA",
      "Population density", "Homes in the neighborhood", "City or town population",
    ]);
    assert.deepEqual(card.facts.map((f) => f.value), [
      "4,120", "36.4", "18%", "91%", "78%", "2,590 per sq mi", "1,800", "498,715",
    ]);
    assert.equal(card.facts.at(-1).sub, "Atlanta, GA");
    assert.equal(/exclud|left out|not part of/i.test(card.text), false);
    assert.equal(/age and language are|language are excluded|does not include age/i.test(card.text), false);
    assert.match(card.text, /Census figures/);
    const dumped = JSON.stringify(demoBody);
    assert.equal(dumped.includes("percentage_white"), false);
    assert.equal(dumped.includes("percentage_male"), false);
    assert.equal(dumped.includes("percentage_female"), false);
    assert.equal(dumped.includes('"40"') || /(?:^|[^0-9])40(?:[^0-9]|$)/.test(dumped), false);

    const sparse = {
      census: {
        vintage: 2023,
        total_population: 2000,
        median_age: 41.2,
        percentage_under_18: 22,
        speaks_english_less_than_very_well_percent: 12.4,
        born_in_the_united_states: 80.2,
        percentage_hispanic: 15,
      },
    };
    globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes("city-history") ? { place: { name: "Decatur" } } : sparse), { status: 200, headers: { "content-type": "application/json" } });
    const partial = await post({ question: "What's the population and age picture here?", address: "13 Peachtree Street NE, Atlanta, GA 30303", topic: "demographics" }, { ip: "203.0.113.23" });
    const partialCard = (await partial.json()).answers[0];
    assert.deepEqual(partialCard.facts.map((f) => [f.label, f.value]), [
      ["Neighborhood population", "2,000"],
      ["Median age", "41.2"],
      ["Under 18", "22%"],
      ["Speak English", "88%"],
      ["Born in USA", "80%"],
    ]);
    assert.equal(JSON.stringify(partialCard).includes("percentage_hispanic"), false);
    assert.equal(JSON.stringify(partialCard).includes("Not available"), false);

    const counted = {
      census: {
        vintage: 2023,
        total_population: 4120,
        speaks_english_less_than_very_well: 412,
        born_in_the_united_states: 3296,
      },
    };
    globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes("city-history") ? {} : counted), { status: 200, headers: { "content-type": "application/json" } });
    const fromCounts = await post({ question: "What's the population and age picture here?", address: "15 Peachtree Street NE, Atlanta, GA 30303", topic: "demographics" }, { ip: "203.0.113.24" });
    const countCard = (await fromCounts.json()).answers[0];
    assert.equal(countCard.facts.find((f) => f.label === "Speak English").value, "90%");
    assert.equal(countCard.facts.find((f) => f.label === "Born in USA").value, "80%");
    assert.equal(countCard.facts.some((f) => f.label === "Population density"), false);
    assert.equal(countCard.facts.some((f) => f.label === "City or town population"), false);

    globalThis.fetch = async () => new Response(JSON.stringify(neighborhood), { status: 200, headers: { "content-type": "application/json" } });
    const walk = await post({ question: "How far is it to walk or bike to everyday places?", address: "11 Peachtree Street NE, Atlanta, GA 30303", topic: "walk" }, { ip: "203.0.113.22" });
    const walkBody = await walk.json();
    assert.deepEqual(walkBody.topics, ["walk"]);
    const walkBike = await post({ question: "How easy is it to walk or bike to everyday places?", address: "11 Peachtree Street NE, Atlanta, GA 30303", topic: "walkbike" }, { ip: "203.0.113.25" });
    const walkBikeBody = await walkBike.json();
    assert.equal(walkBike.status, 200);
    assert.deepEqual(walkBikeBody.topics, ["walkbike"]);
    assert.equal(walkBikeBody.answers[0].title, "Walk & bike");
    const walkCard = walkBody.answers[0];
    assert.equal(walkCard.title, "Walk & bike");
    assert.match(walkCard.facts.find((f) => f.label === "Nearest grocery").value, /Market · 0.3 mi/);
    assert.match(walkCard.facts.find((f) => f.label === "Nearest bike share").value, /Bike share · 0.1 mi/);
    assert.equal(JSON.stringify(walkBody).includes("percentage_white"), false);
  });

  test("crime chip shows national averages and never letter grades", async () => {
    process.env.DN_DATA_API_KEY = SECRET;
    const neighborhood = {
      crime: {
        tract: {
          violent_rate_per_1k: 2.1,
          property_rate_per_1k: 18.4,
          violent_grade: "B",
          property_grade: "C",
          method_text: "Estimated from local reports.",
        },
        zip: {
          violent_rate_per_1k: 3.0,
          property_rate_per_1k: 21.5,
          violent_grade: "C+",
          property_grade: "D+",
        },
        place: {
          estimate: {
            violent_rate_per_1k: 4.2,
            property_rate_per_1k: 24.8,
            violent_grade: "D",
            property_grade: "F",
            source_years: "2024+2025",
            attribution: "City-wide figures reported by Austin Police Department to the FBI (2024 and 2025, averaged), per 1,000 residents. The letter grade is an estimate based on those reported rates; neighborhoods within Austin differ.",
          },
        },
      },
    };
    globalThis.fetch = async () => new Response(JSON.stringify(neighborhood), { status: 200, headers: { "content-type": "application/json" } });
    const crime = await post({ question: "What's crime like here?", address: "17 Peachtree Street NE, Atlanta, GA 30303", topic: "safety" }, { ip: "203.0.113.26" });
    assert.equal(crime.status, 200);
    const body = await crime.json();
    assert.deepEqual(body.topics, ["safety"]);
    const card = body.answers[0];
    assert.equal(card.title, "Crime");
    assert.equal(card.text, "Estimated crimes per 1,000 residents a year, for this neighborhood, its ZIP code and the city as a whole, next to the national average (FBI, 2023).");
    const crimeLines = [card.text, card.source, ...card.facts.flatMap((f) => [f.label, f.value, f.sub].filter(Boolean))];
    for (const line of crimeLines) {
      assert.equal(String(line).toLowerCase().includes("grade"), false, line);
    }
    const dumped = JSON.stringify(card);
    assert.equal(dumped.includes("(national avg 3.6)"), true);
    assert.equal(dumped.includes("(national avg 19.2)"), true);
    assert.equal(dumped.toLowerCase().includes("grade"), false);
    const values = Object.fromEntries(card.facts.map((f) => [f.label, f.value]));
    assert.equal(values["Violent crime, this neighborhood"], "2.1 per 1,000 (national avg 3.6)");
    assert.equal(values["Property crime, this neighborhood"], "18.4 per 1,000 (national avg 19.2)");
    assert.equal(values["Violent crime, this ZIP code"], "3.0 per 1,000 (national avg 3.6)");
    assert.equal(values["Property crime, this ZIP code"], "21.5 per 1,000 (national avg 19.2)");
    assert.equal(values["Violent crime, city-wide"], "4.2 per 1,000 (national avg 3.6)");
    assert.equal(values["Property crime, city-wide"], "24.8 per 1,000 (national avg 19.2)");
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

test("suggest refuses a disallowed origin and returns empty results for a short query", async () => {
  process.env.DN_DATA_API_KEY = SECRET;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("should not fetch"); };
  const denied = await suggest(new Request("https://ask.example/api/suggest", {
    method: "POST",
    headers: { origin: "https://evil.example", "content-type": "application/json" },
    body: JSON.stringify({ q: "Peachtree" }),
  }), { ip: "203.0.113.40" });
  assert.equal(denied.status, 403);
  const short = await suggest(new Request("https://ask.example/api/suggest", {
    method: "POST",
    headers: { origin: "https://homes.example", "content-type": "application/json" },
    body: JSON.stringify({ q: "P" }),
  }), { ip: "203.0.113.41" });
  assert.equal(short.status, 200);
  assert.deepEqual(await short.json(), { results: [] });
  assert.equal(calls, 0);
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
  assert.match(readme, /Ask about the neighborhood/);
  assert.match(readme, /data-tooltip="false"/);
  assert.match(readme, /\{\{address\}\}/);
  assert.match(readme, /https:\/\/data\.dreamneighborhood\.com\/mcp/);
  assert.equal(readme.includes("only answers for addresses in"), false);
});
