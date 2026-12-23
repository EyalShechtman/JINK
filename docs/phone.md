# Phone racket

[Open the live game on your laptop](https://jink-court.eyal-shechtman.workers.dev/court/). Choose **Pair phone** for the solo tennis challenge, **Table tennis** to play the computer, or **Two players** for a shared screen or private online match.

On one screen, scan P1 and P2 with different phones. Online, send the link from **Copy invite link** to the other laptop. Each player scans their own laptop's code. Use the regular phone browser, choose your playing hand and allow motion and orientation. Join within two minutes.

[Skip to practice](#practice-and-play) if you are using the live game. The steps below are for hosting on your own Wi-Fi.

## Local check

Run `npm ci`, `npm test` and `npm run build`. For a local QR check, run `npm run remote`, visit http://127.0.0.1:4174/court/ on the computer and choose **Pair phone**. This default server only accepts connections from that computer. Stop it before starting the Wi-Fi server below. Vite dev and preview also include the relay.

## Local HTTPS on private Wi-Fi

1. Use a PEM certificate whose subject alternative names include the computer's Wi-Fi IP address. Both devices must trust its issuer. Keep the private key outside the project and served files. Use a certificate from your own trusted development setup. A certificate warning means trust or the address still needs fixing.
2. Substitute the computer's actual Wi-Fi IP and certificate paths below. Allow the selected port on your private network only.

   ```sh
   HOST=192.168.1.42 PORT=4174 \
   TLS_CERT="$HOME/certs/court-chain.pem" TLS_KEY="$HOME/certs/court-key.pem" \
   npm run remote
   ```

3. Open the printed HTTPS address on the computer. Choose **Pair phone** and scan the QR code with your phone. Open the link in the regular browser. Choose your playing hand, tap **Enable motion** and allow motion and orientation. The phone must join within two minutes of the code request. Once connected, take your time practicing.

## Practice and play

In two-player matches and solo table tennis the countdown starts after practice. Watch your own half for the swing cue. The start and retry gestures below apply to the solo tennis challenge.

1. **Set the direction.** Stand facing the laptop with room to swing on both sides. Hold the phone securely upright in portrait, screen toward you and case toward the laptop. Stay still for about one second until the bar fills.
2. **Get ready.** Think of the phone’s top edge as the racket tip. Turn the glass toward your left, then lower the tip until it points at the laptop. Keep the phone edge-on, like a book standing on its long edge. Hold briefly. Both hands use this same ready position. The upright, glass-left grip also works.
3. **Practice a forehand, then a backhand.** Practice a straight shot on each side. Start each short, natural sweep from the ready position. Let the tip swing sideways as you turn the indicated face toward the laptop at contact. Return to tip forward, glass left, and pause between swings.

   | Playing hand | Forehand | Backhand |
   |---|---|---|
   | Right | Right to left, glass toward laptop | Left to right, case toward laptop |
   | Left | Left to right, case toward laptop | Right to left, glass toward laptop |

4. **Play and steer.** When you see **Swing to start**, make one short swing to either side. Any phone angle works for starting. Your player moves to the ball and adjusts position for the stroke. You can stay in place. At **Swing!**, make one compact sweep. Turning the phone in place alone won’t hit the ball.

   For a straight shot, repeat the swing you practiced. To send the ball left or right, angle the striking face and sweep through contact toward that side. The game compares the face and path at contact with your practice swing for that stroke. Swing strength relative to practice controls power. Vertical motion estimates spin. Neither changes the landing side.

5. **Play again.** At **Swing to play again**, make the same short swing. No special grip is required. You can also point the top edge toward the laptop, then toward the ceiling and hold for half a second. Return to your ready position for the incoming ball. Your best score and calibration carry over.

6. To change grip, choose **Recenter** on the phone. Play pauses and shots are disabled. Confirm your hand and select **Start practice**. Repeat both holds and practice strokes. Solo tennis resumes with a swing. Other matches resume after the countdown. Use **Disconnect** or close either page to end the connection. After a disconnect, scan a new code and train again. A lost network may take about 20 seconds to detect.

## Motion Lab

After pairing, tap **Motion Lab** on the phone. You can do this before the first hold, during practice or during play. Court stops accepting shots. Try turning the phone sideways, tilting it, laying it flat and flipping it upside down. The laptop mirrors orientation relative to your starting heading. The phone shows movement phase, acceleration, rotation speed and sensor sampling rate. Moving the phone across the room does not measure its position.

To align the view, hold the phone upright with its screen facing you and tap **Reset heading**. If readings pause, check browser permissions and keep the phone page visible. Choose **Exit to training** to stop sharing readings and return to the upright hold. Both practice swings are required again.

Only while Lab is active, the phone sends orientation, linear acceleration, angular rates, motion phase, sample time and rate through the temporary relay to the paired laptop. The phone sends up to 24 updates per second and skips updates when the connection backs up. The relay forwards these readings without saving them.

## Troubleshooting

- If the code expires, request a new one on the court. Check that both devices can reach the same HTTPS address and that Wi-Fi client isolation is off.
- If permission is denied, allow motion and orientation for this site in the browser settings and retry. The phone needs gravity, linear acceleration and orientation readings. After sensor loss, choose **Retry motion** and practice again. The phone requests a screen wake lock while paired when supported. Keep both pages visible and check that the screens stay awake.
- If short flicks miss, try a slightly longer sweep and turn the correct face toward the laptop while the phone is still accelerating.
- If shots drift, pause and recenter. Grip, sampling rate and network delay can affect timing and direction.

## What to expect

The server generates a random 192-bit invitation for one phone. Keep the link private because anyone with it can claim it first. The phone clears the URL fragment and opens its WebSocket to send the join token as soon as permission is granted. The phone sends the initial coaching stage and changes to stage, playing hand, correction or detected face. Practice progress stays local unless detailed tracing is enabled. The relay blocks shots until practice is complete and again during recentering. During play, grip updates carry angles only. The phone sends each swing immediately with estimated aim and spin (−1 to 1), power (0 to 1), stroke (forehand or backhand), playing hand (left or right) and a sequence number. If the moving sweep gives a better direction reading within 95 ms, the phone sends one contact update with the same sequence number and hand plus the revised aim. The laptop can apply it only while that swing is queued. By default, raw sensor readings stay on the phone outside Motion Lab. Optional diagnostics can send summaries or detailed readings as described below.

## Save a motion log on the laptop (Cloudflare)

Open the hosted court with `?record=1` and choose **Pair phone**. The QR code offers a choice. **Enable motion without recording** pairs normally. **Enable motion with recording** allows the relay to forward detailed motion, orientation and setup to the paired laptop during training and play. Check for **Recording motion** on the laptop. Both devices must opt in and the relay must confirm. Motion Lab samples are excluded.

Choose **Save log** during play or after disconnecting to download a JSONL snapshot. The relay stores no log and the laptop never uploads the file. The tab keeps the first 16 MiB across recorded pairings and shows a warning when full. Save before reloading or closing the tab. Each pairing gets a fresh random session ID independent of its invitation. Keep downloads private and delete them after diagnosis.

Run `node tools/replay.mjs /path/to/court-motion.jsonl` locally. Phone `ms` and `seq` preserve sample timing and gaps. Compare `hostMs` across rows for elapsed milliseconds since the laptop opened pairing, including phone packet arrival, cues, swing receipt and results. The receive route identifies which path delivered the shot. Other host events show the current connection route. The local server diagnostics below are separate.

## Automatically archive a pairing (Cloudflare)

Recording is off by default. On the Cloudflare-hosted court, you can request cloud recording for one pairing without changing the URL.

1. On the laptop, choose **Pair phone**, then **Get cloud recording QR** before scanning. This replaces the original code. Opening the court with `?record=cloud` goes straight to the cloud invitation when you choose **Pair phone**.
2. Scan the new code. On the phone, choose **Enable motion with cloud recording** to consent, or **Enable motion without recording** to play without saving. Recording requires confirmation from the relay.
3. Check the laptop for **Recording motion · Saving to cloud**. If it says **Cloud recording off**, disconnect and pair again with a fresh cloud code to opt in. If an upload is incomplete, choose **Save log** before closing the tab to keep a local copy.

Use `?record=1` for laptop-only recording.

The laptop uploads setup, detailed motion and orientation samples, and game events in batches about every two seconds. Motion Lab samples are excluded. The Worker compresses the batches and saves them in private D1 storage. Hourly cleanup removes sessions older than seven days. There is no public read endpoint.

### Retrieve a private replay

From the project root, use a Wrangler account with D1 access to `jink-court-replays`. The CLI defaults to remote D1. Choose a new file in an existing private directory outside the project and served files.

```sh
node tools/cloud-replay.mjs list
node tools/cloud-replay.mjs latest "$HOME/court-latest.jsonl"
node tools/replay.mjs "$HOME/court-latest.jsonl"
```

`list` shows the 20 most recently started sessions with uploaded data, their random IDs, UTC start times and counts of parts, samples, received swings, hits (including perfect hits) and misses. Replace `latest` with a listed UUID to select a pairing. The CLI writes decompressed JSONL in part order with owner-only permissions (0600) and refuses to overwrite files. Delete exports after diagnosis. D1 cleanup does not remove local copies.

For local Wrangler tests, add `--local` to each retrieval command and supply the same `--persist-to DIR` used by the local Worker if you chose a custom directory. For example, run `node tools/cloud-replay.mjs --local --persist-to "$HOME/court-private/d1" list`. Set `WRANGLER` to a trusted executable path to override the project's Wrangler binary.

Wait for disconnect and final uploads before retrieving. A live session can change during export. Network loss or closing the page can drop batches even with retries. The CLI warns about gaps up to the last stored part, but cannot detect a missing tail. Check replay sample gaps too. Long sessions take multiple Wrangler calls.

## Temporary play diagnostics

With the player's agreement, add `COURT_LOG="$HOME/court-private/court.jsonl"` to the HTTPS server command above. You can substitute an absolute path in a private scratch folder outside `dist`. The directory must exist. Open the laptop address with `?debug=1` appended before pairing. Check that both screens indicate diagnostics are active. Omitting either setting keeps new pairs off the log. Disconnect and stop the server after the test, then restart without `COURT_LOG` for normal play.

Read the file locally on the server Mac. There is no download endpoint. Each JSON line has a random session ID independent of the invitation, a role and `serverMs` since pairing. Use that clock to compare devices. Client `ms` values use separate clocks. Follow Coach changes and phone recognition gates through forwarded or dropped swings, laptop receipt, cues, results and frame timing. Drops indicate training, wrong hand, cooldown, disconnect, a backed-up connection or invalid input.

With `?debug=1` alone, the phone sends at most five summaries per second including peak acceleration (m/s²), turn rate (degrees/s), orientation age and largest sample gap (ms). These summaries omit raw sensor samples.

### Detailed motion trace

For a replayable recording, get the player's agreement to save raw motion and orientation. Use the same private log and open the laptop with `?debug=1&trace=1`. Scan the new QR code and read the phone notice before enabling motion. Check for **Motion trace active** on the laptop and **detailed orientation and motion samples** on the phone. The relay confirms tracing only when both devices request it and logging is active. If either request is missing, ordinary debug summaries may still be active.

- Both devices keep a bounded list of setup events until confirmation. Look for `setup` rows with an `outcome` and optional `hand` to follow permission attempts, pairing, resets, Lab transitions and swing delivery. The relay accepts up to 30 per second per device. Pre-pair rows retain their original client `ms` even though they arrive after pairing. An attempt that never pairs leaves no setup log.
- During Court calibration and play, the phone also sends one `trace` packet per motion sample up to 120 Hz. The relay accepts up to 150 per second to allow for network jitter. Each packet is under 512 bytes. The relay writes samples locally without forwarding them to the laptop game. Motion Lab sensor data stays out of the log.
- Replay each session in phone `seq` order using differences in phone `ms` for timing. Gaps in `seq` indicate skipped samples. Reconstruct the orientation timestamp as `ms - age` when available. `o` holds alpha, beta and gamma in degrees. `g` holds rotation rates in the same order in degrees/s. `a` and `b` hold x, y and z acceleration in m/s² without and with gravity respectively. Missing readings are `null`. Values are rounded to four decimal places. Compare `portrait`, `hand`, `stage`, optional `face`, `progress`, `armed` and `gate` with the replayed recognizer state, then follow swings through the score events.

After stopping the server, run `node tools/replay.mjs "$HOME/court-private/court.jsonl"` from the project root, substituting your log path if needed. Append a session ID to inspect one pairing. Check for missing samples before interpreting differences between recorded and replayed gates.

Both modes exclude invitation tokens, URLs, device identifiers and free text. The server appends with owner-only permissions (0600), skips records under load and stops before a line would exceed 64 MiB including existing content. Use a fresh file for each run and discard it after diagnosis.

Run `npm test` for relay, gesture and court checks. Automated tests simulate motion. On physical iOS and Android devices, check permission denial, QR expiry, Lab before practice, orientation changes, heading reset, retraining on exit, aim in both directions, missed or duplicate shots over ten alternating compact sweeps, recentering and disconnect recovery.

## Trusted HTTPS proxy test

For a local simulation with no public endpoint, run from the project root after installing dependencies.

```sh
node --test tests/remote.mjs
MEASURE_RELAY=1 node --test tests/remote.mjs
```

Both commands use an ephemeral loopback port. Two WebSocket clients simulate TLS termination by sending the public Host, HTTPS Origin and forwarded scheme over plain HTTP. The second command takes about 45 seconds. After one warm-up swing it measures 100 swings, waiting 450 ms between deliveries. Each sample runs from phone send to court receipt and JSON parsing in the same Node process. It prints nearest-rank p50, p95, p99 and maximum in milliseconds. This excludes sensors, rendering, TLS and internet travel.

### Optional public Quick Tunnel

Only do this when authorized to publish the build. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) make the entire served directory accessible to anyone with the URL. Cloudflare terminates TLS and can see relay traffic including pairing tokens. Origin checks restrict browser upgrades only. Other clients can supply their own headers. Use a trusted test group, keep invitations private and end the test promptly.

1. Run `npm run build` and inspect `dist/` for anything private. Choose an unused port dedicated to this test (4175 below). Leave TLS_KEY and TLS_CERT unset.
2. In one terminal run `cloudflared tunnel --url http://127.0.0.1:4175`. Leave the default Host forwarding intact. Wait for the generated HTTPS URL. The origin service will be unavailable until the next step.
3. In another terminal substitute the exact generated origin below, without a trailing slash, path, query or fragment.

   ```sh
   HOST=127.0.0.1 PORT=4175 EXTERNAL_ORIGIN=https://replace-me.trycloudflare.com npm run remote
   ```

4. Open the generated HTTPS URL on the computer, choose **Pair phone**, scan the QR, complete both practice strokes and swing. Check that the court reacts and that disconnecting ends the pair. Stop the tunnel first with Ctrl-C, then stop this test server. Repeat with a fresh origin each time the tunnel URL changes.

EXTERNAL_ORIGIN requires a literal loopback bind (127.0.0.1 or ::1). In this mode only the pinned HTTPS Origin and its matching Host can upgrade. The local HTTP page cannot pair. The relay ignores forwarding headers when deciding access. Leave EXTERNAL_ORIGIN unset for normal direct HTTP or HTTPS testing.
