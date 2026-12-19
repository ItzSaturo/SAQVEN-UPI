# YouPI on Cloudflare Containers

YouPI is deployed as a Cloudflare Worker that forwards requests to the existing YouPI Docker image. This is a Workers Container deployment, not a Cloudflare Pages-only deployment.

## Local validation

Docker Desktop must be running. From this directory run:

```bash
npm install
npx wrangler login
npx wrangler deploy
```

The first container deployment can take several minutes. The public Worker URL routes to the YouPI checkout portal on port 7000.

## Cloudflare Workers Builds

Create a Worker project connected to this repository, not a Pages project. Set the Workers Builds deploy command to:

```text
npx wrangler deploy
```

The Workers Builds root directory must contain `wrangler.jsonc` and `Dockerfile`.

## Secrets and runtime variables

Add YouPI's normal `.env` values as Worker/container environment variables through Cloudflare. Never commit `.env` or credentials. At minimum configure the production database choice, encryption key, JWT secret, admin token, public checkout URL, allowed origins and webhook settings described in `.env.example`.

## Persistence warning

Cloudflare Container disk is ephemeral by default. YouPI currently uses SQLite and observer state, so this deployment is suitable for controlled testing until persistent storage is designed and verified. Do not accept real customer payments until database recovery, webhook replay, backups and account compliance are tested.
