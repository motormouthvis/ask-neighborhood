// Sample listings for the demo. Replace these with your own listings.
// The card's address picker and the /api/ask allowlist both read this list:
// the API only answers for addresses listed here (so it can't be used as an
// open proxy for arbitrary addresses).
export const properties = [
  {
    "slug": "2436-lake-view-ave",
    "address": "2436 Lake View Ave",
    "city": "Los Angeles",
    "state": "CA",
    "zip": "90039",
    "neighborhood": "Silver Lake"
  },
  {
    "slug": "6947-oporto-drive",
    "address": "6947 Oporto Drive",
    "city": "Los Angeles",
    "state": "CA",
    "zip": "90068",
    "neighborhood": "Hollywood Hills"
  },
  {
    "slug": "1117-ridgeley-drive",
    "address": "1117 Ridgeley Drive",
    "city": "Los Angeles",
    "state": "CA",
    "zip": "90019",
    "neighborhood": "Mid-Wilshire"
  }
];

export const fullAddress = (p) =>
  `${p.address}, ${p.city}, ${p.state} ${p.zip}`;
