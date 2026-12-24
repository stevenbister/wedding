# rsvp-digest

Cloudflare Worker that emails a weekly digest of the RSVP results.

## Setup

1. Install dependencies from the repo root: `pnpm install`
2. Generate Worker types: `pnpm --filter rsvp-digest gen`
3. Apply migrations to this app's local D1 database:
   `pnpm --filter rsvp-digest db:migrate:local`
   (optionally seed it with `pnpm --filter rsvp-digest db:seed`)
4. Copy `.dev.vars.example` to `.dev.vars` and set:
   - `DIGEST_TO` — the verified email address that receives the digest
   - `DIGEST_FROM` — the sender address (must be on a domain with Cloudflare Email Routing enabled)

Local D1 state lives under `apps/rsvp-digest/.wrangler/state`, so it is separate from the web app's local D1 database even though both use the same remote `wedding` database in production.

## Development

```sh
pnpm --filter rsvp-digest dev -- --test-scheduled
```

Trigger the scheduled handler locally:

```sh
curl "http://localhost:8787/__scheduled?cron=30+7+*+*+FRI"
```

## Deploy

Set the production values as secrets, then deploy:

```sh
pnpm --filter rsvp-digest exec wrangler secret put DIGEST_TO
pnpm --filter rsvp-digest exec wrangler secret put DIGEST_FROM
pnpm --filter rsvp-digest deploy
```
