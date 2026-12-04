import { defineConfig } from "cf/config"

export default defineConfig({
	worker: {
		name: "genesis-engine",
		compatibilityDate: "2026-12-01",
		assets: { notFoundHandling: "single-page-application" },
		observability: { enabled: true, traces: { enabled: true } },
	},
})
