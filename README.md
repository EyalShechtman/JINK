# Jink Court

[![Court checks](https://github.com/EyalShechtman/JINK/actions/workflows/court.yml/badge.svg?branch=main)](https://github.com/EyalShechtman/JINK/actions/workflows/court.yml)

Play rooftop tennis and table tennis in a WebGL 2 browser. Use a phone with motion and orientation sensors as your racket. No camera is required.

## Run locally

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm test
npm run build
npm run remote
```

Open http://127.0.0.1:4174 on the computer to check the court. Stop the server before switching to Wi-Fi. The default loopback address only works on the computer. Vite dev and preview omit the phone relay.

## Play

Follow the [phone setup guide](docs/phone.md) to restart the relay on private Wi-Fi with HTTPS trusted by both devices. Open the HTTPS address on the computer, choose **Pair phone**, scan the QR code and allow motion access. Follow the practice prompts, then swing at the cue. Your player moves automatically.

### Two players

- **Same screen** — choose **Two players**, pick tennis or table tennis, then scan P1 and P2 with separate phones. Each player sees the court from behind their character. A private HTTPS relay on the same Wi-Fi works without an online match server.
- **Online** — choose **Two players → Online**, pick a sport and copy the invite link. Your friend opens it on another laptop within two minutes. Each player scans their own laptop’s QR code. Keep both game tabs visible. The invite admits one guest. To change sport or host, create a new match.
- **Solo table tennis** — choose **Table tennis** on the home screen and pair one phone to play the computer.

Complete the four practice steps on each phone. The countdown starts automatically. Serve and footwork are automatic. Swing when your side says **Swing!**. The first player to five points wins. Both players can swing to confirm a rematch. A lost phone connection pauses the match. Choose **New QR code** to pair that side again.

Online matches use the host laptop for simulation and scoring. The guest sends readiness, grip and swing data via a private WebSocket room. The host sends both court views as game state. Multiplayer has no motion recording. A lost laptop connection ends the room. Online play is intended for friends on a low-latency connection.

For optional [Cloudflare hosting](docs/cloudflare.md), replace the all-zero D1 database ID in `wrangler.jsonc` with your own before deployment. Recording is opt-in. Keep motion logs private.

## Dependencies

Three.js, qrcode, sirv and ws use the MIT license. Nunito uses the SIL Open Font License 1.1. See the installed packages for license terms and retain applicable notices when distributing builds.

## Shipping changes

Push a branch or open a pull request to run the [Court workflow](.github/workflows/court.yml). With [production configured](docs/cloudflare.md#github-actions), merging to main deploys the game after checks pass.
