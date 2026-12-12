# Jink Court

Play a single-player rooftop tennis rally in a WebGL 2 browser. Use a phone with motion and orientation sensors as your racket. No camera is required.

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

For optional [Cloudflare hosting](docs/cloudflare.md), replace the all-zero D1 database ID in `wrangler.jsonc` with your own before deployment. Recording is opt-in. Keep motion logs private.

## Dependencies

Three.js, qrcode, sirv and ws use the MIT license. Nunito uses the SIL Open Font License 1.1. See the installed packages for license terms and retain applicable notices when distributing builds.
