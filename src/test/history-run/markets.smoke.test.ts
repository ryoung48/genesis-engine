import { PerspectiveCamera } from "three"
import { expect, it, vi } from "vitest"
import { MARKETS } from "@/model/society/economy/markets"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import {
	LABEL_FONT_SIZE_GLOBE,
	LABEL_FONT_SIZE_MAP,
} from "@/ui/genesis/renderer/nation-label-overlay/constants"
import { createNationLabelPools } from "@/ui/genesis/renderer/nation-label-overlay/pool"
import { computeLabelScale } from "@/ui/genesis/renderer/nation-label-overlay/positioning"
import {
	buildGlobeSettlementLabels,
	buildMapSettlementLabels,
	SETTLEMENT_LABEL_FONT_SIZE_MAP,
} from "@/ui/genesis/renderer/nation-label-overlay/settlement-labels"
import type { SettlementLabelData } from "@/ui/genesis/renderer/types"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"

function graphOf({
	count,
	links,
	desolate,
}: {
	count: number
	links: [number, number][]
	desolate: number[]
}) {
	const neighbors = Array.from({ length: count }, () => [] as number[])
	for (const [a, b] of links) {
		neighbors[a].push(b)
		neighbors[b].push(a)
	}
	const adjOffset = new Int32Array(count + 1)
	for (let province = 0; province < count; province++)
		adjOffset[province + 1] = adjOffset[province] + neighbors[province].length
	return {
		adjOffset,
		adjList: Int32Array.from(neighbors.flat()),
		desolate: Uint8Array.from(neighbors, (_, province) =>
			desolate.includes(province) ? 1 : 0,
		),
	}
}

it("founds markets at urban centers of 1,000 or more and absorbs nearby ones", () => {
	const chain = Array.from({ length: 39 }, (_, province): [number, number] => [
		province,
		province + 1,
	])
	const graph = graphOf({
		count: 44,
		links: [...chain, [40, 41], [39, 43], [43, 42]],
		desolate: [43],
	})
	const urban = new Float32Array(44)
	urban[10] = 5_000
	urban[17] = 4_000
	urban[30] = 1_000
	urban[40] = urban[41] = 1_000
	urban[43] = 9_000
	const provinceNation = new Int32Array(44)
	const assign = () =>
		MARKETS.assign({ graph, urbanPopulation: urban, provinceNation })
	expect(Array.from(assign())).toEqual([
		...Array(21).fill(10),
		...Array(19).fill(30),
		40,
		40,
		-1,
		-1,
	])
	urban[28] = 4_000
	const recentered = assign()
	expect([20, 21, 28, 30, 39].map((province) => recentered[province])).toEqual([
		10, 28, 28, 28, 28,
	])
	urban[28] = 0
	urban[17] = 0
	urban[30] = 999
	expect(assign()[30]).toBe(10)
	urban[30] = 0
	urban[29] = 4_000
	expect(assign()[29]).toBe(10)
	urban[29] = 0
	urban[30] = 4_000
	expect(assign()[30]).toBe(30)

	provinceNation[35] = -1
	provinceNation[40] = -1
	const bounded = assign()
	expect(Array.from(bounded.subarray(34, 40))).toEqual([30, -1, -1, -1, -1, -1])
	expect([bounded[40], bounded[41]]).toEqual([40, 41])
})

it("applies nation font sizing to market names on the map and globe", () => {
	const world = {
		provinces: { count: 3 },
		settlementRegions: Int32Array.of(0, 1, -1),
		mesh: { r_xyz: Float32Array.of(1, 0, 0, 0, 1, 0) },
		elevation: Float32Array.of(0, 0),
	} as SerializedGenesisWorld
	const provinceCounts = MARKET_DISPLAY.provinceCounts(
		Int32Array.of(0, 1, 1, -1),
	)
	expect(Array.from(provinceCounts)).toEqual([1, 2, 0, 0])
	const names = ["Small market", "A longer market name", ""]
	const labels: SettlementLabelData = { names, provinceCounts, locations: null }
	const pools = createNationLabelPools(vi.fn())
	buildMapSettlementLabels(world, labels, 0, 0, pools.map)
	buildGlobeSettlementLabels(
		world,
		labels,
		new PerspectiveCamera(),
		pools.globe,
	)
	for (const [pool, baseSize] of [
		[pools.map, LABEL_FONT_SIZE_MAP],
		[pools.globe, LABEL_FONT_SIZE_GLOBE],
	] as const) {
		expect(pool.items[0].fontSize).toBe(
			baseSize * computeLabelScale(1, names[0]),
		)
		expect(pool.items[1].fontSize).toBe(
			baseSize * computeLabelScale(2, names[1]),
		)
		expect(pool.items[1].fontSize).toBeGreaterThan(pool.items[0].fontSize)
	}
	buildMapSettlementLabels(
		world,
		{ ...labels, provinceCounts: null },
		0,
		0,
		pools.map,
	)
	expect(pools.map.items[1].fontSize).toBe(SETTLEMENT_LABEL_FONT_SIZE_MAP)
})
