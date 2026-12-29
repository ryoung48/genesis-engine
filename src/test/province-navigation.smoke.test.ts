import { expect, it } from "vitest"
import { HISTORY } from "@/model/history/record"
import { SIM_RECORD } from "@/model/history/sim/record"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { FRAME } from "@/model/history/world-frame"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { PLACEMENT_REPORT } from "@/test/history-run/report/religion-placement"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import {
	buildDemographicDisplayData,
	buildHolySiteDisplayData,
} from "@/ui/genesis/hover/info-panel-model"
import {
	getReligionColorForProvince,
	getReligionIndexForProvince,
	getReligionTypeIndexForProvince,
} from "@/ui/genesis/political/religion-type"
import { LANGUAGE_DISPLAY } from "@/ui/genesis/shared/language-display"
import { PROVINCE_SELECTION } from "@/ui/genesis/shared/province-selection"
import type { HistoryTimeline } from "@/ui/genesis/view/types"
import { PROVINCE_WIKI } from "@/ui/genesis/wiki-bridge/province"

const SAMPLE_STRIDE = 53

it("routes Nations to the owner and all other modes to a province without requiring history", () => {
	const base = {
		province: 3,
		owner: 7,
		religion: null as number | null,
		culture: null as number | null,
		colorMode: "nations" as const,
		societyMode: "density" as const,
		toolActive: false,
	}
	expect(PROVINCE_SELECTION.clickTarget(base)).toEqual({
		kind: "nation",
		id: 7,
	})
	expect(PROVINCE_SELECTION.clickTarget({ ...base, owner: null })).toEqual({
		kind: "province",
		id: 3,
	})
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "precipitation" }),
	).toEqual({ kind: "province", id: 3 })
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "temperature" }),
	).toEqual({ kind: "province", id: 3 })
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, toolActive: true }).kind,
	).toBe("none")
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "tradeGoods" }),
	).toEqual({ kind: "province", id: 3 })
	expect(PROVINCE_SELECTION.clickTarget({ ...base, province: null }).kind).toBe(
		"none",
	)
	const religionMap = {
		...base,
		religion: 2,
		colorMode: "population" as const,
		societyMode: "religion" as const,
	}
	expect(PROVINCE_SELECTION.clickTarget(religionMap)).toEqual({
		kind: "religion",
		id: 2,
	})
	for (const fallback of [
		{ religion: -1 },
		{ religion: null },
		{ societyMode: "culture" as const },
		{ colorMode: "temperature" as const },
	])
		expect(
			PROVINCE_SELECTION.clickTarget({ ...religionMap, ...fallback }),
		).toEqual({ kind: "province", id: 3 })
	const cultureMap = {
		...base,
		culture: 4,
		colorMode: "population" as const,
		societyMode: "culture" as const,
	}
	expect(PROVINCE_SELECTION.clickTarget(cultureMap)).toEqual({
		kind: "culture",
		id: 4,
	})
	for (const fallback of [{ culture: -1 }, { culture: null }])
		expect(
			PROVINCE_SELECTION.clickTarget({ ...cultureMap, ...fallback }),
		).toEqual({ kind: "province", id: 3 })
})

