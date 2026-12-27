import { expect, it } from "vitest"
import { LOCATION_TYPES } from "@/model/history/location-types"
import { LOCATION_PEOPLE } from "@/model/history/location-types/people"
import { HISTORY } from "@/model/history/record"
import { STATE } from "@/model/history/sim/engine/state"
import { TRANSLATOR } from "@/model/history/sim/record/translator"
import { ROAD_HISTORY_FIXTURE } from "@/test/history-run/road-history-fixture"
import { LOCATION_DISPLAY } from "@/ui/genesis/shared/location-display"
import { createDisplayNames } from "@/ui/genesis/view/display-names"
import { LOCATION_WIKI } from "@/ui/genesis/wiki-bridge/location"

it("describes every barony, with the people of a province divided among its baronies", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const frame = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time + STATE.yearMs),
	})
	const display = LOCATION_DISPLAY.of({ world, frame })!
	const names = createDisplayNames(world)
	const naming = {
		getProvinceName: names.province,
		getLocationName: names.location,
	}
	const reasons = new Set<string>()
	let peopled = 0
	for (let province = 0; province < display.world.provinces.count; province++) {
		if (display.world.provinces.size[province] === 0) continue
		const locations = LOCATION_PEOPLE.locationsOf({
			world: display.world,
			province,
		})
		const pages = locations.map((location) => {
			reasons.add(LOCATION_TYPES.reasonOf({ types: display.types, location }))
			return LOCATION_WIKI.describe({
				...naming,
				display,
				world,
				location,
				backLabel: "Test",
				unitSystem: "metric",
				getRiverName: names.river,
				onBack: () => undefined,
				onFocus: () => undefined,
				onSelectProvince: () => undefined,
				onSelectNation: () => undefined,
				onSelectCulture: () => undefined,
				onSelectReligion: () => undefined,
			})!
		})
		const total = pages.reduce((sum, page) => sum + page.population, 0)
		expect(total).toBe(
			Math.round(
				frame.provincePopulation[province] +
					frame.provincePopulationUrban[province],
			),
		)
		if (total > 0) peopled++
		for (const page of pages) {
			expect(page.title).not.toBe("")
			expect(page.why).toMatch(/^[A-Z].*[^.]\.$/)
			expect(page.why).not.toMatch(/undefined|#|its nation|local/)
			expect(page.land.map(({ label }) => label)).toContain("Terrain")
			expect(page.religions.length).toBe(
				page.population > 0 && frame.provinceReligion[province] >= 0 ? 1 : 0,
			)
		}
		const places = LOCATION_WIKI.places({
			...naming,
			display,
			province,
			onSelectLocation: () => undefined,
		})
		expect(places.length).toBe(locations.length)
		if (display.world.settlementRegions[province] >= 0)
			expect(places[0].name).toBe(names.province(province))
	}
	expect(peopled).toBeGreaterThan(50)
	expect(reasons.size).toBeGreaterThan(8)
})
