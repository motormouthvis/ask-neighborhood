# Ask the Neighborhood

**This code is open source under the MIT license. Anyone may copy, modify, adapt, and improve it.**

Originally built by MotorMouth Corp. for Dream Neighborhood™.

Ask the Neighborhood is a small card for real-estate websites. A homebuyer picks a home (or the card is locked to the listing they're viewing), taps a topic chip or types a question in plain English, and gets one short, readable briefing: schools, crime, housing and market trends, flood and fire risk, population and age, education and employment, nearby places, walking distances, city history, and similar neighborhoods.

The Demographics card shows census population, age, English fluency, and the share born in the USA when the data API returns them. Questions about race, ethnicity, religion, sex, disability, and family status are never answered, and those fields are stripped server-side even if the API returned them.

## What's in here

| Path | What it is |
| --- | --- |
| `src/components/AskNeighborhood.astro` | The card (Astro component, Tailwind classes) |
| `netlify/functions/ask.mjs` | Server-side `/api/ask` endpoint (Netlify Function). Routes the question to Dream Neighborhood data API calls and returns the answer. The API key never reaches the browser. |
| `netlify/functions/suggest.mjs` | Server-side `/api/suggest` endpoint for address autocomplete. The API key never reaches the browser. |
| `embed/ask-embed.js` | Embeddable version for any website (one `<script>` tag, Shadow DOM). Pop-up by default; inline with `data-mode="inline"` or a `data-dn-ask` container. `data-show` picks the question box, Talk to your AI, or both |
| `src/pages/index.astro` | Tiny demo page that renders the card |
| `src/data/properties.js` | Three sample listings. Replace with your own. |
| `src/components/Icon.astro`, `src/styles/global.css` | Icons and Tailwind theme used by the card |
| `scripts/build-embed.mjs` | Bundles the embed into `public/embed/ask.js` |
| `examples/embed/` | Demo page for the pop-up and inline embeds |
| `examples/voice-mode/` | "Talk to Grok / ChatGPT" buttons that send buyers to the AI app's own voice mode (see below) |

## Run it locally

Requires Node 22.

```bash
npm install
cp .env.example .env      # then put your real key in .env
npm run dev               # card UI at http://localhost:4321
```

`npm run dev` serves the card. To exercise `/api/ask` locally (the Netlify Function), run it with the Netlify CLI instead: `npx netlify dev`.

`npm run build` bundles the embed and builds the static site into `dist/`.

## Environment variables

See `.env.example`. Placeholders only; never commit a real key.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DN_DATA_API_KEY` | yes | Your Dream Neighborhood data API key. Server-side only. Never put it in the browser, a page, or a URL. Without it `/api/ask` says the site isn't connected yet. |
| `DN_DATA_API_BASE` | no | Override the data API base URL (default `https://data.dreamneighborhood.com/api/v1`). |
| `ALLOWED_ORIGINS` | yes, for other sites | Comma-separated browser origins allowed to call `/api/ask` and `/api/suggest` (the sites that embed `ask.js`, including `https://`). The site you deployed this project to is always allowed. A request with no `Origin` is refused. |

## Put it on a customer's site

This is open-source code a Dream Neighborhood customer runs on their own site, with their own data API key. The key stays on the server. The buyer's browser only talks to `/api/ask` on that server. Each data call spends that key's monthly allowance, and the API stops answering when the plan limit is reached.

1. **Get a key** (free tier is enough to start): https://dreamneighborhood.com/pricing/ and https://data.dreamneighborhood.com/accounts/signup/
2. **Deploy** this project (Netlify is the path this repo is set up for). `npm run build` produces the site and `embed/ask.js`.
3. **Set the environment variables** on that deploy: `DN_DATA_API_KEY` to the key, and `ALLOWED_ORIGINS` to every other site that will paste the snippet (for example `https://www.yourbrokerage.com,https://yourbrokerage.com`). Do not commit the key.
4. **Paste one snippet** on a listing page (below). The script loads async and does not block the page.

`/api/ask` accepts any US street address the embed detected or the buyer typed. It is not an open proxy: the browser's origin must be this deploy or listed in `ALLOWED_ORIGINS`, and each IP is limited to a short burst of questions. The customer's key and its monthly plan limit are what govern usage. A missing key, a rejected key, and a used-up monthly allowance each show a short message in the box instead of a stack trace.

`src/data/properties.js` is only the sample list for the on-site demo card. It is not an address allowlist.

## Embed it on any website

The built file is `https://YOUR-SITE.example/embed/ask.js` (the `ask.js` that `npm run build` writes). It calls `/api/ask` and `/api/suggest` on that same origin. Styles live in a Shadow DOM, so the host page can't restyle the box and the box can't restyle the host page.

### Pop-up (default)

A plain script tag shows an **Ask about the neighborhood** button fixed to the corner (it shortens to **Ask** on a narrow phone). A speech bubble next to it reads “Ask about the neighborhood around” the listing’s street. It shows on load, a small X dismisses it for the rest of the browser session, and it comes back on hover. Clicking the button opens a panel headed **Explore any Address or Neighborhood**, with **Change** and **Compare**, the tabs **Type a Question or Select** and **Talk to your AI**, the topic chips, and **Settings**. On a desktop the panel starts large enough to read, and the buyer can drag the top and left edges or the top-left corner to resize it. The size is remembered in this browser. An expand button in the header toggles a large size. On a phone the panel is full screen and does not resize. Escape, the header X, or the launcher again closes it. The X stays in the header.

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async></script>
```

To lock the address instead of reading it off the page:

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async data-address="123 Main St, Springfield, IL 62701"></script>
```

### Inline

Keep the box in the page, which is what a container install already does. Either set the mode on the script tag:

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async data-mode="inline"></script>
```

or place a container where the box should sit. A container is inline unless the script tag says `data-mode="popup"`:

```html
<div data-dn-ask data-address="123 Main St, Springfield, IL 62701"></div>
<script src="https://YOUR-SITE.example/embed/ask.js" async></script>
```

`data-mode` on the script tag wins over the container. The values are `popup` and `inline` (`pop-up` is accepted as popup).

### Which experiences

`data-show` chooses the question box, Talk to your AI, or both. Set it on the script tag or on `[data-dn-ask]`. The script tag wins when both are set. The default is both.

| Value | What the buyer sees |
| --- | --- |
| `ask` | The neighborhood question box |
| `talk` | The address and Talk to your AI. A detected or typed address is still required. |
| `ask,talk` | Both, with the two tabs. This is the default. |

Spaces around the comma are fine, and `talk,ask` is the same as `ask,talk`. A name the embed doesn't know (`voice`, `ask,voice`) shows both.

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async data-show="talk"></script>
```

`data-show="talk"` uses the same launcher. Its bubble reads “Talk to Grok about the neighborhood around” the street.

`data-tooltip` replaces the bubble. `{{address}}` is the street, up to the first comma. `data-tooltip="false"` turns the bubble off. The script tag wins over the container.

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async data-tooltip="Ask about the neighborhood around {{address}}"></script>
```

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async data-mode="inline" data-show="ask"></script>
```

```html
<div data-dn-ask data-show="ask,talk" data-address="123 Main St, Springfield, IL 62701"></div>
<script src="https://YOUR-SITE.example/embed/ask.js" async></script>
```

### Address, Talk to your AI, and other options

The embed reads the listing address from the host page with Dream Neighborhood's address detector (v7). **That detector is vendored in `vendor/address-detector/` and is not covered by this repository's MIT license.** `npm run build` bundles those files into `public/embed/ask.js` and checks pinned SHA-256 digests. `data-address` is an optional override. If nothing is found, the pop-up still opens and asks the buyer to type an address. It does not show a broken box.

The chips are Summary, Demographics, Education & employment, Crime, City information, Schools, Housing & market, What's nearby, Walk & bike, Flood & fire risk, and Similar neighborhoods, then Settings. Clicking a chip or Settings swaps that chip's label in place to **Clear**. Clicking Clear clears the answer or closes Settings and restores the label. A typed question puts Clear in the Summary slot.

**Talk to your AI** opens Grok, ChatGPT, Claude, or Gemini. All four buttons send the same prompt: search and load the connected Dream Neighborhood MCP connector tools (`https://data.dreamneighborhood.com/mcp`) first, never web-search or web-fetch any URL, immediately call `get_neighborhood` for the listing address with only the `location`, `census`, and `housing` sections, give a brief snapshot, and ask what else to explore. Follow-ups fetch only the single relevant section or narrow tool. Only if tool search finds no Dream Neighborhood MCP tools at all does it give a short instruction to add the connector. The buyer's own AI account needs that connector. An address is required first. See [Voice mode via LLM app](#voice-mode-via-llm-app) for what that link does and does not do.

Other options on the script tag or the container (all default on; `"false"`, `"0"`, `"no"` or `"off"` turn one off):

- `data-chips="false"`: hide the topic chips
- `data-auto-detect="false"`: don't read the address from the host page (a `data-address` is still honoured; otherwise the buyer types one)
- `data-controls="false"`: hide the whole chip bar

A local demo of both modes is in [`examples/embed/`](examples/embed/). Build the embed first (`npm run build:embed`), then open that page from a local static server.

## Voice mode via LLM app

Want buyers to *talk* about a listing's neighborhood instead of typing? Instead of building speech-to-text into your site, send the buyer into an AI app they already use (Grok or ChatGPT) and let them use that app's own voice mode, with the Dream Neighborhood connector supplying the data.

**How it works:** the buyer talks directly to the AI app. The AI app calls the Dream Neighborhood data server (MCP) to get the facts. **Your website never records, receives or handles audio.** It only shows two links.

Example code: [`examples/voice-mode/`](examples/voice-mode/) (`index.html` + `voice-buttons.js`, no build step, no dependencies).

### Read this first: what a link can and can't do (checked Dec 14, 2026)

- **No public link opens voice mode directly.** Neither OpenAI nor xAI documents a URL, app scheme or intent that starts a voice conversation. A request for one is an open OpenAI community feature request. The buyer has to tap the app's voice button after the link opens.
- **Connectors belong to each person's own account.** A connector you add in *your* ChatGPT or Grok is not added to the buyer's account, and a shared conversation link is a read-only snapshot. It does not hand your connector or a live voice session to the buyer. For the buyer to get Dream Neighborhood data, **the buyer's own AI account needs the connector** (or a published version of it, see below).
- **What the buttons actually do:**

| Button | Link | What happens | Status |
| --- | --- | --- | --- |
| Talk to Grok | `https://grok.com/?q=<question>` | Opens Grok and **sends** the question right away (buyer must be signed in). Buyer then taps the voice button to keep talking. | Unofficial, widely used, may change |
| Talk to ChatGPT | `https://chatgpt.com/?q=<question>` | Opens ChatGPT with the question **filled into the box**; buyer presses send, then taps the voice button. | Unofficial, widely used, may change |

On a phone these are ordinary web links. Whether they open in the installed app or in the mobile browser depends on the phone and the app; both work, and the web versions also have a voice button. ChatGPT's help center says its Live voice can use the plugins and connected apps available to the user's account; we have not confirmed whether Grok's voice mode calls custom connectors.

### Broker setup

1. **Get a Dream Neighborhood data key** (free tier): https://data.dreamneighborhood.com/accounts/signup/
2. **Add the connector to an AI app** (do this in your own account to test, and point buyers to the same steps for theirs):
   - MCP server URL: `https://data.dreamneighborhood.com/mcp`
   - Sign in: use **OAuth** sign-in when the app offers it, or, where the app lets you set a custom header, `Authorization: Api-Key YOUR_KEY`. Never paste a real key into a public page.
   - **Grok:** go to grok.com/connectors, click **New Connector**, choose **Custom**, enter the MCP URL and complete sign-in. On Grok Business/Enterprise a team admin must add the connector first (console.x.ai, Grok Business, Connectors).
   - **ChatGPT:** go to **Plugins**, select **+**, then **Add custom MCP server**, enter a name and the MCP URL, set up authentication, and create it. OpenAI's help center documents custom MCP servers for ChatGPT Business and Enterprise/Edu on the web (admins/owners or authorized members). On other plans the option may not appear.
3. **Test it:** open the app, ask a question about one of your listings by voice, and check that it uses the Dream Neighborhood connector.
4. **Share or bookmark:** put the buttons on your listing pages (below), or text the buyer the `grok.com/?q=` or `chatgpt.com/?q=` link for a listing. Shared conversation links are fine for showing an answer, but they don't carry the connector or open voice mode.

### Drop the buttons on a listing page

Copy the `<section data-dn-voice ...>` block from `examples/voice-mode/index.html` into your listing template, set `data-address` to the listing's address, and load the script once:

```html
<section class="dn-voice-card" data-dn-voice data-address="123 Main St, Springfield, IL 62701">
  <a class="dn-voice-btn" data-dn-voice-target="grok" href="https://grok.com/" target="_blank" rel="noopener">Talk to Grok</a>
  <a class="dn-voice-btn" data-dn-voice-target="chatgpt" href="https://chatgpt.com/" target="_blank" rel="noopener">Talk to ChatGPT</a>
  <p class="dn-voice-footer">Powered by Dream Neighborhood<sup>&trade;</sup></p>
</section>
<script src="/path/to/voice-buttons.js" defer><\/script>
```

The script swaps each button's link for a question about that address. **Talk to Grok** always includes the connector URL `https://data.dreamneighborhood.com/mcp`, then tells Grok to ask the user what it can tell them about the listing's address. The ChatGPT button still fills in a short neutral overview (schools, crime statistics, flood and fire risk, commute, prices). Don't steer with words like "safe" or "good for families", or ask about who lives in an area. The embed's four Talk to your AI buttons send the MCP tool-search prompt described above.

**Attribution:** the code is plain MIT. Separately, under the Dream Neighborhood API agreement, the "Powered by Dream Neighborhood™" line must stay visible wherever the data is used, so keep it with the buttons.

### Ways to give buyers Dream Neighborhood data in voice

| Option | What it does | What it doesn't do |
| --- | --- | --- |
| A. Buyer adds the connector | Buyer follows step 2 in their own Grok or ChatGPT account; voice questions can then use the data. | Takes the buyer a few minutes; ChatGPT custom MCP may not be available on their plan. |
| B. Question link + voice button (this example) | One tap opens the app with the question about the listing; buyer taps voice to keep talking. | Doesn't open voice by itself or add the connector. Without the connector the app answers from its general knowledge and web search, not Dream Neighborhood data. |
| C. Custom GPT with Actions calling the REST API | A public GPT anyone can open from a link, no connector setup. | OpenAI support has said custom GPT Actions **do not run in voice mode** (June 2026), so it only helps for typed chat. A `?q=` prompt can't be passed to a custom GPT. |
| D. Listed in the app's plugin/connector directory | Once OpenAI's plugin directory or Grok's marketplace lists Dream Neighborhood, buyers can add it in a couple of taps. | Not available yet; it requires submitting to and passing each vendor's review. |

Sources: [OpenAI: Connecting custom MCP servers](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [OpenAI: ChatGPT Voice](https://help.openai.com/en/articles/20001274-chatgpt-voice), [OpenAI: Sharing conversations](https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt), [OpenAI community: custom GPT Actions in voice mode](https://community.openai.com/t/custom-gpt-actions-work-in-text-but-never-execute-in-voice-mode-invalidrecipient-unrecognized-recipient/), [OpenAI community: open the app in voice mode (feature request)](https://community.openai.com/t/option-to-open-chatgpt-ios-app-in-voice-mode/831779), [xAI: Grok connectors](https://docs.grok.com/grok/connectors), [xAI: Connector management](https://docs.grok.com/grok/connector-management), [OpenAI: Submit a plugin](https://developers.openai.com/plugins/deploy/submission), [Grok: Submit a plugin](https://grok.com/marketplace/submit-a-plugin), and the link-format notes at [ailinks: ChatGPT](https://ailinks.swerdlow.dev/chatgpt/prompt) / [ailinks: Grok](https://ailinks.swerdlow.dev/grok/prompt).

## License

MIT. See [LICENSE](LICENSE). "Dream Neighborhood" is a trademark of MotorMouth Corp. The vendored address detector in `vendor/address-detector/` is Dream Neighborhood code and is not covered by the MIT license.
