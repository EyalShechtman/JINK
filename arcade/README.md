# Jink Court for Jink Arcade

**Laptop or desktop + phone required.** One phone per player. Share one computer for split screen or use two computers for online play.

[Play the game](https://jink-court.eyal-shechtman.workers.dev/) · [Watch the silent arcade loop](hub-assets/court-loop.mp4?raw=1)

[Watch the eight-second demo with audio](hub-assets/court-demo.mp4?raw=1)

The living-room shot uses an AI-generated player. Both screens show captured Court gameplay with scripted inputs. The TV mirrors the computer and is optional. Keep this video for explicit playback.

![The two rooftop courts](hub-assets/court-card.webp)

## Publishing the listing

1. Copy the files in `hub-assets/` to the arcade’s public `/hub-assets/` directory. The card is 640 × 360. Use the 1280 × 720 hero on desktop and the 640 × 800 portrait on mobile.
2. Add [the Court entry](court.json) to the catalog source. It follows the public hub’s game fields. Include the device requirement on the card and details page, even when video is disabled.
3. Open the play URL as a top-level page. Each QR code connects to the existing game server. A same-origin iframe or an offline HTML download cannot replace the live pairing service.
4. Load the silent H.264 clip on hover or explicit playback with `preload="none"`. Use the poster for reduced motion. Verify that Play opens Court and that the two-player lobby shows separate QR codes.

The demo captures both games with scripted controller inputs at 60 frames per second. Promotional files stay outside the game build. Publishing this repository alone does not update the arcade catalog.
