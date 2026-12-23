import { mkdirSync, writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import { cachedWorld } from "@/test/tectonics/world-cache"

const SEEDS = (process.env.LANDFORM_SEEDS ?? "14963991,20251107,77031")
	.split(",")
	.map(Number)

describe.skipIf(!process.env.LANDFORM_COUNTS)("landforms: counts", () => {
	it("writes marker and candidate counts per type", () => {
		const rows = SEEDS.map((seed) => {
			const stats = cachedWorld(seed).landformStats
			if (!stats) throw new Error("world has no landform stats")
			return { seed, stats }
		})
		const head = `| type | ${rows.map((r) => `${r.seed} kept (candidates)`).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`
		const lines = LANDFORMS.types.map(
			(type) =>
				`| ${type} | ${rows.map((r) => `${r.stats.counts[type]} (${r.stats.candidates[type]})`).join(" | ")} |`,
		)
		const totals = `| total | ${rows.map((r) => r.stats.total).join(" | ")} |`
		const ms = `| stage ms | ${rows.map((r) => r.stats.stageMs.toFixed(0)).join(" | ")} |`
		const stamp = new Date().toISOString().replace(/[:.]/g, "-")
		const dir = `stats/landforms/${stamp}-counts`
		mkdirSync(dir, { recursive: true })
		writeFileSync(`${dir}/counts.json`, JSON.stringify(rows, null, 1))
		writeFileSync(`${dir}/report.md`, [head, ...lines, totals, ms].join("\n"))
	}, 900_000)
})
