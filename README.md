# Jink Court

[![Court checks](https://github.com/EyalShechtman/JINK/actions/workflows/court.yml/badge.svg?branch=main)](https://github.com/EyalShechtman/JINK/actions/workflows/court.yml)

**[Play JINK Court](https://jink-court.eyal-shechtman.workers.dev/)** · Open on a laptop, then use your phone as the racket. No app or camera required.

| Mode | Tennis | Table tennis | What you need |
|---|---|---|---|
| Solo | [Rally challenge](https://jink-court.eyal-shechtman.workers.dev/?play=rally) | [Play the computer](https://jink-court.eyal-shechtman.workers.dev/?play=solo&sport=table) | One laptop and one phone |
| Same screen | [Play tennis](https://jink-court.eyal-shechtman.workers.dev/?play=local&sport=tennis) | [Play table tennis](https://jink-court.eyal-shechtman.workers.dev/?play=local&sport=table) | One laptop and two phones |
| Online | [Host tennis](https://jink-court.eyal-shechtman.workers.dev/?play=online&sport=tennis) | [Host table tennis](https://jink-court.eyal-shechtman.workers.dev/?play=online&sport=table) | One laptop and one phone per player |

## Start a game

1. **Pick a mode on your laptop.** Choose **Tennis** or **Table tennis** for solo play. Select **Play with friends** to choose a sport and play on the same screen or online. On a shared screen, each player scans their own QR code. Online, choose **Copy invite link** and send that private link to your friend. They open it on their laptop within two minutes. Each player scans the code on their own screen.
2. **Pair your phone.** Choose your hand, tap **Enable motion** and allow sensor access. Face the laptop and hold the phone upright with the screen facing you. When prompted, lower the top edge toward the laptop with the glass facing left.
3. **Practice a forehand and a backhand.** Leave enough room for short swings. Return to the ready position between strokes. See the [grip guide](docs/phone.md#practice-and-play) for left- and right-handed controls.
4. **Watch your side of the court.** In solo tennis, swing once to start or retry. Other matches start with a countdown after practice. Serving and footwork are automatic. Swing when your side says **Swing!**. First to five points wins. Swing again to vote for a rematch.

## Playing with a friend

Both modes show the two players side by side, each looking down the court from their own end. Keep both game tabs visible online. If a phone drops, choose **New QR code** on that side to reconnect. If a laptop leaves, create a fresh room.

For the shortest input path, use **Same screen**. The live site still uses the internet for pairing. To play on private Wi-Fi without the public service, follow the [local HTTPS setup](docs/phone.md#local-check).

Online matches use the host laptop for simulation and scoring. The guest sends readiness, grip and swing data via a private WebSocket room. The host sends both court views as game state. Multiplayer has no motion recording. A lost laptop connection ends the room. Online play is intended for friends on a low-latency connection.

## Run locally

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm test
npm run build
npm run remote
```

Open http://127.0.0.1:4174 on the computer to check the court. Stop the server before switching to Wi-Fi. The default loopback address only works on the computer. Vite dev and preview omit the phone relay.

Use the [Cloudflare guide](docs/cloudflare.md) to configure a separate deployment. Keep production credentials and database IDs out of Git.

## Dependencies

Three.js, qrcode, sirv and ws use the MIT license. Nunito uses the SIL Open Font License 1.1. See the installed packages for license terms and retain applicable notices when distributing builds.

## Shipping changes

Push a branch or open a pull request to run the [Court workflow](.github/workflows/court.yml). With [production configured](docs/cloudflare.md#github-actions), merging to main deploys the game after checks pass.
