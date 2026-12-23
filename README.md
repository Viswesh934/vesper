# Vesper

Vesper is an interactive storytelling experience that adapts a story's pacing
to live pulse and breathing estimates. This repo currently contains a React +
Vite client and a Node.js WebSocket backend.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```sh
npm install
cp .env.example .env
```

Add `PRESAGE_API_KEY` and `OPENAI_API_KEY` to `.env`. Keep these server-side;
they must never use a `VITE_` prefix. Then run the backend and frontend in
separate terminals:

```sh
npm run dev:backend
npm run dev
```

### Testing on a phone

Vesper is a mobile-first PWA. Phones only allow camera access over HTTPS, so:

1. Run `npm run dev:mobile` instead of `npm run dev`. It serves
   `https://<your-lan-ip>:5173` with a self-signed certificate.
2. Add that exact origin to `ALLOWED_ORIGINS` in `.env`, for example
   `ALLOWED_ORIGINS=http://localhost:5173,https://192.168.1.20:5173`, and
   restart the backend.
3. Open the URL on the phone (same Wi-Fi) and accept the certificate warning.

The service worker registers only in production builds; install the app from
the browser's "Add to Home Screen" on a build served over real HTTPS.

### Previewing books without the camera

In development, open `/?demo-book` to read a sample book with a made-up
reading. Add `&theme=sea` (or `kingdom`, `woodland`, `starlight`, `snow`) to
pick a world, and a number to open at a page, e.g. `/?demo-book=12&theme=snow`
for the closing stats and spirit-animal spread. `/?demo-book=14` opens the
colouring spread, `&demo-flutter` releases the end-of-book butterflies on load,
and `/?demo-breathe` shows a sample "Breathe with the turtle" result.

The Vite dev server proxies `/api` and `/ws` to the backend on port 8787. Set
`OPENAI_MODEL` to choose another supported OpenAI model. Run
`npm run build`, `npm test`, and `npm run lint` for validation.

## Data flow and consent

- The browser asks for camera access only after the listener checks the camera
  consent box. It sends JPEG frames over WebSocket to the Node backend.
- The backend decodes frames in memory and passes raw pixels to the Presage
  SmartSpectra Node SDK. Frames are not written to disk or sent to OpenAI.
- SmartSpectra telemetry is explicitly disabled in the SDK configuration.
- Derived pulse and breathing estimates stay on the Vesper backend unless the
  separate OpenAI-sharing checkbox is enabled. Story requests use OpenAI's
  Responses API with response storage disabled.
- Sessions and the short story context exist only in memory and are discarded
  when the WebSocket closes. No microphone capture or voice replication is
  implemented yet.
- Vital estimates are for creative adaptation only, not medical use.

## Deployment notes

Configure `ALLOWED_ORIGINS` with the exact frontend origin(s). For a separately
hosted frontend, set `VITE_API_URL` to the backend's HTTPS URL at build time.
Serve the backend over HTTPS/WSS.

This prototype does not yet authenticate users. Do not expose it publicly until
authentication, per-user/session limits, and production privacy disclosures
are in place; the origin allowlist is not authentication. Presage's Node SDK
includes native runtimes for several platforms, so installation can be large.
On Linux, the SDK's inference runtime requires a working Vulkan driver; a host
without Vulkan can enter a terminal SDK error state. Check its platform and
account/credit requirements for the target host.
