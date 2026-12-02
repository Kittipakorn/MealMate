# MealMate

An AI-powered nutrition companion for the household. Talk to it in LINE — photos,
natural language, casual questions — and use the web dashboard to see the bigger
picture: nutrition, goals, weight, and trends.

Self-hosted on an Apple Mac mini with Docker Compose, PostgreSQL, and a Cloudflare
Tunnel. Thai-first interface and Thai-first bot voice.

> **Status: Phases 1–6 complete, now TypeScript-only.**
> The app is a single Next.js full-stack service: dashboard, REST API, and LINE
> webhook share one origin. The DeepSeek `deepseek-flash` agent logs food from
> Thai text and photos, and manages goals and weight.

---

## Stack

Next.js 16 (App Router + Route Handlers) · React 19 · TypeScript · Tailwind CSS 4 ·
Drizzle ORM · PostgreSQL 16 · PGlite for local dev · `jose` sessions ·
`@line/bot-sdk` · `sharp` for photo downscaling · Vitest.

There is no Python service and no separate API container.

## What works today

- One Next.js service serving the dashboard, `/api/v1`, and the LINE webhook.
- PostgreSQL schema managed by Drizzle: users, goals, food logs, weight logs,
  conversations, messages, processed events (UUID keys, timezone-aware
  timestamps, soft delete on food logs, audit columns).
- Generated SQL migration, exercised against an in-memory PostgreSQL (PGlite)
  by the test suite.
- Dashboard passcode login with a signed, expiring HttpOnly JWT cookie.
- LINE webhook with signature verification and transaction-level deduplication
  (`processed_events.event_id` unique index).
- Users and conversations created on first contact; LINE display names fetched.
- Text and image messages persisted; replies sent through the Reply API.
- DeepSeek agent (text + vision) with tool calling: logs food from Thai text,
  reads food photos and nutrition labels with `deepseek-flash`, looks up packaged
  products by name or barcode with DeepSeek Search, edits or soft-deletes entries
  after confirmation, sets versioned goals, records weight, and answers
  daily-summary questions in Thai.
- Food images downloaded, format-sniffed, and stored under
  `storage/food-images/<user>/`; retention command included.
- Dashboard: overview with today's totals and a 7-day chart, food-log CRUD with
  range and member filters, versioned goals, weight entry with a 30-day chart,
  and insights (averages, macro split, top foods, weight trend).
- Docker Compose: app, PostgreSQL (data bind-mounted to the host), and backup;
  cloudflared runs on the host and points at the published loopback port.
- Nightly `pg_dump` with verification, retention, and documented restore.
- 67 Vitest tests covering auth, webhook parsing, dedupe, storage, the LINE
  handler, the allowlist, image analysis and downscaling, LINE text formatting,
  Flex cards, DeepSeek Search, and the AI agent/tools against a real
  Postgres-compatible engine.

## What is deliberately not built yet

- Sticker/location/postback handling. Those get a short "not supported" reply.
- HEIC photos are stored but not sent to the vision model; the bot asks for
  JPG/PNG instead.
- Phase 7 operations: uptime monitoring, image backup automation, LINE Login.

---

## Architecture

```
                Internet
                   |
           Cloudflare Tunnel
                   |
             Mac mini host
                   |
             Docker network
                   |
        +----------------------+
        |  Next.js container   |
        |  dashboard + /api/v1 |
        |  LINE webhook        |
        +----------+-----------+
                   |
          +--------+---------+
          |                  |
     Drizzle ORM      local storage
          |            (bind mount)
     PostgreSQL
   (bind-mounted data)
```

The browser only talks to the Next.js origin (relative `/api/...` calls), so
there is no CORS and no separate public API hostname.

## Repository layout

```
src/
  app/                 App Router pages, login, API routes, server actions
  components/          layout, UI primitives, charts, login form
  lib/                 date/Bangkok helpers, formatters, labels, auth helpers
  server/
    ai/                DeepSeek provider, agent loop, validated tools
    auth/              session JWT, rate limiter
    db/                Drizzle schema + client (pg / PGlite)
    line/              SDK client, webhook parsing, event handler, Thai copy
    storage/           image save/detect/resolve
    food-logs.ts       food CRUD, totals, daily series, top foods
    goals.ts           versioned goals
    weight.ts          weight entries and trends
    reports.ts         overview and insights aggregations
  instrumentation.ts   startup config validation + storage dir
drizzle/               generated SQL migrations (committed)
scripts/               migrate, prune-images, deploy-docker, host runs
tests/                 Vitest suite (PGlite)
infrastructure/        compose, backup, cloudflared example
data/                  host-side runtime data (git-ignored)
storage/               host-side food images (git-ignored)
```

