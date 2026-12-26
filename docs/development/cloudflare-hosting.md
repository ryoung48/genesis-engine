# Cloudflare hosting

The app is live at https://genesis-engine.rayoung1093.workers.dev on Cloudflare Workers Static Assets, which replaced GitHub Pages in December 2026. Cloudflare serves the existing Vite output; planet generation remains in browser Web Workers. No server-side simulation code or custom Worker request handler is needed.

## Local proof

Before preparing deployment, the compiled application and worker bundles were tested locally in Edge with isolation enabled. Four helpers executed the climate batches, and sixteen full-world array hashes matched the local serial-batch baseline exactly. See [surface generation performance](planet-generation-performance.md) for timings and limits.

Vite development and preview already send the isolation headers. `public/_headers` adds the same policy to every Cloudflare static response, including the document and worker scripts:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

These response headers enable cross-origin isolation and browser shared memory. They must come from the HTTP server; a document meta tag is insufficient. See [MDN's cross-origin isolation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated) and [Cloudflare's static headers documentation](https://developers.cloudflare.com/workers/static-assets/headers/).

## Build and validation

`cloudflare.config.ts` names the static Worker `genesis-engine`, sets the compatibility date to 2026-12-01, and enables SPA fallback for client-side routes. Logs and traces are configured. The pinned `cf` development dependency supplies the Cloudflare CLI.

The site is served from the domain root, which is the Vite default. To check a build locally:

```sh
pnpm build
pnpm exec cf deploy ./dist --dry-run
```

The directory form deploys the existing build without changing the Vite setup. The dry run validates without uploading assets or contacting deployment APIs. See [Cloudflare's CLI deployment documentation](https://developers.cloudflare.com/cf/projects/#deploy-a-static-assets-directory).

The standard build and local `cf deploy ./dist --dry-run` passed; the CLI read 466 built static files and exited without deploying.

The source public directory currently has 423 files totaling about 75.6 MiB; its largest file is 17.5 MiB. The browser production bundles also fit. Cloudflare's current static-asset limits are 20,000 files on the free plan and 25 MiB per file; see [platform limits](https://developers.cloudflare.com/workers/platform/limits/). Recheck the built directory when adding large datasets.

## Deployment

Cloudflare builds and deploys the site itself through [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), which is connected to this repository. There is no GitHub Actions workflow and no Cloudflare secret in GitHub. The settings live in the Cloudflare dashboard, under the `genesis-engine` Worker's **Settings > Builds**:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `pnpm lint && pnpm build` |
| Deploy command | `pnpm exec cf deploy ./dist` |
| Preview builds for other branches | Off |

Each push to `main` runs those commands, and a failed lint, typecheck or build leaves the previous version live. The build log is under the Worker's **Deployments** tab. The Worker shares its build token with the `starreach` Worker, so deleting that token stops deploys for both.

To deploy by hand, run `pnpm exec cf auth login`, then `pnpm build` and `pnpm exec cf deploy ./dist`.

After changing hosting settings or headers, confirm that the site and its worker scripts return the headers and that `window.crossOriginIsolated` is true. Check a direct client-side route as well as the root.
