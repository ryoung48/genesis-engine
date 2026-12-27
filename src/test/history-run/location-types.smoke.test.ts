import { expect, it } from "vitest"
import { LOCATION_TYPES } from "@/model/history/location-types"
import type {
	LocationForm,
	LocationType,
} from "@/model/history/location-types/types"
import { HISTORY } from "@/model/history/record"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import { STATE } from "@/model/history/sim/engine/state"
import { TRANSLATOR } from "@/model/history/sim/record/translator"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { ROAD_HISTORY_FIXTURE } from "@/test/history-run/road-history-fixture"
import { LOCATION_DISPLAY } from "@/ui/genesis/shared/location-display"

it("gives every barony one type that suits its land, people and realm", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const frame = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time + STATE.yearMs),
	})
	const display = LOCATION_DISPLAY.of({ world, frame })!
	const { types, ground } = display
	const { locations, provinces } = display.world
	const byProvince = Array.from({ length: provinces.count }, () => ({
		types: [] as LocationType[],
		share: 0,
	}))
	for (let location = 0; location < locations.count; location++) {
		if (locations.size[location] === 0) continue
		const province = locations.locationProvince[location]
		const { type } = LOCATION_TYPES.entryOf({ types, location })
		byProvince[province].types.push(type)
		byProvince[province].share += ground.ruralShare[location]
		expect(locations.regionLocation[types.site[location]]).toBe(location)
	}
	const seen = new Set<LocationType>()
	byProvince.forEach(({ types: found, share }, province) => {
		if (found.length === 0) return
		for (const type of found) seen.add(type)
		expect(share).toBeCloseTo(1, 4)
		const nation = frame.nations.get(frame.provinceNation[province])
		const tribal =
			!nation || GOVERNMENT_CATALOG.familyOf(nation.government) === "tribal"
		const count = (type: LocationType) =>
			found.filter((other) => other === type).length
		expect(count("town")).toBeLessThanOrEqual(1)
		expect(count("castle")).toBeLessThanOrEqual(tribal ? 0 : 1)
		expect(count("tribal")).toBeLessThanOrEqual(tribal ? 1 : 0)
		if (provinces.desolate[province])
			expect(new Set(found)).toEqual(new Set(["wasteland"]))
		else if (
			frame.provinceStatus?.[province] === PROVINCE_STATUS.code.uninhabited
		)
			expect(new Set(found)).toEqual(new Set(["wild"]))
	})
	expect(seen).toEqual(
		new Set([
			"wasteland",
			"wild",
			"town",
			"temple",
			"castle",
			"tribal",
			"village",
		]),
	)
})

it("raises shrines first, then temples, and monasteries last", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const frame = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time + STATE.yearMs),
	})
	const sanctuariesAt = (leadingLevel: number) => {
		const { types } = LOCATION_DISPLAY.of({
			world,
			frame: {
				...frame,
				provinceTechLevel: frame.provinceTechLevel.map((level) =>
					Math.min(level, leadingLevel),
				),
			},
		})!
		const forms = new Map<number, LocationForm>()
		types.form.forEach((_, location) => {
			const { type, form } = LOCATION_TYPES.entryOf({ types, location })
			if (type === "temple") forms.set(location, form)
		})
		return forms
	}
	const early = sanctuariesAt(1.3)
	const middle = sanctuariesAt(2.2)
	const late = sanctuariesAt(2.3)
	expect(new Set(early.values())).toEqual(new Set(["shrine"]))
	expect(new Set(middle.values())).toContain("temple")
	expect(new Set(middle.values())).not.toContain("monastery")
	expect(new Set(late.values())).toContain("monastery")
	expect([...middle.keys()]).toEqual([...early.keys()])
	expect([...late.keys()]).toEqual([...early.keys()])
	for (const [location, form] of late)
		if (form !== "monastery") expect(middle.get(location)).toBe(form)
})

it("trades camps and strongholds for castles and monasteries when a tribal nation changes government", () => {
	const { state, engine, world } = ROAD_HISTORY_FIXTURE.create()
	const frame = HISTORY.frameAt({
		state,
		timeMs: TRANSLATOR.recordTime(engine.time + STATE.yearMs),
	})
	const formsUnder = (government: string) => {
		const { types } = LOCATION_DISPLAY.of({
			world,
			frame: {
				...frame,
				provinceTechLevel: frame.provinceTechLevel.map((level) =>
					Math.max(level, 3),
				),
				nations: new Map(
					Array.from(frame.nations, ([id, nation]) => [
						id,
						{ ...nation, government },
					]),
				),
			},
		})!
		const { locationProvince } = world.locations!
		return new Set(
			Array.from(types.form.keys())
				.filter(
					(location) => frame.provinceNation[locationProvince[location]] >= 0,
				)
				.map((location) => LOCATION_TYPES.entryOf({ types, location }).form),
		)
	}
	const tribal = Array.from(formsUnder("chiefdom"))
	expect(tribal).toContain("tribal_camp")
	expect(tribal).toContain("tribal_stronghold")
	expect(tribal).toContain("temple")
	expect(tribal).not.toContain("monastery")
	expect(
		tribal.some(
			(form) =>
				LOCATION_TYPES.entries.find((entry) => entry.form === form)?.type ===
				"castle",
		),
	).toBe(false)
	const feudal = Array.from(formsUnder("feudal_monarchy"))
	expect(feudal.some((form) => /^tribal_/.test(form))).toBe(false)
	expect(feudal).toContain("monastery")
	expect(feudal).toContain("keep")
	expect(feudal).toContain("castle")
})