---

## Run locally without Docker

Local development uses **PGlite**, an embedded PostgreSQL (WASM) stored in
`data/pglite`. No database server, no Python, no Docker.

```bash
npm install
make dev
```

Open <http://localhost:3010> and sign in with `dev-passcode-123`.

`make dev` sets dev values (port 3010, passcode, session secret) inline; they are
never read from `.env`. Override with `make dev DEV_PORT=3020` etc.

Data created in dev lives on the host at `data/pglite`; uploaded images go to
`storage/food-images`. Both are git-ignored.

Requirements: Node 20.9+ (Node 22 LTS recommended).

LINE credentials are not required to browse the dashboard. Without them the
webhook answers `503`; everything else works.

Prefer a real PostgreSQL locally? Set `DATABASE_URL` to a
`postgresql://...` URL and run `npm run db:migrate` before `npm run dev`.

## Run with Docker (production)

```bash
cp .env.example .env
openssl rand -hex 32        # SESSION_SECRET
openssl rand -base64 24     # DASHBOARD_PASSCODE
```

Fill in `.env`. It has three database passwords on purpose:
`POSTGRES_PASSWORD` (superuser, used only inside the DB/backup containers),
`MIGRATION_DB_PASSWORD` (schema changes), and `APP_DB_PASSWORD` (runtime role
limited to SELECT/INSERT/UPDATE). Keep the matching values inside
`MIGRATION_DATABASE_URL`, `DATABASE_URL`, and `APP_DB_PASSWORD`. Also set
`DASHBOARD_PASSCODE`, `SESSION_SECRET`, and the LINE credentials. Then:

```bash
make up            # app + postgres + backup
make ps            # container health
make logs          # follow logs
```

The app applies migrations on start, then serves on host port
`MEALMATE_APP_PORT` (default **8899**). PostgreSQL publishes no port.

Persistent data lives on the host:

| Path | Contents |
| --- | --- |
| `data/postgres/` | PostgreSQL data directory (bind mount) |
| `storage/food-images/` | uploaded food images (bind mount at `/data/food-images`) |
| `infrastructure/backups/` | daily dumps (or `BACKUP_DIR`, e.g. an SSD) |

## Run on the host without Docker

If Docker is not running on the Mac, run PostgreSQL and Next.js directly. The
`.env` file stays the same; `run-host.sh` swaps the database hosts to
`127.0.0.1` for you.

```bash
brew install postgresql@16
brew services start postgresql@16

npm ci
make host-init     # creates the database and the two least-privilege roles
make host-start    # builds, migrates, then serves on 127.0.0.1:8899
```

Open <http://127.0.0.1:8899/login>.

Homebrew's PostgreSQL superuser is your macOS account, so the default admin URL
is `postgresql:///postgres`. If yours differs, set `POSTGRES_ADMIN_URL` in
`.env` before `make host-init`.

Keep it running after logout/reboot with launchd:

```bash
mkdir -p ~/Library/LaunchAgents ~/Library/Logs
cp infrastructure/launchd/com.mealmate.app.plist ~/Library/LaunchAgents/
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.mealmate.app.plist
```

Logs: `~/Library/Logs/mealmate.log`. After code changes, run `npm run build`
again (or restart the agent); `run-host.sh` always applies migrations first.

Daily backups without Docker (add to `crontab -e`):

```
15 3 * * * /Users/kittipakorn/Web/MealMate/scripts/backup-host.sh >> /tmp/mealmate-backup.log 2>&1
```

Set `BACKUP_DIR_HOST` to the SSD path (defaults to `./backups`).

## Deploy from GitHub to another machine

The repository contains code, migrations, and templates only. It does **not**
contain `.env`, the database, food images, or backups — move those separately.

First push (private repo recommended):

```bash
git config user.name  "kittipakorn"
git config user.email "you@example.com"      # the email on your GitHub account
git commit -m "MealMate: TypeScript stack, LINE bot, dashboard (phases 1-2)"

# with the GitHub CLI
gh repo create mealmate --private --source=. --push

# or manually: create an empty repo, then
git remote add origin git@github.com:<user>/mealmate.git
git push -u origin main
```

On the host machine:

```bash
git clone git@github.com:<user>/mealmate.git
cd mealmate

# Copy .env from the first machine over a secure channel (AirDrop, 1Password,
# scp). Never commit it and never paste it into an issue.
make deploy
```

