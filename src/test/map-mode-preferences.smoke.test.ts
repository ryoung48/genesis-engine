import { describe, expect, it } from "vitest"
import {
	DEFAULT_VIEW_PREFS,
	parseStoredViewPrefs,
} from "@/ui/genesis/generation/view-prefs"
import { getVisibleMapModeOptions } from "@/ui/genesis/shared/map-modes"

describe("Genesis map modes", () => {
	it("lists the standard map modes", () => {
		expect(getVisibleMapModeOptions().map(([mode]) => mode)).toEqual([
			"terrain",
			"temperature",
			"density",
			"borders",
			"economy",
			"timezone",
		])
	})

	it.each(["provinces", "earthProvinces"])("ignores saved %s modes", (mode) => {
		const prefs = parseStoredViewPrefs(
			JSON.stringify({ colorMode: mode, nationMode: mode }),
		)
		expect(prefs?.colorMode).toBe(DEFAULT_VIEW_PREFS.colorMode)
		expect(prefs?.nationMode).toBe(DEFAULT_VIEW_PREFS.nationMode)
	})

	it.each(["urban", "heritage"])("ignores a saved %s mode", (mode) => {
		const prefs = parseStoredViewPrefs(
			JSON.stringify({ colorMode: "population", societyMode: mode }),
		)
		expect(prefs?.colorMode).toBe("population")
		expect(prefs?.societyMode).toBe(DEFAULT_VIEW_PREFS.societyMode)
	})

	it("turns a saved trade flows mode into the markets map with the overlay on", () => {
		const prefs = parseStoredViewPrefs(
			JSON.stringify({ colorMode: "population", societyMode: "tradeFlows" }),
		)
		expect(prefs?.societyMode).toBe("markets")
		expect(prefs?.showTradeFlows).toBe(true)
		expect(
			parseStoredViewPrefs(JSON.stringify({ societyMode: "markets" }))
				?.showTradeFlows,
		).toBe(false)
	})
})
