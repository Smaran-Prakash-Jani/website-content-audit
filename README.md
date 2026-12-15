# Pagewise — Website Content Audit

A responsive React dashboard for manually tracking website pages, their owners, review dates, and statuses. Pages that have never been reviewed or were last reviewed more than 90 days ago appear as stale. The review queue also includes unassigned pages and pages marked “Needs review”.

## Run locally

```bash
npm install
cp .env.example .env.local
# Set MONGODB_URI in .env.local for shared persistence.
LOCAL_API=1 node --env-file=.env.local api/index.js
npm run dev
```

Open `http://localhost:5173`. Without MongoDB, the UI switches to a clearly labeled browser demo backed by localStorage. Demo data stays in that browser only.

## Vercel configuration

The project uses Vite for the React build and an Express Vercel Function in `api/index.js`. Set these environment variables in the Vercel project for **Production** (and Preview if needed), then redeploy:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_DB` | Database name; defaults to `pagewise` |

Use a dedicated database user with access to this app's database. MongoDB Atlas must allow network access from Vercel Functions. Keep the connection string in Vercel environment variables, never in source control.

## API

- `GET /api/health` — MongoDB connectivity
- `GET /api/pages` — list pages
- `POST /api/pages` — create a page
- `PATCH /api/pages/:id` — update a page
- `DELETE /api/pages/:id` — delete a page
- `POST /api/audit` — fetch a public HTML page and request a content audit from the selected AI provider

The API validates fields, URLs, dates, and statuses, and returns JSON errors. It currently has no user authentication; add access control before connecting a database containing private or production team content to a public deployment.

## Bring your own AI key

After adding a page, Pagewise asks for an AI provider (OpenAI, Claude, or Gemini), a model ID available to the user's account, and that provider's API key. The audit can be skipped or run later from the page's action menu. The server fetches the public page's HTML, sends a short content excerpt to the selected provider, and returns the report. API keys and reports are kept only in memory for the active request and are not saved in MongoDB or browser storage. The key must have access to the chosen model; provider usage may be billed to that key's account. Only public pages on standard HTTP or HTTPS ports are supported.
