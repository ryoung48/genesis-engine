import { expect, it } from "vitest"
import { HISTORY } from "@/model/history/record"
import { RECORD_ROUTES } from "@/model/history/record/routes"
import { STATE } from "@/model/history/sim/engine/state"
import { TRANSLATOR } from "@/model/history/sim/record/translator"
import { FRAME } from "@/model/history/world-frame"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"
import { ROAD_HISTORY_FIXTURE } from "@/test/history-run/road-history-fixture"
import { buildSettlementLabelNames } from "@/ui/genesis/shared/label-names"
import { LOCATION_DISPLAY } from "@/ui/genesis/shared/location-display"

const RESOLVERS = {
	nation: () => "Nation",
	dynasty: () => "House",
	province: (p: number) => `Settlement ${p}`,
	culture: () => "Culture",
	heritage: () => "Heritage",
	religion: () => "Religion",
}

function sitesOf(params: Parameters<typeof LOCATION_DISPLAY.of>[0]) {
	const display = LOCATION_DISPLAY.of(params)
	expect(display).not.toBeNull()
	return LOCATION_DISPLAY.sites(display!).sites
}

it("marks both ends of every road, whatever type the place has", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const recorded = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time + STATE.yearMs),
	})
	const endpoints = RECORD_ROUTES.endpoints(recorded.routes)
	const { townMin } = SETTLEMENT_TUNING.at({ leaderLevel: engine.leaderLevel })
	const capitals = new Set(FRAME.toRenderInputs({ frame: recorded }).seeds)
	const province = [...endpoints].find((p) => !capitals.has(p))!
	const provincePopulationUrban = recorded.provincePopulationUrban.slice()
	provincePopulationUrban[province] = 0.8 * townMin
	const frame = { ...recorded, provincePopulationUrban }
	const labelsOf = (routeEndpoints: ReadonlySet<number>) =>
		buildSettlementLabelNames({
			world: { ...world, urbanPopulation: provincePopulationUrban },
			resolvers: RESOLVERS,
			routeEndpoints,
		})
	const marked = new Set(
		sitesOf({ world, frame }).flatMap((site) =>
			site.named ? [site.province] : [],
		),
	)
	const labels = labelsOf(endpoints)!
	for (const end of endpoints) expect(marked.has(end)).toBe(true)
	labels.forEach((name, p) => {
		if (name) expect(marked.has(p)).toBe(true)
	})
	expect(labels[province]).toBeTruthy()
	expect(labelsOf(new Set())![province]).toBe("")
})

it("moves the capital marker with the selected frame and clears extinct capitals", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const frame = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time),
	})
	const capitals = new Set(FRAME.toRenderInputs({ frame }).seeds)
	const nation = [...frame.nations.values()].find(
		({ capitalProvince }) =>
			capitalProvince >= 0 && world.settlementRegions![capitalProvince] >= 0,
	)!
	const oldCapital = nation.capitalProvince
	const newCapital = world.settlementRegions!.findIndex(
		(region, province) =>
			region >= 0 &&
			!capitals.has(province) &&
			!world.provinces!.desolate[province],
	)
	const { townMin } = SETTLEMENT_TUNING.at({ leaderLevel: engine.leaderLevel })
	const provincePopulationUrban = frame.provincePopulationUrban.slice()
	provincePopulationUrban[oldCapital] = townMin
	provincePopulationUrban[newCapital] = townMin
	const movedNations = new Map(frame.nations)
	movedNations.set(nation.id, { ...nation, capitalProvince: newCapital })
	const extinctNations = new Map(movedNations)
	extinctNations.delete(nation.id)
	const capitalMarkers = (nations: WorldFrame["nations"]) =>
		new Set(
			sitesOf({ world, frame: { ...frame, nations, provincePopulationUrban } })
				.filter((site) => site.icon.kind === "capital")
				.map((site) => site.province),
		)
	const before = capitalMarkers(frame.nations)
	expect(before.has(oldCapital)).toBe(true)
	expect(before.has(newCapital)).toBe(false)
	const moved = capitalMarkers(movedNations)
	expect(moved.has(oldCapital)).toBe(false)
	expect(moved.has(newCapital)).toBe(true)
	const extinct = capitalMarkers(extinctNations)
	expect(extinct.has(oldCapital)).toBe(false)
	expect(extinct.has(newCapital)).toBe(false)
})
