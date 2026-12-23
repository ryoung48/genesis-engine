import { mkdirSync, writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { LAKES } from "@/model/geography/terrain/lakes"
import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import type { LakeSeason } from "@/model/geography/terrain/lakes/season/types"
import { UNITS } from "@/model/shared/units"
import { cachedWorld } from "@/test/tectonics/world-cache"

const SEEDS = (process.env.LAKE_SEASON_SEEDS ?? "14963991,20251107,77031")
	.split(",")
	.map(Number)

interface SeedShares {
	seed: number
	lakes: number
	count: Record<LakeSeason, number>
	areaShare: Record<LakeSeason, number>
	byKind: Record<string, Record<LakeSeason, number>>
	swingM: { p50: number; p90: number; max: number }
}

function zero(): Record<LakeSeason, number> {
	return { permanent: 0, seasonal: 0, drying: 0 }
}

function sharesOf(seed: number): SeedShares {
	const world = cachedWorld(seed)
	const { mesh, rivers, params } = world
	const N = mesh.numRegions
	const areaKm2 = UNITS.regionAreasKm2({
		mesh,
		planetRadiusKm: params.planetRadiusKm,
	})
	const count = zero()
	const area = zero()
	const byKind: Record<string, Record<LakeSeason, number>> = {}
	const swings: number[] = []
	const seen = new Uint8Array(N)
	for (let start = 0; start < N; start++) {
		const season = LAKE_SEASON.of(rivers.lakeSeason[start])
		if (!season || seen[start]) continue
		const stack = [start]
		seen[start] = 1
		let lakeArea = 0
		while (stack.length > 0) {
			const r = stack.pop() as number
			lakeArea += areaKm2[r]
			for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
				const nb = mesh.adjList[j]
				if (seen[nb] || rivers.lakeSeason[nb] === 0) continue
				seen[nb] = 1
				stack.push(nb)
			}
		}
		count[season]++
		area[season] += lakeArea
		const kind = LAKES.kinds[rivers.lakeKind[start]]
		byKind[kind] ??= zero()
		byKind[kind][season]++
		swings.push(rivers.lakeSwingM[start])
	}
	const total = area.permanent + area.seasonal + area.drying
	const areaShare = zero()
	for (const season of LAKE_SEASON.seasons)
		areaShare[season] = total > 0 ? area[season] / total : 0
	swings.sort((a, b) => a - b)
	const at = (q: number) => swings[Math.floor(q * (swings.length - 1))] ?? 0
	return {
		seed,
		lakes: swings.length,
		count,
		areaShare,
		byKind,
		swingM: { p50: at(0.5), p90: at(0.9), max: at(1) },
	}
}

function table(rows: SeedShares[]): string {
	const pct = (x: number) => `${(100 * x).toFixed(0)}%`
	const lines = [
		`| seed | lakes | ${LAKE_SEASON.seasons.join(" | ")} | area ${LAKE_SEASON.seasons.join(" | area ")} | swing p50 / p90 / max (m) |`,
		`|---|---|${LAKE_SEASON.seasons.map(() => "---").join("|")}|${LAKE_SEASON.seasons.map(() => "---").join("|")}|---|`,
	]
	for (const row of rows)
		lines.push(
			`| ${row.seed} | ${row.lakes} | ${LAKE_SEASON.seasons.map((s) => row.count[s]).join(" | ")} | ${LAKE_SEASON.seasons.map((s) => pct(row.areaShare[s])).join(" | ")} | ${row.swingM.p50.toFixed(1)} / ${row.swingM.p90.toFixed(1)} / ${row.swingM.max.toFixed(1)} |`,
		)
	return lines.join("\n")
}

describe.skipIf(!process.env.LAKE_SEASON_SHARES)(
	"lake seasons: shares on default worlds",
	() => {
		it("writes each season's lake count and area share", () => {
			const rows = SEEDS.map(sharesOf)
			const stamp = new Date().toISOString().replace(/[:.]/g, "-")
			const dir = `stats/lake-seasons/${stamp}-shares`
			mkdirSync(dir, { recursive: true })
			writeFileSync(`${dir}/shares.json`, JSON.stringify(rows, null, 1))
			writeFileSync(`${dir}/report.md`, table(rows))
		}, 1_800_000)
	},
)
