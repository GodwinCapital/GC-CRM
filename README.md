# Godwin Capital — Deal Pipeline CRM

A full-stack CRM built for tracking investment deal flow: pipeline stages, deal
sourcing, contacts, and firm-wide analytics (win rates, pass reasons, source
performance, industry mix, and more). Seeded from the firm's original
`Deal_Pipeline_08.14.26.xlsx` export and built to be re-imported from future
exports at any time.

## Features

- **Deal pipeline** — Kanban board (drag-and-drop stage changes) and a
  filterable/searchable table view with CSV export.
- **Deal records** — company/project info, financials (EV, revenue, EBITDA),
  industry taxonomy, source/referral tracking, owners, activity timeline
  (calls/emails/meetings/notes), and tasks/next steps.
- **Contacts & Sources** — every sponsor, investment bank, and referral
  contact is tracked, with a leaderboard of who sends the firm the most (and
  best) deals.
- **Dashboard analytics** — pipeline funnel by stage, status mix, deal flow
  over time, source leaderboard, industry mix, deal-type mix, **reasons the
  firm has passed on deals** (tag-based), and per-owner performance.
- **Pass-reason tagging** — dead deals can be tagged with structured reasons
  (valuation, competition, management, etc.) so "why we pass" becomes a real
  chart, not just free text.
- **Excel import** — re-upload an updated pipeline export at any time from
  Settings → Data Import; it upserts deals (matched by project + company
  name) instead of duplicating them.
- **Authentication** — email/password login (NextAuth), admin vs. member
  roles, per-user accounts for the deal team.
