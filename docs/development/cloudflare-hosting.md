# Cloudflare hosting

The hosting move is prepared for Cloudflare Workers Static Assets. It serves the existing Vite output; planet generation remains in browser Web Workers. No server-side simulation code or custom Worker request handler is needed.

## Local proof

Before preparing deployment, the compiled application and worker bundles were tested locally in Edge with isolation enabled. Four helpers executed the climate batches, and sixteen full-world array hashes matched the local serial-batch baseline exactly. See [surface generation performance](planet-generation-performance.md) for timings and limits.

Vite development and preview already send the isolation headers. `public/_headers` adds the same policy to every Cloudflare static response, including the document and worker scripts:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

These response headers enable cross-origin isolation and browser shared memory. They must come from the HTTP server; a document meta tag is insufficient. See [MDN's cross-origin isolation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated) and [Cloudflare's static headers documentation](https://developers.cloudflare.com/workers/static-assets/headers/).

## Build and validation

`cloudflare.config.ts` names the static Worker `chaos-machine`, sets the compatibility date to 2026-12-01, and enables SPA fallback for client-side routes. Logs and traces are configured. The pinned `cf` development dependency supplies the Cloudflare CLI.

Build at the domain root, rather than the GitHub Pages repository prefix. In PowerShell:

```powershell
$env:VITE_BASE_PATH = '/'
pnpm build
pnpm exec cf deploy ./dist --dry-run
```

The directory form deploys the existing build without changing the Vite setup. The dry run validates without uploading assets or contacting deployment APIs. See [Cloudflare's CLI deployment documentation](https://developers.cloudflare.com/cf/projects/#deploy-a-static-assets-directory).

The standard build and local `cf deploy ./dist --dry-run` passed; the CLI read 466 built static files and exited without deploying.

The source public directory currently has 423 files totaling about 75.6 MiB; its largest file is 17.5 MiB. The browser production bundles also fit. Cloudflare's current static-asset limits are 20,000 files on the free plan and 25 MiB per file; see [platform limits](https://developers.cloudflare.com/workers/platform/limits/). Recheck the built directory when adding large datasets.

## Deployment and cutover

`.github/workflows/deploy-cloudflare.yml` is manually dispatched. It installs the locked dependencies, runs lint and the standard build with `VITE_BASE_PATH=/`, validates the static deployment, then deploys it. It uses the `cloudflare-production` GitHub environment and requires these environment secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`, scoped to the chosen account with Worker deployment permissions.

Configure the environment's protection rules and secrets before dispatching it. The local equivalent is `pnpm exec cf auth login`, followed by `pnpm exec cf deploy ./dist`. Authentication and the actual deployment are separate from repository preparation. See [Cloudflare CLI authentication in CI](https://developers.cloudflare.com/cf/ci/).

After deployment, confirm that the site and its worker scripts return the headers, `window.crossOriginIsolated` is true, and default generation completes with helpers. Check a direct client-side route as well as the root. Only then point a custom domain at the new deployment or replace the existing Pages workflow.

The GitHub Pages workflow remains available during preparation. No production deployment, DNS change, account mutation or public cutover was performed as part of these changes.
