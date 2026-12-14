# Ask the Neighborhood

**This code is open source under the MIT license. Anyone may copy, modify, adapt, and improve it.**

Originally built by MotorMouth Corp. for Dream Neighborhood™.

Ask the Neighborhood is a small card for real-estate websites. A homebuyer picks a home (or the card is locked to the listing they're viewing), taps a topic chip or types a question in plain English, and gets one short, readable briefing: schools, crime, housing and market trends, flood and fire risk, education and employment, nearby places, city history, and similar neighborhoods.

It is fair-housing compliant by design: questions about who lives in an area (race, ethnicity, religion, national origin, sex, disability, family status) are never answered, and protected-class fields are stripped server-side even if the API ever returned them.

## What's in here

| Path | What it is |
| --- | --- |
| `src/components/AskNeighborhood.astro` | The card (Astro component, Tailwind classes) |
| `netlify/functions/ask.mjs` | Server-side `/api/ask` endpoint (Netlify Function). Routes the question to Dream Neighborhood data API calls and returns the answer. The API key never reaches the browser. |
| `embed/ask-embed.js` | Embeddable version for any website (one `<script>` tag, Shadow DOM so host CSS can't leak in) |
| `src/pages/index.astro` | Tiny demo page that renders the card |
| `src/data/properties.js` | Three sample listings. Replace with your own. |
| `src/components/Icon.astro`, `src/styles/global.css` | Icons and Tailwind theme used by the card |
| `scripts/build-embed.mjs` | Bundles the embed into `public/embed/ask.js` |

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
| `DN_DATA_API_KEY` | yes | Your Dream Neighborhood data API key. Used server-side only. Without it `/api/ask` returns `not_configured`. |
| `DN_DATA_API_BASE` | no | Override the data API base URL (default `https://data.dreamneighborhood.com/api/v1`). |
| `ALLOWED_ORIGINS` | no | Comma-separated extra browser origins allowed to call `/api/ask` (for sites that embed `ask.js`). The site's own origin is always allowed. |

## Data and the address allowlist

The neighborhood data comes from the **Dream Neighborhood data API**, which needs its own key (see https://dreamneighborhood.com/pricing/). **The open-source license covers this code, not the data.** Use of the API and its data is governed by Dream Neighborhood's own terms.

`/api/ask` only answers for addresses in `src/data/properties.js` (plus one embed test address in `ask.mjs`), and always sends its own canonical address string to the API, so the endpoint can't be used as an open proxy. Add your own listings there.

## Embed it on any website

Deploy this project (for example to Netlify, with `DN_DATA_API_KEY` set), then add one tag to any page:

```html
<script src="https://YOUR-SITE.example/embed/ask.js" async></script>
```

The script calls `/api/ask` on its own origin. Add the embedding site's origin to `ALLOWED_ORIGINS`. Options on the script tag (all default on; `"false"`, `"0"`, `"no"` or `"off"` turn one off):

- `data-chips="false"`: hide the topic chips
- `data-auto-detect="false"`: don't read the address from the host page (a `data-address` on the tag is still honoured)
- `data-controls="false"`: hide the whole chip bar

The embed reads the listing address from the host page with Dream Neighborhood's address detector (v7). **That detector is not part of this repository and is not covered by its license.** `npm run build` downloads it from its public publication (`https://app.dreamneighborhood.com/explorer/address-detector/`) into `vendor/` (git-ignored) and checks pinned SHA-256 digests.

## License

MIT. See [LICENSE](LICENSE). "Dream Neighborhood" is a trademark of MotorMouth Corp.
