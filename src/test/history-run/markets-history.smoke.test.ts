import { expect, it } from "vitest"
import { HISTORY } from "@/model/history/record"
import { TRANSLATOR } from "@/model/history/sim/record/translator"
import { FRAME } from "@/model/history/world-frame"
import { ROAD_HISTORY_FIXTURE } from "@/test/history-run/road-history-fixture"
import { parseStoredViewPrefs } from "@/ui/genesis/generation/view-prefs"
import { buildMarketDisplayData } from "@/ui/genesis/hover/info-panel-model"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { hasMarketData } from "@/ui/genesis/shared/population-mode-availability"
import {
	basinColor,
	UNOWNED_GRAY,
} from "@/ui/genesis/shared/region-colors/palette"

it("rebuilds markets from the census at each date", () => {
	const { engine, state, world } = ROAD_HISTORY_FIXTURE.create()
	const timeMs = TRANSLATOR.recordTime(engine.time)
	const { provinces } = world
	if (!provinces) throw new Error("fixture has no provinces")
	expect(state.record.marketGraph?.adjList).toEqual(provinces.adjList)
	expect(state.record.marketGraph?.adjList).not.toBe(provinces.adjList)

	const { provinceNation } = HISTORY.frameAt({ state, timeMs })
	const heldNeighbor = (province: number) =>
		provinces.adjList
			.subarray(
				provinces.adjOffset[province],
				provinces.adjOffset[province + 1],
			)
			.find((other) => provinceNation[other] >= 0)
	const capital = provinceNation.findIndex(
		(nation, province) => nation >= 0 && heldNeighbor(province) !== undefined,
	)
	const neighbor = heldNeighbor(capital) as number
	const initial = state.record.events.censuses[0]
	const urban = new Float32Array(provinces.count)
	urban[capital] = 4_000
	urban[neighbor] = 1_000
	const laterUrban = urban.slice()
	laterUrban[neighbor] = 8_000
	state.record.events.censuses = [
		{ ...initial, timeMs, urban },
		{ ...initial, timeMs: timeMs + 2, urban: laterUrban },
	]
	state.frameCache.clear()

	expect(HISTORY.frameAt({ state, timeMs: timeMs - 1 }).markets).toBeNull()
	const first = HISTORY.frameAt({ state, timeMs })
	expect(first.markets?.[neighbor]).toBe(capital)
	expect(FRAME.marketCount(first)).toBe(1)
	expect(
		first.markets?.some(
			(center, province) => center >= 0 && first.provinceNation[province] < 0,
		),
	).toBe(false)
	expect(
		HISTORY.frameAt({ state, timeMs: timeMs + 2 }).markets?.[capital],
	).toBe(neighbor)
	expect(HISTORY.frameAt({ state, timeMs }).markets?.[neighbor]).toBe(capital)

	state.record.marketGraph = null
	state.frameCache.clear()
	expect(HISTORY.frameAt({ state, timeMs }).markets).toBeNull()
})

it("shows markets with one color, a center name and a one-line hover", () => {
	const { world } = ROAD_HISTORY_FIXTURE.create()
	const displayed = {
		...world,
		markets: Int32Array.of(1, 1, -1),
		urbanPopulation: Float32Array.of(10, 4_200, 0),
		settlementRegions: Int32Array.of(0, 1, 2),
	}
	const params = {
		hoverProvince: 0,
		getProvinceName: (id: number) => `Settlement ${id}`,
	}
	expect(buildMarketDisplayData({ ...params, world })).toEqual([])
	expect(buildMarketDisplayData({ ...params, world: displayed })).toEqual([
		{ label: "Market", value: "Settlement 1", color: null },
	])
	expect(
		buildMarketDisplayData({ ...params, world: displayed, hoverProvince: 2 })[0]
			?.value,
	).toBe("Unserved")
	expect(Array.from(MARKET_DISPLAY.locations(displayed))).toEqual([-1, 1, -1])
	expect(
		MARKET_DISPLAY.names({
			world: displayed,
			provinceName: params.getProvinceName,
		}),
	).toEqual(["", "Settlement 1", ""])
	expect(MARKET_DISPLAY.colors(displayed)).toEqual([
		basinColor(1),
		basinColor(1),
		UNOWNED_GRAY,
	])
	expect(hasMarketData(displayed)).toBe(true)
	expect(parseStoredViewPrefs('{"societyMode":"markets"}')?.societyMode).toBe(
		"markets",
	)
})