- **Light/dark mode** — a toggle in the sidebar switches themes instantly and
  remembers the choice (falls back to the system preference on first visit).

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router, Server Actions, TypeScript)
- [PostgreSQL](https://www.postgresql.org/) + [Prisma ORM](https://www.prisma.io/)
- [NextAuth (Auth.js) v5](https://authjs.dev/) — credentials-based auth, JWT sessions
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Recharts](https://recharts.org/) for dashboard charts
- [@hello-pangea/dnd](https://github.com/hello-pangea/dnd) for the Kanban board
- [SheetJS (`xlsx`)](https://sheetjs.com/) for Excel import, [PapaParse](https://www.papaparse.com/) for CSV export

## Project structure

```
app/
  (app)/            Authenticated app shell: dashboard, deals, pipeline,
                     contacts, sources, settings (each with page.tsx + actions.ts)
  login/             Login page + server action
  api/               Auth handler, CSV export, Excel import route handlers
lib/                 Prisma client, taxonomy constants, analytics queries,
                     deal server actions, formatting helpers, chart colors
components/          Shared UI (forms, cards, badges, charts, kanban board, app shell)
prisma/
  schema.prisma      Database schema
  seed.ts            Seeds the DB with the firm's original 13 deals
  seed-data.ts       That raw deal data, transcribed from the original spreadsheet
```

## Market Intel (industry comps database)

A comparable database that sits next to the pipeline, under **Market Intel** in
the sidebar. Every record is keyed to the same primary/secondary industries as
deals (`lib/taxonomy.ts`, which follows Houlihan Lokey's coverage list), so one
industry page pulls together:

| Source | Where it comes from | Table |
| --- | --- | --- |
| Our pipeline | CRM deals with EV / revenue / EBITDA (read live, never copied) | `deals` |
| Priced deals and comps | Co-invest offers, independent sponsor deals, bank processes, report comps | `comp_transactions` |
| LP look-through | Portfolio company marks from fund quarterly statements | `fund_position_marks` |
| Bank market reports | PDFs in Dropbox plus figures pulled from them (median multiples, deal counts, leverage) | `research_documents`, `market_data_points` |
| Macro | 10Y, 2Y, SOFR, HY spread, CPI, ISM, etc. | `macro_observations` |

**Industry page** (`/market-intel/<industry>?sub=<sub-sector>&range=12M`): the toggle
covers 3M / 6M / 9M / 12M / 2Y / 3Y / 5Y. It shows median EV/EBITDA (with the
25th–75th range), EV/revenue, deal size, EBITDA, margin, growth, total and
senior leverage, equity contribution, debt spread and underwritten IRR/MOIC.
Each figure is compared against the prior window of the same length. It also
shows LP mark vs entry multiples and MOIC, quarterly valuation, leverage and
activity trends, the latest report readings, the macro backdrop, full comp and
mark tables with citations, filed reports, and a list of data gaps.

Nothing is estimated. A median is computed only from rows that carry the
value, a quarter with no data stays blank on the charts, and empty sources are
listed as gaps.

### Working in it

Market Intel works the same way as the deal pipeline. The tabs across the top:

- **Industries:** the overview table, plus one page per industry and sub-sector with the range toggle. Each page has buttons to add a comp, add an LP mark, log a report figure or benchmark a deal, all prefilled with that industry.
- **Priced Deals & Comps / LP Marks / Report Data / Macro:** searchable, sortable lists filtered by industry, sub-sector, date window and type, kept in the URL like the Deals page. Comps and marks show a median row across every match. Each list has CSV export and an Add button. Each record has a detail page with an edit form and delete; a comp's page also benchmarks it against sub-sector peers.
- **Report Library:** every file in the Dropbox Database folder, plus report links added by hand. On a report's page you can tag its industry, write key takeaways, and log figures from it ("Log a figure from this report" prefills the source, date and link back).
- **Compare:** up to six industries or sub-sectors side by side on valuation, operating, capital structure, returns and LP-mark medians.
- **Benchmark a Deal:** load a CRM deal (or type terms) and see each metric's peer 25th / median / 75th, a range bar and a percentile rank. A percentile is shown only with 3 or more peers. Every deal page has a **Benchmark vs market** button.

The forms, lists, filters and export all come from one field spec in
`lib/market-intel-fields.ts`; add a field there (and to `prisma/schema.prisma`)
and it appears everywhere.

### Loading data

*Market Intel → Bulk Import* (admin) takes `.xlsx` / `.csv` files built from the
downloadable templates, one per dataset. Industry names must match the
taxonomy; rows that do not are skipped and listed. Fill **Citation** with the
document and page each figure came from.

### Dropbox link

Files live in Dropbox under `/Active Opps/Database`:

```
01 - Market Reports/<Bank>/<Primary Industry>/[<Secondary Industry>/]<Period> - <Title>.pdf
02 - Fund and LP Data/
03 - Direct and Co-Invest Deals/
04 - Macro and Market Data/
05 - Import Templates/
```

*Report library → Sync from Dropbox* (or `npm run market:sync`, or a scheduler
calling `GET /api/market-intel/sync` with `Authorization: Bearer $CRON_SECRET`)
indexes every file. Category, bank and industry come from the folder, and the
period (`Q3 2026`, `3Q26`, `Summer 2025`, `Sep 2025`) comes from the file name.
The sync only reads Dropbox. Set the `DROPBOX_*` variables from `.env.example`.

### Houlihan Lokey reports

`npm run market:hl` reads each series listed in `lib/hl-coverage.ts` on hl.com
and keeps the last five years of issues. Each one is filed to the matching
industry folder in Dropbox (add-only, existing files untouched) and indexed
with its hl.com link. `-- --dry` previews; `-- --discover` lists HL series not
yet mapped. hl.com sits behind bot protection. If it serves a challenge page,
the script stops and says so. In that case, download the PDFs in a browser,
drop them into the folders above, and sync.

## Local development

### Prerequisites

- Node.js 20+ (see `.node-version`)
- A PostgreSQL database (local install, Docker, or a hosted instance)

### Setup

```bash
npm install
cp .env.example .env
# edit .env: set DATABASE_URL to your local Postgres, and AUTH_SECRET
# (generate one with: openssl rand -base64 32)

npx prisma migrate dev   # creates the schema
npm run db:seed          # loads the firm's 13 seed deals + a default admin user
npm run dev              # http://localhost:3000
```

Default admin login after seeding (from `.env.example` — override with
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding a real environment):

```
Email:    admin@godwincap.com
Password: ChangeMe123!
```

**Change this password immediately after first login** (Settings → My
Account). The seed also creates one account per deal owner found in the
sample data (JB, BM, CH, JG) at `<initials>@godwincap.com` with the temporary
password `Welcome123!` — rename, re-point the email, and reset the password
for each real team member from Settings → Team (admin only), or delete and
recreate them.

## Deploying

### 1. Push to GitHub

```bash
git init   # if not already a repo
git add -A
git commit -m "Initial CRM build"
git branch -M main
git remote add origin https://github.com/<your-org>/<your-repo>.git
git push -u origin main
```

### 2. Deploy to Railway

1. **Create a project** on [Railway](https://railway.app) → "Deploy from GitHub repo" → select this repo.
2. **Add a PostgreSQL database**: in the project, click "New" → "Database" → "Add PostgreSQL". Railway provisions it and exposes `DATABASE_URL` on the Postgres service.
3. **Configure the web service's environment variables** (Settings → Variables on the app service):
   - `DATABASE_URL` → reference the Postgres plugin's connection string: `${{Postgres.DATABASE_URL}}`
   - `AUTH_SECRET` → a random string (`openssl rand -base64 32`)
   - `NEXTAUTH_URL` → your Railway-issued domain, e.g. `https://gc-crm-production.up.railway.app` (update after Railway assigns it, or set up a custom domain first)
   - `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` → only needed if you run the seed script in production
4. **Deploy.** Railway builds with Nixpacks (auto-detected Next.js app) using the `build` script in `package.json` (`prisma generate && next build`). On release, it runs the `railway:start` script (`prisma migrate deploy && next start`, see `railway.json`), which applies any pending migrations before the app starts — so schema changes ship safely on every deploy.
5. **Seed initial data (optional, one-time):** from the Railway service's shell (Settings → the "⋮" menu → "Shell", or `railway run` locally with the Railway CLI linked to the project):
   ```bash
   npm run db:seed
   ```
   Skip this if you'd rather start from an empty database and use the in-app **Excel import** (Settings → Data Import) to load your real pipeline instead.
6. Visit your Railway domain, log in with the admin account, and change the password immediately.

### Re-importing updated pipeline data

Once live, anyone with an Admin account can go to **Settings → Data Import**
and upload a new `.xlsx` export at any time. It matches existing deals by
Project Name + Company Name and updates them in place; anything new is
created. Owners are matched by initials against existing team accounts, so
add team members first if you want new owners recognized automatically.

## Notes & known limitations

- The bundled `xlsx` (SheetJS) package is pinned at the last npm-published
  build (0.18.5), which has known advisories for parsing **untrusted** files.
  The import feature is restricted to authenticated Admins uploading their
  own firm's spreadsheet, which limits exposure, but if you want to close
  this out fully, install SheetJS's patched build directly from their CDN
  (`https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz`) once you have
  network access to it.
- Primary/secondary industry options are defined in `lib/taxonomy.ts` rather
  than a database table — edit that file to add/rename industries.
- Deal stages, statuses, and deal types are Postgres enums (`prisma/schema.prisma`);
  changing them requires a migration.
