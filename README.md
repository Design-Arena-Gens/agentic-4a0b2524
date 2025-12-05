## Agentic Meta Ads Intelligence

This workspace houses a Next.js application that surfaces live data from the Facebook Ad Library so you can reverse-engineer the hooks and angles that drive competitor performance. It also produces ready-to-test copy inspired by the strongest themes it detects.

### Project layout

```
agentic-app/         Next.js application (App Router, TypeScript)
└── app/            Routes, UI, API handler for Ad Library queries
└── public/         Static assets
.env.local.example   Environment variable template
```

### Local development

```bash
cd agentic-app
cp .env.local.example .env.local
# add your FACEBOOK_AD_LIBRARY_TOKEN to .env.local
npm install
npm run dev
```

Navigate to `http://localhost:3000` to interact with the agent UI.

### Deployment

The project is optimized for Vercel. Set `FACEBOOK_AD_LIBRARY_TOKEN` in your Vercel environment and run:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-4a0b2524
```

### Key capabilities

- Query the Meta Ads Library by keyword or by specific page ID
- Filter by target countries and optionally include inactive creatives
- Aggregate keyword frequencies and geo distribution to highlight positioning pillars
- Generate a turnkey ad concept, CTA, and rationale based on the freshest competitor creative

### Notes

- The Facebook Ad Library API requires an access token with the correct permissions. Add it via `FACEBOOK_AD_LIBRARY_TOKEN`.
- The inspiration copy uses lightweight heuristics; refine the messaging before launch.
- Respect Meta’s platform policies and applicable regulations when using the retrieved data.
