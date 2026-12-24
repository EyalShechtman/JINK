# Deploy Jink Court to Cloudflare Workers

Use this setup to play from a public HTTPS address. The laptop and phone can be on different networks. For a private Wi-Fi game, use the [local relay](phone.md).

[Play the live game](https://jink-court.eyal-shechtman.workers.dev/) · [View releases](https://github.com/EyalShechtman/JINK/actions/workflows/court.yml)

Production releases for EyalShechtman/JINK go through GitHub Actions on main. See [routine releases](#routine-releases). The provisioning instructions below are for a new deployment.

## Check locally

Use Node 24 and npm from the repository root. The lockfile pins Wrangler 4.173.1.

```sh
npm ci
npm test
npm run build
npx wrangler deploy --dry-run
npx wrangler d1 execute jink-court-replays --local --file=cloudflare/replays.sql
npx wrangler d1 execute jink-court-replays --local --file=cloudflare/plays.sql
```

Check the dry run for the `COURTS` Durable Object, `ASSETS`, `REPLAYS` (D1) and the `ARCHIVES`, `UPLOADS`, `JOINS` and `PLAYS` rate limiters. The last two commands initialize the local tables. If using a custom `--persist-to` directory, pass it to both schema setup and Wrangler dev. Run `npm run cf:dev` to serve the Worker and built assets. Open the printed URL on the laptop and choose **Pair phone**. A localhost QR code points back to the scanning device. For a two-device check, use the deployed HTTPS URL below.

## Provision a new deployment

1. Use a Cloudflare account with Workers, Durable Objects and D1 access and a configured workers.dev subdomain. Run `npx wrangler login` and verify the target account with `npx wrangler whoami`. If you have multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` to the intended account ID.
2. Run `npx wrangler d1 list` and check that the `REPLAYS` binding in [wrangler.jsonc](../wrangler.jsonc) matches the ID of `jink-court-replays` in that account. If the database is absent, run `npx wrangler d1 create jink-court-replays` and set the binding's `database_id` to the returned ID.
3. Initialize the remote database with `npx wrangler d1 execute jink-court-replays --remote --file=cloudflare/replays.sql`, then again with `--file=cloudflare/plays.sql`. The [schema](../cloudflare/replays.sql) creates missing session and part tables and a start-time index. The separate `Court` SQLite migration only provisions the Durable Object. Keep its initial tag and append new tags for future [class migrations](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
4. Configure [GitHub Actions](#github-actions) for the new environment and run the workflow on main. Use the stable HTTPS URL for play.
5. Open the root URL on the laptop. Select **Pair phone**, scan within two minutes and tap **Enable motion** in the phone browser. Allow motion and orientation. Follow the grip cues and verify both practice swings. Enter Motion Lab, check that readings follow the phone, then exit and verify that calibration restarts. Disconnect and pair again with a fresh code.

## Routing and privacy

Online matches use a separate `/match` WebSocket room. The host shares a single-use link with the invitation token in the URL fragment. The guest has two minutes to join. The host runs the simulation and sends the score, timing and both player views as game state. The guest sends controller inputs and readiness. Closing either laptop session ends the room. Matches expire after two hours. Same-screen games use two independent phone pairings and no match socket. Multiplayer recording is disabled.

The laptop connects to `/racket`. Each pairing gets one SQLite-backed Durable Object. The QR link carries the 80-character token in the fragment of `/controller.html`. The phone clears the fragment, connects to `/racket?room=<first 32 hex characters>` and sends the full token in its WebSocket join message. Keep the QR code private. The remaining 48 characters are secret. The local relay uses a standalone 48-character token and both devices connect to `/racket`.

Keep both devices on the same origin as the relay. A 403 during upgrade can indicate a mismatched Origin. If motion is unavailable, check HTTPS and browser permissions. The [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) allow same-origin motion sensors.

The Worker relays coaching and swings, plus live sensor readings during Motion Lab. If a release interrupts pairing, reload the laptop and scan a new code.

## Recording and logs

Recording is off by default. Add `?record=1` to the laptop URL for a laptop-only log or `?record=cloud` for automatic private uploads. The QR link carries the mode. The phone must choose **Enable motion with recording** and both devices must request the same mode. Declining still pairs for play. Motion Lab samples are excluded. If the Worker cannot create a cloud archive, the pair connects with recording off.

For cloud recording, only the laptop receives the session UUID and upload token. D1 stores a hash of the token. The laptop sends same-origin `POST /replay` requests with bearer authorization, `X-Session`, a zero-based `X-Part` and an uncompressed `application/x-ndjson` body of up to 60,000 bytes. The Worker validates each batch and stores it gzip-compressed. There is no public read route. The hourly cleanup deletes sessions older than seven days along with their parts. See [private replay retrieval](phone.md#retrieve-a-private-replay) for Wrangler access, export and replay checks.

## Play stats

When an arcade game finishes or the player leaves it, the page sends one same-origin `POST /play` with the game, mode (`arcade` or `night`), players, phone or keyboard, seconds played, whether it finished and the score. The Worker validates each field and adds only the UTC day. Lines hold no names, room codes, addresses or shared IDs, and the hourly cleanup deletes them after 90 days. The page sends nothing when the home page switch is off, the browser sends Do Not Track or Global Privacy Control, or the run is automated or uses `?harness` or `?capture`. Add `?stats` on localhost to include such a run. Court matches are not counted.

Workers Logs are enabled for aggregate replay counts, cleanup totals and fixed failure or rate-limit messages. Keep invocation logs and traces disabled. Keep URLs, QR links, tokens, headers and motion payloads out of logs.

## GitHub Actions

Court tests pushes and pull requests with Node 24, builds the game, runs a Wrangler dry run and exercises gameplay against a disposable local database.

### One-time production setup

1. Set up the Cloudflare account and database as described above. Keep the all-zero D1 placeholder in Git.
2. Create a GitHub environment named **production** and allow deployments only from the branch **main**. Add environment secrets **CLOUDFLARE_ACCOUNT_ID**, **D1_DATABASE_ID** and **CLOUDFLARE_API_TOKEN**. Use an [account-scoped Workers token](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/). Set the environment variable **COURT_URL** to the HTTPS origin without a trailing slash.
3. Set the repository Actions variable **CLOUDFLARE_DEPLOY_ENABLED** to **true**. Run **Actions → Court → Run workflow** on main to verify the first deployment.

### Routine releases

Merge a reviewed change to main or push directly to it. A passing check on the current commit triggers a production build, injects the database ID into a temporary config and publishes the Worker and assets together. The final step checks the live HTML and exercises pairing and gameplay. A failed live check needs attention because the release has already been published.

To pause future deployments while keeping checks active, set **CLOUDFLARE_DEPLOY_ENABLED** to **false**. To restore a previous build, revert the change on main and let the workflow deploy the revert. Apply any new database migrations separately before releasing code that requires them.
