# BandClick staging and rollback

RC13 remains on Render until a separate production decision. The staging Worker has no custom domain. It shares Community with production when built with the connected script. Use test accounts, and avoid live writes when checking a preview.

## Development

Use Node 22.12 or newer on the 22.x line, npm and Python 3.

1. Run `npm ci`, `node --test test/*.js` and `node community/test.mjs`.
2. Run `npm run build` for an isolated build with Community turned off. Use `python3 scripts/build-connected.py` for the same public Community configuration as Android. This downloads the pinned public RC6 APK into the build cache. Server credentials never belong in the client.
3. Run `npx wrangler dev --local --port 8791`. In another terminal run `node scripts/check-worker.cjs`. Use two browser windows for a host and a member. Check clock, start, stop, rejoin, QR, tutorial replay, OCR, voice selection and saved songs.
4. Run `npx wrangler deploy --dry-run`. The six tutorial files fit in Workers Static Assets. No R2 bucket is required.

The shared client uses index.html as the ordered manifest. Edit screens in src/pages, controls in src/components, storage and arrangement helpers in src/data, audio in src/audio, transport in src/network and client integrations in src/services. Keep new handwritten client files below 300 lines. Vendor libraries and data packs are separate. The existing shared scopes still depend on order. The composer preserves these scopes for Node and offline Android. Vite emits a smaller web build with hashed assets and on-demand voices, QR decoding and posters. Never edit dist or generated Android assets.

## Staging

1. In Cloudflare, enable a workers.dev subdomain and create an account-scoped Edit Cloudflare Workers API token. In GitHub repository Settings → Secrets and variables → Actions add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as secrets.
2. Push the reviewed migration/cloudflare branch or re-run the Cloudflare staging job for its latest commit. A run with no credentials validates only. Confirm the deployment URL in the deploy log. An alternative from an authenticated checkout is `python3 scripts/build-connected.py` followed by `npx wrangler deploy`.
3. If the optional Finder filter is needed, set GEMINI_API_KEY as a Worker secret using the dashboard. Keep provider billing disabled. Public metadata lookup works without it. Never use a Supabase service key here.
4. Check /health, run `node scripts/check-worker.cjs https://YOUR-STAGING-HOST`, and repeat mobile checks over two networks. In Cloudflare review Worker requests, CPU, errors and Durable Object requests, duration and storage. Set usage notifications where available. Free limits can interrupt service. Rate limits are approximate per edge location. Finder also persists a global budget of five uncached lookups per minute and 100 per Pacific day. Session codes are short and intended for trusted bands. Do not post private room codes.
5. For a test APK set BANDCLICK_ORIGIN to the HTTPS staging origin without a trailing slash when running android/prepare.py or as a GitHub Actions variable for the unsigned build. Clear the staging variable before release. The WebView keeps its existing local origin for storage. Only online sessions, Finder, links and streamed tutorials change hosts. Verify a real upgrade, offline mode, camera, audio timing, network changes and local hotspot operation on physical devices.

## Production transition

- Choose a permanent HTTPS hostname before updating shared links or releasing Android. Review zone DDoS settings and available WAF rules on a custom domain. Apply challenges carefully so the WebView, API and WebSocket upgrades still work. Cloudflare does not protect requests going directly to Supabase or the old Render URL.
- The browser treats the new address as a separate site. Before switching, save edits and use Settings → Backup & restore → Export backup on the old site. Restore on the new site before creating new songs. Restore replaces the destination library. Backing audio and device settings stay local. Secure any guest Community account first and sign in again on the new site.
- Publish a separately approved Android update targeting the final host. Older builds still connect to Render. Keep the whole band on the same service for each session. Maintain the old address for old links and backups during the transition. A Render-owned URL cannot be redirected once its service is deleted.
- Keep Render running through verification. To roll back, point users to the existing Render URL and restore the previous Worker version if necessary. Export new browser data first. Git branch backup/rc13-stable preserves source at 2c18e8e. The signed APK remains pinned in the README. Android rollback after distribution requires a new higher version code built from the stable source with the original signing lineage.