it("shows the same religion for sampled provinces in the assignment, payload, frame arrays, hover and wiki", () => {
	const generated = WORLD_CACHE.generate({
		params: PLACEMENT_REPORT.worldParams({ leaderLevel: 3.15 }),
	})
	const world = generated as unknown as SerializedGenesisWorld
	const payload = structuredClone({
		religions: generated.religions,
		religionFamilies: generated.religionFamilies,
		religionTypes: generated.religionTypes,
	})
	const state = SIM_RECORD.buildProceduralState({ world, startTimeMs: 0 })
	const frame = HISTORY.frameAt({ state, timeMs: state.record.maxTimeMs })
	const render = FRAME.toRenderInputs({ frame })
	const history = { state, query: { frame } } as unknown as HistoryTimeline
	const religions = generated.religions
	if (!religions || !payload.religions || !generated.religionTypes)
		throw new Error("World has no religions")
	const name = (religion: number) => frame.religions[religion]?.name
	let sampled = 0
	for (
		let province = 0;
		province < religions.assignment.length;
		province += SAMPLE_STRIDE
	) {
		const religion = religions.assignment[province]
		expect(payload.religions.assignment[province]).toBe(religion)
		expect(frame.provinceReligion[province]).toBe(religion)
		expect(render.religionAssignment[province]).toBe(religion)
		expect(getReligionIndexForProvince(world, province)).toBe(religion)
		if (religion < 0) {
			expect(render.religionByProvince[province]).toBeNull()
			continue
		}
		sampled++
		expect(render.religionNames[religion]).toBe(name(religion))
		expect(render.religionByProvince[province]).toBe(
			frame.religions[religion].key,
		)
		expect(getReligionTypeIndexForProvince(world, province)).toBe(
			generated.religionTypes[religion],
		)
		const color = getReligionColorForProvince(world, province)
		expect(color).not.toBeNull()
		const hover = buildDemographicDisplayData({
			populationMode: "religion",
			colorMode: "nations",
			hoverProvince: province,
			world,
			unitSystem: "metric",
			getCultureName: () => "",
			getReligionName: name as (religion: number) => string,
			nationHeadcount: null,
			historyHoverOverride: undefined,
		})
		expect(hover?.value).toBe(name(religion))
		const wiki = PROVINCE_WIKI.describe({
			world,
			history,
			province,
			planetName: "Test",
			unitSystem: "metric",
			getProvinceName: () => "",
			onBack: () => undefined,
			onFocus: () => undefined,
			onOpenTerrain: () => undefined,
			onSelectNation: () => undefined,
			onSelectCulture: () => undefined,
			onSelectReligion: () => undefined,
			onSelectProvince: () => undefined,
		})
		const row = wiki?.societyLinks.find((entry) => entry.label === "Religion")
		expect(row?.name).toBe(name(religion))
	}
	expect(sampled).toBeGreaterThan(50)
}, 300_000)

it("names each culture's language after the heritage it speaks, which differs only for shifted cultures", () => {
	const generated = WORLD_CACHE.generate({
		params: PLACEMENT_REPORT.worldParams({ leaderLevel: 3.15 }),
	})
	const world = generated as unknown as SerializedGenesisWorld
	const shifted = new Set(
		generated.languageShift?.shifts.map((entry) => entry.culture),
	)
	const { cultures, heritages } = world
	if (!cultures || !heritages || !world.languages)
		throw new Error("World has no languages")
	expect(shifted.size).toBeGreaterThan(0)
	for (let culture = 0; culture < cultures.count; culture++) {
		if (cultures.size[culture] === 0) continue
		const speech = LANGUAGE_DISPLAY.speechHeritage({ world, culture })
		expect(speech).toBeGreaterThanOrEqual(0)
		expect(speech !== heritages.assignment[culture]).toBe(shifted.has(culture))
	}
}, 300_000)

it("names the owning religion in the hover rows of every seat and eminent holy site", () => {
	const generated = WORLD_CACHE.generate({
		params: PLACEMENT_REPORT.worldParams({ leaderLevel: 3.15 }),
	})
	const world = generated as unknown as SerializedGenesisWorld
	const { holySites } = generated
	if (!holySites) throw new Error("World has no holy sites")
	const name = (religion: number) => `Faith ${religion}`
	const rowsAt = (province: number) =>
		buildHolySiteDisplayData({
			world,
			hoverProvince: province,
			getReligionName: name,
		})
	const per = HOLY_SITES.sitesPerReligion
	let checked = 0
	for (let slot = 0; slot < holySites.sites.length; slot++) {
		const province = holySites.sites[slot]
		if (province < 0 || !holySites.eminent[slot]) continue
		const row = rowsAt(province).find((entry) => entry.label === "Holy site")
		expect(row?.value.split(", ")).toContain(name(Math.floor(slot / per)))
		checked++
	}
	for (let religion = 0; religion < holySites.headKind.length; religion++) {
		const kind = holySites.headKind[religion]
		if (kind === HOLY_SITES.headKind.none) continue
		const seat = holySites.religiousSeat[religion]
		const label =
			kind === HOLY_SITES.headKind.temporal
				? "Head"
				: holySites.landed[religion]
					? "Holy See"
					: "Seat"
		const row = rowsAt(seat).find((entry) => entry.label === label)
		expect(row?.value).toContain(`${label} of `)
		expect(row?.value).toContain(name(religion))
		checked++
	}
	expect(checked).toBeGreaterThan(50)
}, 300_000)
