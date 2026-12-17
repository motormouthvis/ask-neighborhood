// Sample listings for the demo card's address picker. /api/ask also accepts
// any US street address (the embed). These slugs are only the homes the
// on-site demo can pick from.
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
