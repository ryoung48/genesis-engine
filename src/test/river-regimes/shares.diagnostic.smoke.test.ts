import { mkdirSync, writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import type { RiverRegime } from "@/model/geography/terrain/rivers/regime/types"
import { cachedWorld } from "@/test/tectonics/world-cache"

const SEEDS = (process.env.RIVER_REGIME_SEEDS ?? "14963991,20251107,77031")
	.split(",")
	.map(Number)
// Every land region carrying at least the classifier's own dry-month floor counts as a stream
const STREAM_MIN_M3S = 0.5

interface TierShares {
	regions: number
	share: Record<RiverRegime, number>
	farFedShare: number
}

interface SeedShares {
	seed: number
	minFlow: number
	drawn: TierShares
	channels: TierShares
	streams: TierShares
}

function tier({
	regime,
	farFed,
	cells,
}: {
	regime: Uint8Array
	farFed: Uint8Array
	cells: number[]
}): TierShares {
	const counts: Record<RiverRegime, number> = {
		permanent: 0,
		flood: 0,
		seasonal: 0,
		dry: 0,
	}
	let fed = 0
	for (const r of cells) {
		const kind = RIVER_REGIME.of(regime[r])
		if (kind) counts[kind]++
		fed += farFed[r]
	}
	const n = Math.max(1, cells.length)
	const share = { ...counts }
	for (const kind of RIVER_REGIME.regimes) share[kind] = counts[kind] / n
	return { regions: cells.length, share, farFedShare: fed / n }
}

function sharesOf(seed: number): SeedShares {
	const world = cachedWorld(seed)
	const { rivers, mesh, rainfall, climate } = world
	const N = mesh.numRegions
	const drawn: number[] = []
	const channels: number[] = []
	const streams: number[] = []
	for (let r = 0; r < N; r++) {
		if (!world.riverLand[r]) continue
		if (rivers.visible[r]) drawn.push(r)
		if (rivers.flow[r] >= rivers.minFlow) channels.push(r)
		if (rivers.flow[r] >= STREAM_MIN_M3S) streams.push(r)
	}
	const all = RIVER_REGIME.classify({
		flowMonthly: rivers.flow_monthly,
		numRegions: N,
		cells: streams,
		rainfallAnnual: rainfall.annual,
		petMonthly: climate.pet_monthly,
	})
	return {
		seed,
		minFlow: rivers.minFlow,
		drawn: tier({ regime: rivers.regime, farFed: rivers.farFed, cells: drawn }),
		channels: tier({ regime: all.regime, farFed: all.farFed, cells: channels }),
		streams: tier({ regime: all.regime, farFed: all.farFed, cells: streams }),
	}
}

function table(rows: SeedShares[]): string {
	const tiers = ["drawn", "channels", "streams"] as const
	const lines = [
		`| seed | tier | regions | ${RIVER_REGIME.regimes.join(" | ")} | fed from far upstream |`,
		`|---|---|---|${RIVER_REGIME.regimes.map(() => "---").join("|")}|---|`,
	]
	const pct = (x: number) => `${(100 * x).toFixed(1)}%`
	for (const row of rows)
		for (const name of tiers) {
			const t = row[name]
			lines.push(
				`| ${row.seed} | ${name} | ${t.regions} | ${RIVER_REGIME.regimes.map((k) => pct(t.share[k])).join(" | ")} | ${pct(t.farFedShare)} |`,
			)
		}
	return lines.join("\n")
}

describe.skipIf(!process.env.RIVER_REGIME_SHARES)(
	"river regimes: shares on default worlds",
	() => {
		it("writes the regime shares of drawn rivers, all channels and all streams", () => {
			const rows = SEEDS.map(sharesOf)
			const stamp = new Date().toISOString().replace(/[:.]/g, "-")
			const dir = `stats/river-regimes/${stamp}-shares`
			mkdirSync(dir, { recursive: true })
			writeFileSync(`${dir}/shares.json`, JSON.stringify(rows, null, 1))
			writeFileSync(`${dir}/report.md`, table(rows))
		})
	},
)