`make deploy` mirrors the beyondlab-ai deploy script: it pulls the current
branch, rebuilds the image, starts the stack, and waits until the app container
reports `healthy`. On failure it prints the last 100 log lines instead of
leaving you with a half-started stack.

Moving existing data to the host:

1. On the old machine: `make backup` (or `scripts/backup-host.sh`), then copy the
   `.dump` file and `storage/food-images/` to the new machine.
2. On the host, restore the dump with the command in
   [Backups, restore, image retention](#backups-restore-image-retention) and copy
   the images into `storage/food-images/`.
3. Check `MEALMATE_UID` / `MEALMATE_GID` against `id -u` / `id -g`, and that
   `MEALMATE_APP_PORT` is free.
4. Point the Cloudflare tunnel hostname at `http://localhost:8899` on the new
   machine; the LINE webhook URL does not change.

After pulling updates later: `make deploy`. It refuses to pull when tracked
files have local changes; use `make deploy ARGS=--skip-pull` to rebuild the
current checkout.

## Hosting pattern (Docker + Cloudflare Tunnel)

Same pattern as the other Mac mini projects: Compose publishes one host port,
cloudflared makes an outbound connection, and no router port is opened. The app
binds to `127.0.0.1` by default (`MEALMATE_BIND`), so it is not reachable from
the LAN even without the tunnel.

```
Browser ──HTTPS──▶ Cloudflare edge ──tunnel──▶ cloudflared
                                                  │
                                   http://localhost:8899 → app :3000
```

One hostname covers the dashboard, API, and webhook.

### Central cloudflared (host or existing container)

Like beyondlab-ai, the tunnel is managed on the host and shared by the projects
on the Mac mini; Compose does not run cloudflared.

| Hostname | cloudflared on the Mac | cloudflared in Docker |
| --- | --- | --- |
| `mealmate.kittipakorn.com` | `http://localhost:8899` | `http://host.docker.internal:8899` |

Add a public hostname to the existing tunnel (the one already serving
`api.kittipakorn.com`):

1. Cloudflare Zero Trust → **Networks → Tunnels** → open that tunnel →
   **Public hostname → Add a public hostname**.
2. Subdomain `mealmate`, domain `kittipakorn.com` (or your own domain).
3. Service type **HTTP**, URL `localhost:8899` when cloudflared runs on the Mac.
   If cloudflared runs in a container, use `host.docker.internal:8899` and set
   `MEALMATE_BIND=0.0.0.0` in `.env`.
4. Save. Cloudflare creates the DNS record; check
   `curl https://mealmate.kittipakorn.com/api/v1/health`.
5. Register `https://mealmate.kittipakorn.com/webhook` in the LINE console.

Nothing is published on the router. With the default `MEALMATE_BIND=127.0.0.1`,
a central cloudflared running in another container may not reach the port, so
either run cloudflared on the host or change the bind as above.

A named-tunnel example is at `infrastructure/cloudflared/config.example.yml`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime DB URL using `APP_DB_USER` (DML only); `pglite://./data/pglite` in dev. |
| `MIGRATION_DATABASE_URL` | Migrator URL used by the entrypoint, then unset. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Superuser inside the DB container only. |
| `MIGRATION_DB_USER` / `MIGRATION_DB_PASSWORD` | DDL-only role created on first boot. |
| `APP_DB_USER` / `APP_DB_PASSWORD` | Runtime role: SELECT/INSERT/UPDATE only. |
| `MEALMATE_BIND` | Host bind address, default `127.0.0.1`. |
| `MEALMATE_UID` / `MEALMATE_GID` | Container user, default `501:20` (macOS user owning the image folder). |
| `DASHBOARD_PASSCODE` | Household passcode (12+ characters in production). |
| `SESSION_SECRET` | Signs session JWTs (32+ characters). |
| `SESSION_TTL_HOURS` | Session lifetime, default 720 hours. |
| `LINE_CHANNEL_ACCESS_TOKEN` | Reply/push API credential. |
| `LINE_CHANNEL_SECRET` | Verifies `X-Line-Signature`. |
| `LINE_ALLOWED_USER_IDS` | Comma-separated LINE user ids allowed to use the bot; empty disables the allowlist. |
| `DEEPSEEK_API_KEY` | Enables the AI agent; empty keeps static replies. |
| `DEEPSEEK_BASE_URL` | OpenAI-compatible endpoint, default `https://api.deepseek.com`. |
| `DEEPSEEK_MODEL` | Text agent model, default `deepseek-flash`. |
| `VISION_MODEL` | Multimodal model for food photos, default `deepseek-flash`; falls back to `DEEPSEEK_MODEL` if the provider rejects the model id. |
| `AI_TIMEOUT_MS` | Per-request timeout for the text agent and DeepSeek Search, default 25000. |
| `VISION_TIMEOUT_MS` | Per-request timeout for photo analysis, default 45000. |
| `STORAGE_DIR` | Image root. Compose fixes it at `/data`; only relevant outside Docker. |
| `IMAGE_RETENTION_DAYS` | Default window for `make prune`. |
| `MAX_UPLOAD_BYTES` | Image size limit (10 MB default). |
| `MEALMATE_APP_PORT` | Host port for the single app (default 8899). |
| `BACKUP_DIR` | Dump destination; relative paths resolve under `infrastructure/`. |
| `BACKUP_RETENTION_DAYS` | How many daily dumps to keep. |

Production startup fails fast if the passcode, session secret, or database URL
is missing or invalid. Missing LINE credentials only log a warning; the webhook
answers `503` until they are set.

## Database and migrations

- Schema: `src/server/db/schema.ts`.
- After editing the schema: `make db-generate` (or `npm run db:generate`) and
  commit the new files under `drizzle/`.
- Production: `entrypoint.sh` runs `node scripts/migrate.mjs` before `next start`.
- Local dev: migrations are applied automatically when PGlite first connects.
- `make migrate` applies pending migrations inside the running container.

Never edit a migration that has already been applied to production.

## LINE setup

1. Create a **Messaging API** channel in the LINE Developers Console.
2. Put the channel secret and long-lived access token into `.env`.
3. Lock the bot to your own LINE account. Find your LINE user id from the
   database, then add it to `.env`:

   ```bash
   docker compose -f infrastructure/docker-compose.yml --env-file .env exec postgres \
     sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
       -c "select line_user_id, display_name from users;"'
   ```

   ```env
   LINE_ALLOWED_USER_IDS=U1234567890abcdef...
   ```

   Separate multiple ids with commas. When this is set, the webhook drops every
   1:1 message from other users and every group/room event. Leave it empty only
   for a first test; startup logs a warning when it is empty.
4. Set the webhook URL to `https://mealmate.<domain>/webhook` (the versioned
   alias `/api/v1/line/webhook` also works).
5. Enable **Use webhook**; disable LINE's auto-reply and greeting messages.
6. Click **Verify** — LINE sends an empty event list and the endpoint returns 200.
7. Add the bot as a friend and send a text message or a photo.

Signatures are checked against the raw body. A duplicate `webhookEventId` is a
no-op because the claim is inserted in the same transaction as the handled
writes; if handling throws, everything rolls back and a genuine retry works.

## AI assistant (DeepSeek)

The bot uses DeepSeek's OpenAI-compatible chat-completions API with tool calling
and multimodal input. Configure it in `.env`:

```env
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
VISION_MODEL=deepseek-flash
AI_TIMEOUT_MS=25000
```

`deepseek-flash` (V4.1-Flash) accepts `image_url` parts, so the same key powers
text and photo analysis. If the provider rejects `VISION_MODEL` with a 400/404/422
(model renamed or unavailable), the bot retries the same photo once with
`DEEPSEEK_MODEL`; timeouts are not retried, so a slow request is never doubled.
The startup log and `/api/v1/health` show which model ids are active, which makes
a stale image or wrong `.env` visible without reading through replies.

Leave `DEEPSEEK_API_KEY` empty to keep the bot on static replies; the dashboard
shows a small setup notice and nothing else changes. In Docker these variables
are passed through by `infrastructure/docker-compose.yml`.

Tools the agent can call: `search_food_logs`, `log_food`, `update_food_log`,
`delete_food_log`, `set_goal`, `log_weight`, `get_daily_summary`,
`get_weight_history`, and `lookup_product_nutrition`. Every tool is scoped to
the LINE user who sent the message; ids and user ids from the model are
validated with Zod and ownership checks. Deletes are soft deletes, and the
system prompt requires the bot to search and ask for confirmation before calling
`delete_food_log`.

Packaged products: when the user names a brand/product or sends a barcode, the
agent calls `lookup_product_nutrition`, which uses DeepSeek's standalone Search
API (`POST /v1/tools/search`) with the same `DEEPSEEK_API_KEY` — no extra
provider, key, or env. Results carry titles, URLs, summaries, and page excerpts;
the model extracts per-serving or per-100g values, scales them to the portion,
cites the source briefly, and estimates with low confidence when nothing useful
is found. Standalone search requests are billed by DeepSeek per request, on top
of token usage.

Photos: the webhook downloads and stores the image, sniffs its real format, and
sends JPEG/PNG/WebP as a base64 data URL to `VISION_MODEL`. Before the request,
`sharp` rotates and downscales the copy to at most 1600 px and re-encodes it as a
small JPEG, so multi-megabyte phone photos still keep label text readable while
not timing out; the original file on disk is untouched. The prompt tells the
model to read the ingredient list (ส่วนประกอบ) and additives before trusting the
front label — for example, chicken 67% plus INS 451/450/316/250 means a sausage,
not a sauce — and to include a short `basis` with its evidence. That basis is
shown in the Flex card and text reply. If the nutrition table is covered, the
model must say so and use low confidence. LINE downloads have a 45-second cap,
and an unreadable image over 6 MB gets a polite fallback instead of a stalled
job. The model returns up to five items with estimated calories and macros; the
bot saves them as food logs (linked to the stored image) and replies with a
per-item and total summary. HEIC photos are stored but not analyzed; the bot asks
for JPG/PNG.
Estimates are marked with a confidence level and can be corrected through the
normal chat tools or the dashboard. Successful photo analyses reply as a LINE
Flex card (item list, macros, total calories, and a “ดูสรุปวันนี้” button) with a
plain-text fallback if Flex delivery fails.

If a photo reply says it could not analyze the image, the reason is in the
container logs — the model id is included in every provider error, and a prose
reply is logged before one JSON retry:

```bash
docker logs mealmate-app-1 --tail=100 | grep -E '\[vision\]|\[ai\]|\[mealmate\]'
curl -s https://mealmate.kittipakorn.com/api/v1/health
```

`/api/v1/health` reports the running `version` and the active `textModel` /
`visionModel`, so you can tell a stale image from a wrong `.env` immediately.
After editing `.env`, run `make deploy` (or `make restart`); `docker compose up`
does not reload changed environment variables into a running container.

“สรุปวันนี้”, “สรุปการกินวันนี้”, and similar fixed phrases skip the model and
render a summary Flex card directly from the database (calories vs goal, macro
targets, today's entries, and a button to open the food log). This also works
when `DEEPSEEK_API_KEY` is not configured.

Limits: the agent loads the last 16 messages, runs at most 4 tool rounds, uses a
25-second text timeout (45 seconds for photos), and caps replies at 4,500
characters. Replies are flattened for LINE: markdown tables become one bullet
per row, bold/heading markers are removed, and blank lines are kept between
sections. Failures fall back to a short Thai apology and never fabricate a saved
entry.

Text and food photos are sent to DeepSeek's API for inference. Product names and
barcodes are sent to DeepSeek Search when the lookup tool is used. Other dashboard
data stays on the host.

## Security model

Design goal: if the public web app is compromised, the attacker gets MealMate's
own data — not the Mac, other projects, or the PostgreSQL files.

**Containers**

- The app runs as uid 1001 with a read-only root filesystem; only `/tmp` and
  Next's cache are tmpfs. The single writable host path is
  `storage/food-images`.
- All capabilities dropped, `no-new-privileges`, PID and memory limits, no
  Docker socket, no host home, and no mount of the database directory.
- PostgreSQL has its own container, a read-only rootfs, a bind-mounted data
  directory, and no published port. The app reaches it only over the internal
  Docker network.

**Database least privilege**

- Three roles: superuser (`POSTGRES_USER`, only inside postgres/backup),
  migrator (`MIGRATION_DB_USER`, DDL but not superuser), and app
  (`APP_DB_USER`, SELECT/INSERT/UPDATE only — no DELETE, no DDL).
- The running app uses the DML-only role. `MIGRATION_DATABASE_URL` is used by
  the entrypoint and unset before Next.js starts.
- SQL injection cannot drop tables, read server files, or become superuser; the
  blast radius is MealMate rows.

**HTTP surface**

- LINE allowlist: with `LINE_ALLOWED_USER_IDS` set, the webhook ignores every
  message from other users and all group/room events. Entries are still scoped
  per LINE user for the AI tools.
- LINE signature verification, duplicate-event protection, 1 MB webhook cap,
  120 requests/min per IP. Login is JSON-only, 4 KB max, 5 attempts per 5 min.
- Session JWT in an HttpOnly, SameSite=Lax, Secure cookie; passcode checked with
  SHA-256 and constant-time comparison.
- CSP, HSTS, `nosniff`, frame denial, referrer/permissions policy, `noindex`,
  and `no-store` on API and dashboard responses.
- Image paths are contained, formats are sniffed from magic bytes, and size is
  capped before writing.

**Cloudflare (configure at the edge)**

- Put Cloudflare Access in front of the dashboard/API with a bypass policy for
  `/webhook` (LINE cannot authenticate through Access).
- Enable WAF managed rules and rate limiting for `/webhook` and
  `/api/auth/login`.
- SSL mode **Full (strict)**. Never forward host port 8899 on the router.

**Residual risk if the app is compromised**

- It can read its own environment: LINE token, session secret, app DB password.
  Rotate those if you suspect a breach (`SESSION_SECRET` rotation logs everyone
  out).
- It can read/alter MealMate rows and images and send messages as the bot.
- It can make outbound HTTPS requests (needed for the LINE API). Egress
  allowlisting is not configured; add an egress proxy if that matters.
- It cannot execute on the macOS host, reach other containers, read the Postgres
  data directory, or use Docker.

**Host hygiene**

- Keep Docker Desktop and macOS updated; enable FileVault and the firewall.
- Never mount `/var/run/docker.sock` into a container.
- Keep backups on the external SSD and test a restore occasionally.
- If a database volume predates these roles, recreate it or run
  `infrastructure/postgres/init-app-role.sh` manually once.
- If PostgreSQL logs `permission denied` on first boot, fix the bind mount once:
  `sudo chown -R 999:999 data/postgres` (the uid inside the postgres image).

Known trade-offs: one shared household passcode and an in-process rate limiter.
Move to LINE Login or a shared store if the app grows beyond one household.

## Backups, restore, image retention

The `backup` container runs `pg_dump` daily at 03:15 container time, verifies
the dump with `pg_restore --list`, and prunes files older than
`BACKUP_RETENTION_DAYS`.

```bash
make backup
ls infrastructure/backups
make restore f=/backups/mealmate-20261201-0315.dump
make prune            # delete food images older than IMAGE_RETENTION_DAYS
```

Restore onto a fresh machine:

```bash
docker compose -f infrastructure/docker-compose.yml --env-file .env up -d postgres
docker compose -f infrastructure/docker-compose.yml --env-file .env up -d backup
docker compose -f infrastructure/docker-compose.yml --env-file .env \
  exec -T backup pg_restore --clean --if-exists --no-owner \
  --host postgres --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  /backups/mealmate-YYYYmmdd-HHMM.dump
docker compose -f infrastructure/docker-compose.yml --env-file .env up -d app
```

Images are not inside PostgreSQL. Back up `storage/food-images` separately
(Time Machine or `rsync` to the SSD); a database restore alone will not bring
images back.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | public | DB-backed health check (503 when degraded) plus AI model ids. |
| `POST` | `/webhook` | LINE signature | Receive LINE events (register this URL in LINE). |
| `POST` | `/api/v1/line/webhook` | LINE signature | Versioned alias of `/webhook`. |
| `POST` | `/api/auth/login` | public | Exchange the passcode for a session cookie. |
| `POST` | `/api/auth/logout` | public | Clear the session cookie. |
| `GET` | `/api/v1/auth/session` | session | Validate the current session. |
| `GET` | `/api/v1/users` | session | Linked LINE accounts. |

## Testing

```bash
npm test             # Vitest, includes a real PostgreSQL-compatible DB (PGlite)
npm run typecheck    # tsc --noEmit
npm run build        # production build
```

The database tests apply the same `drizzle/` migrations production uses, so the
migration is verified on every run.

## Roadmap

- **Phase 3 — AI agent. ✅** DeepSeek chat + tool calling, Thai prompt, conversation
  context, validated tool arguments, confirmation before deletes.
- **Phase 4 — Food management. ✅** Food log CRUD, nutrition aggregation, natural
  language create/update/delete.
- **Phase 5 — Goals and weight. ✅** Versioned goals, weight tracking, summaries.
- **Phase 6 — Dashboard data. ✅** Overview, food log, goals, weight, and insights
  with dependency-free SVG charts.
- **Phase 7 — Production hardening.** Monitoring, image backup automation, and
  optional LINE Login.

Photo analysis now ships with `deepseek-flash`; swap `VISION_MODEL` if the model
id changes.
