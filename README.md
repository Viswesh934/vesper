# Vesper

A calm, camera-assisted bedtime storybook that turns one quiet minute into an illustrated book made just for you.

Sit facing the camera, breathe slowly for 60 seconds, and Vesper reads gentle pulse, breathing, HRV, blink, and expression signals through Presage SmartSpectra to shape a 10-page story — its world, mood, pacing, illustrations, spirit animal, and closing farewell — bound inside a page-turning book you can read, colour, and save.

## Gallery

| Home | Starlight Cover |
| --- | --- |
| ![Vesper home screen](docs/gallery/01-home.png) | ![Starlight hardcover book](docs/gallery/02-cover-starlight.png) |

| Under the Sea Spread | Reading & Spirit Animal |
| --- | --- |
| ![Under the Sea story spread](docs/gallery/03-story-sea.png) | ![Reading summary and spirit animal spread](docs/gallery/04-stats-spirit.png) |

| Colouring Page | Farewell & Keepsake Finale |
| --- | --- |
| ![Interactive colouring spread](docs/gallery/05-colouring.png) | ![Farewell quote, keepsake bookplate, and flutter finale](docs/gallery/06-finale.png) |

| Breathe with the Turtle |
| --- |
| ![Breathe with the turtle summary card](docs/gallery/07-breathe.png) |

## What's inside

- **Five illustrated worlds** — *Kingdom*, *Woodland*, *Under the Sea*, *Starlight*, and *Snowy North*, each with its own foil-stamped cloth binding and deterministic SVG scene art composed from validated scene tags.
- **Adaptive storytelling** — Uses live vitals to pick story tempo (`calm`, `steady`, `lively`), mood, and narrative via OpenAI's Responses API (with built-in template stories as a reliable fallback).
- **Page-turning storybook reader** — 3D sheet flips on a walnut table for desktop spreads and swipeable single pages on phones, complete with synthesized Web Audio page turns.
- **Closing spreads** — Your listening summary and pulse sparkline facing one of 12 spirit animals, an interactive colouring page with an 18-crayon box, and a farewell page with world-matched quotes whose lines rise in alongside a keepsake *Ex libris* bookplate.
- **Finale moment** — Reaching the last page releases a seeded vortex of butterflies and birds, a rising pentatonic chime, and a synthesized flutter of wings and scattered bird chirps.
- **Breathe with the turtle** — A standalone 60-second guided breathing mode (4 s in, 6 s out) with live Web Audio soundscapes: *Om*, *Throat song*, *Singing bowl*, or *Silence*, followed by a before-and-after summary.
- **Offline keepsakes** — Export any book as a self-contained printable HTML file with spreads, illustrations, colouring line art, farewell quote, and keepsake plate.

## Quick start

Requires Node.js `20.19+` or `22.12+`.

```sh
npm install
cp .env.example .env
```

Set `PRESAGE_API_KEY` and `OPENAI_API_KEY` in `.env` (server-side only, never `VITE_`-prefixed). Start the backend and frontend in separate terminals:

```sh
npm run dev:backend
npm run dev
```

For phones on the same Wi-Fi (camera access requires HTTPS), run `npm run dev:mobile`, add the printed `https://<lan-ip>:5173` origin to `ALLOWED_ORIGINS`, and restart the backend.

## Preview without a camera

In development mode, query flags jump straight into the book or breathing flows using sample data:

- `/?demo-book` — opens a sample storybook (`&theme=kingdom|woodland|sea|starlight|snow` picks the world; `/?demo-book=12` jumps to a specific face)
- `&demo-flutter` — triggers the finale butterfly and bird swarm on load
- `/?demo-breathe` — opens a sample *Breathe with the turtle* result

## Checks

```sh
npm test      # unit tests (protocol, metrics, templates, scenes, audio, layout)
npm run lint  # oxlint
npm run build # TypeScript + Vite production build
```

## Privacy & architecture

- **Frontend** — React 19, Vite, TypeScript, Web Audio synthesis, PWA manifest & service worker (production builds).
- **Backend** — Node.js WebSocket server (`ws`), Presage SmartSpectra Node SDK, OpenAI Responses API.
- **Consent first** — Camera capture starts only after explicit consent; frames are decoded in memory, never written to disk, and never sent to OpenAI.
- **Ephemeral sessions** — SmartSpectra telemetry and OpenAI response storage are disabled. Session context lives in memory only and is discarded when the connection closes.
- **Wellness scope** — Vital estimates are for creative storytelling adaptation only, not medical readings.

## Deployment

Set `ALLOWED_ORIGINS` to your frontend origin(s), set `VITE_API_URL` to the backend's HTTPS URL when hosted separately, and serve both over HTTPS/WSS. Presage's Linux runtime requires a working Vulkan driver.
