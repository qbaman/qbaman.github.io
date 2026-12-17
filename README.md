# qbaman.xyz

My personal website — socials, projects and minigames, live at [qbaman.xyz](https://qbaman.xyz).

- **Socials** — Instagram, X and GitHub
- **Projects** — [Location Lab](https://github.com/qbaman/location-lab), an iOS location changer
- **Minigames** — [snake, reaction, aim trainer and dino run](https://qbaman.xyz/games/)

Built as plain HTML/CSS/JavaScript and hosted with GitHub Pages.

## Leaderboard API

The score API is a Cloudflare Worker in `worker/src/index.js`, with scores and temporary rate-limit counters stored in Cloudflare KV. It runs on its `workers.dev` address, so deploying it does not require changing domain DNS or the GitHub Pages `CNAME`. Rate limiting uses an hourly hash of the client IP; raw IP addresses are not stored.

To redeploy the configured Worker:

1. Sign in with Wrangler: `npx wrangler login`.
2. Deploy: `npx wrangler deploy --config worker/wrangler.toml`.

For a fresh Cloudflare account, register its free `workers.dev` subdomain, create the KV namespace with `npx wrangler kv namespace create SCORES --config worker/wrangler.toml`, set the returned namespace ID as the `SCORES` binding in `worker/wrangler.toml`, and update the `API` URL in `leaderboard.js`. Keep `workers_dev = true`; do not add a custom domain.

The frontend only sends browser requests from `https://qbaman.xyz`; no account or contact information is requested or stored.
