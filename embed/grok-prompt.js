// Talk to AI prompt. MIT, like the rest of this repository.
//
// The prompt tells every Talk to AI button (Grok, ChatGPT, Claude, Gemini) to
// use only the connected Dream Neighborhood MCP connector, then ask the user
// what it can tell them about the listing address. Keep that wording. Do not
// add steering ("safe", "good for families") or anything about who lives in
// an area.

export const DN_MCP_URL = "https://data.dreamneighborhood.com/mcp";

// Frozen sentence. Tests lock this string.
export const GROK_PROMPT_PREFIX =
  "Use ONLY the connected Dream Neighborhood MCP connector (" + DN_MCP_URL + ") for neighborhood data. " +
  "Do NOT browse or search the web, do NOT look at or fetch other websites, and do NOT web-fetch the connector URL itself; invoke the connected MCP tools directly. " +
  "If the Dream Neighborhood MCP connector (" + DN_MCP_URL + ") is NOT connected yet, do NOT try to fetch the URL or hit 401/404 errors; instead give a short, clear set of instructions to connect it in this AI app's Connectors / Connect Apps settings using " + DN_MCP_URL + " and ask the user to reply once connected. " +
  "Then ask the user what it can tell them about ";

export function buildGrokPrompt(address, extra) {
  const base = GROK_PROMPT_PREFIX + String(address || "").trim() + ".";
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
