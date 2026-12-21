// Talk to AI prompt. MIT, like the rest of this repository.
//
// The prompt tells every Talk to AI button (Grok, ChatGPT, Claude, Gemini) to
// search and load the connected Dream Neighborhood MCP tools first, then call
// get_neighborhood for the listing address. Keep that wording. Do not add
// steering ("safe", "good for families") or anything about who lives in an area.

export const DN_MCP_URL = "https://data.dreamneighborhood.com/mcp";

// Frozen prompt. Tests lock this string. {address} is replaced with the active address.
export const GROK_PROMPT_TEMPLATE =
  "Search and load your connected Dream Neighborhood MCP connector tools (" + DN_MCP_URL + ") first — assume the connector is already connected and never web-search, browse, or web-fetch any URL (including the connector URL). Immediately call get_neighborhood for {address} with ONLY sections: [\"location\", \"census\", \"housing\"] for a fast response, give a brief 3-4 line snapshot, and ask what else I want to explore (schools, crime, climate risk, nearby places, city history, or similar neighborhoods). On follow-ups, fetch only the single relevant section or narrow tool (get_schools, get_crime, get_climate, get_census, get_city_history, similar_neighborhoods) for speed. ONLY if tool search confirms no Dream Neighborhood MCP tools exist at all, give a 2-line instruction to add " + DN_MCP_URL + " in Connectors settings and wait for my reply.";

// Kept so existing imports still resolve. The live prompt interpolates {address}.
export const GROK_PROMPT_PREFIX = GROK_PROMPT_TEMPLATE;

export function buildGrokPrompt(address, extra) {
  const base = GROK_PROMPT_TEMPLATE.split("{address}").join(String(address || "").trim());
  const more = String(extra || "").trim();
  return more ? base + " " + more : base;
}

// Empty when there is no address, so the button is not a prompt-less link.
// `extra` is a starter question appended after the frozen sentence.
export function grokHref(address, extra) {
  const a = String(address || "").trim();
  if (!a) return "";
  return "https://grok.com/?q=" + encodeURIComponent(buildGrokPrompt(a, extra));
}
