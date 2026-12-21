import { COLONY } from "@/model/starreach/colonies"
import { TEXT } from "@/model/shared/text"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { CRIME } from "@/model/starreach/crime"
import { ECONOMY } from "@/model/starreach/economy"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import type { ResourceId, ResourceStock } from "@/model/starreach/economy/types"
import { EXPLAIN } from "@/model/starreach/explain"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { Colony } from "@/model/starreach/colonies/types"
import { ZONES } from "@/model/starreach/colonies/zones"
import { COLONY_NAMES } from "@/model/starreach/colonies/names"
import { NAMES } from "@/model/starreach/names"
import { CELLS } from "@/model/starreach/panels/cells"
import type { AmountsParams, ColonyKeyParams, ColonySectionParams, ExplainedParams, MonthlyParams, SharesParams, TabbedParams, ZoneCardParams } from "@/model/starreach/panels/colony/types"
import type { BuildingTile, BuildingZone, BuildingZoneStatus, DistrictCard, JobStratum, JobTile, ResourceAmount, PanelParams, PanelSection, PanelView } from "@/model/starreach/panels/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"

const SUMMARY = "Summary"
const POPULATION = "Population"
const CATEGORIES = ["ruler", "specialist", "worker"]
const CATEGORY_NAMES: Record<string, string> = { civilian: "Civilians", ruler: "Elites", specialist: "Specialists", worker: "Workers", other: "Other jobs" }
const FLOW_EPSILON = 0.05
const JOB_NAMES: Record<string, string> = { "researcher:physics": "Physicist", "researcher:society": "Biologist", "researcher:engineering": "Engineer" }

function request({ colony, key }: ColonyKeyParams) {
	return { scope: { kind: "colony", colony: colony.id } as const, key }
}

function tabbed({ section, tab }: TabbedParams): PanelSection {
	return { ...section, tab }
}

function explained({ colony, key, text }: ExplainedParams) {
	return CELLS.explained({ text, request: request({ colony, key }) })
}

function monthly({ state, colony, key }: MonthlyParams) {
	const total = MODIFIERS.sumOf(EXPLAIN.lines({ state, ...request({ colony, key }) }))
	return explained({ colony, key, text: `${CELLS.signed(total)} / month` })
}

function assembles({ state, colony }: ColonySectionParams): boolean {
	return EXPLAIN.lines({ state, ...request({ colony, key: "pop-assembly" }) }).length > 0
}

function stats({ state, colony }: ColonySectionParams): PanelSection {
	const { report, stability } = colony
	const deviancy = CRIME.gestalt({ state, colony })
	return CELLS.pairs({
		heading: "Planet status",
		pairs: [
			["Stability", explained({ colony, key: "stability", text: CELLS.number(stability.value) })],
			[deviancy ? "Deviancy" : "Crime", explained({ colony, key: deviancy ? "deviancy-level" : "crime-level", text: CELLS.number(stability.crime) })],
			["Free housing", CELLS.number(report.housing - GROWTH.housingUsed({ state, colony }))],
			["Free amenities", explained({ colony, key: "amenities", text: CELLS.number(stability.amenities - stability.use) })],
			["Free jobs", CELLS.number(report.openJobs)],
			["Civilians", CELLS.number(report.unemployed.reduce((sum, value) => sum + value, 0))],
		],
	})
}

function pops({ state, colony }: ColonySectionParams): PanelSection {
	return CELLS.pairs({
		heading: "Pops",
		pairs: [
			["Pops", explained({ colony, key: "pop-count", text: CELLS.number(colony.report.pops) })],
			...(GROWTH.grows({ state, colony }) ? [["Growing", monthly({ state, colony, key: "organic-pop-growth" })] as const] : []),
			...(assembles({ state, colony }) ? [["Assembling", monthly({ state, colony, key: "pop-assembly" })] as const] : []),
		],
	})
}

function planet({ state, colony }: ColonySectionParams): PanelSection {
	const designation = SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.designation ?? ""
	return CELLS.pairs({
		heading: "Colony",
		pairs: [
			["Designation", designation === "" ? "None" : TEXT.titleCase(TEXT.words(designation))],
			["Capital tier", colony.capitalTier],
			["Ascension tier", colony.ascensionTier],
			...(colony.occupier < 0 ? [] : [["Occupied by", state.galaxy.empireNames[colony.occupier]!] as const]),
		],
	})
}

function words(id: string): string {
	return TEXT.titleCase(TEXT.words(id))
}

function zoneCard({ state, colony, slot }: ZoneCardParams): BuildingZone {
	const zoned = colony.zones[slot]
	const queuedZone = colony.queue.find((item) => item.kind === "zone" && item.slot === slot)
	const id = zoned !== "" ? zoned : (queuedZone?.target ?? "")
	const name = id === "" ? "No zone" : slot === "government" ? "Government" : COLONY_NAMES.zone(id)
	const status: BuildingZoneStatus = zoned !== "" ? "zoned" : queuedZone !== undefined ? "queued" : ZONES.slotOpen({ state, colony, slot }) ? "open" : "locked"
	const built = colony.buildings.filter((building) => building.slot === slot).map((building): BuildingTile => ({ name: COLONY_NAMES.building(building.id), status: "built", days: 0 }))
	const queued = colony.queue
		.filter((item) => item.kind === "building" && item.slot === slot)
		.map((item): BuildingTile => ({ name: COLONY_NAMES.building(item.target), status: "queued", days: item.remaining }))
	const max = ZONES.row(id)?.maxBuildings ?? 0
	const empty = Array.from({ length: Math.max(0, max - built.length - queued.length) }, (): BuildingTile => ({ name: "", status: "empty", days: 0 }))
	return { slot, zone: name, status, days: queuedZone?.remaining ?? 0, tiles: [...built, ...queued, ...empty] }
}

function districts({ state, colony }: ColonySectionParams): PanelSection {
	const caps = COLONY.districtCaps({ state, colony: colony.id })
	const usage = COLONY.districtUsage({ state, colony: colony.id })
	const cards = COLONY.DISTRICT_TYPES.filter((type) => caps[type] > 0 || colony.districts[type] > 0).map(
		(type): DistrictCard => ({
			title: `${words(type)} Districts`,
			name: COLONY_NAMES.district({ state, colony: colony.id, district: type }),
			built: colony.districts[type],
			queued: colony.queue.filter((item) => item.kind === "district" && item.target === type).length,
			max: caps[type],
			zones: COLONY.ZONE_SLOTS.filter((slot) => ZONES.slotRow(slot).district === type).map((slot) => zoneCard({ state, colony, slot })),
		}),
	)
	return { ...CELLS.section({ heading: `Districts and buildings ${usage.built} / ${usage.slots}`, columns: [], rows: [] }), districtCards: cards }
}

function queue(colony: Colony): PanelSection {
	const rows = colony.queue.map((item) => CELLS.row({ cells: [TEXT.titleCase(TEXT.words(item.target)), TEXT.words(item.kind), item.remaining] }))
	return CELLS.section({ heading: "Build queue", columns: ["Item", "Kind", "Days"], rows })
}

function production({ state, colony }: ColonySectionParams): PanelSection[] {
	const flows = RESOURCE_STOCK.zero()
	ECONOMY.colonyFlows({ state, colony, flows, kind: state.empireTypes[colony.empire]!.kind })
	const entries = (Object.entries(flows) as [ResourceId, number][]).filter(([, amount]) => Math.abs(amount) >= FLOW_EPSILON)
	const rows = (sign: number) =>
		entries
			.filter(([, amount]) => amount * sign > 0)
			.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
			.map(([resource, amount]) => CELLS.row({ cells: [CELLS.resource(resource), CELLS.signed(amount)] }))
	return [
		CELLS.section({ heading: "Production", columns: ["Resource", "Monthly"], rows: rows(1) }),
		CELLS.section({ heading: "Deficit", columns: ["Resource", "Monthly"], rows: rows(-1) }),
	]
}

function amounts({ flows, sign }: AmountsParams): ResourceAmount[] {
	return (Object.entries(flows) as [ResourceId, number][])
		.filter(([, amount]) => amount * sign >= FLOW_EPSILON)
		.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
		.map(([resource, amount]) => ({ resource, amount }))
}

function jobs({ state, colony }: ColonySectionParams): PanelSection {
	const byJob = new Map<string, ResourceStock>()
	MODIFIERS.frozen(() => ECONOMY.colonyFlows({ state, colony, flows: RESOURCE_STOCK.zero(), kind: state.empireTypes[colony.empire]!.kind, byJob }))
	const names = JOB_VARIANTS.names({ state, colony })
	const strata = new Map<string, { tiles: Map<string, JobTile>; upkeep: ResourceStock; output: ResourceStock }>()
	for (const [job, capacity] of Object.entries(colony.report.capacity)) {
		if (capacity <= 0) continue
		const category = ECONOMY.JOBS.get(job as keyof typeof colony.report.capacity)?.category ?? "other"
		const stratum = strata.get(category) ?? { tiles: new Map(), upkeep: RESOURCE_STOCK.zero(), output: RESOURCE_STOCK.zero() }
		const name = names.has(job) ? TEXT.titleCase(TEXT.words(names.get(job)!)) : (JOB_NAMES[job] ?? TEXT.titleCase(TEXT.words(job)))
		const tile = stratum.tiles.get(name) ?? { name, icon: job, filled: 0, capacity: 0 }
		tile.filled += colony.report.filled[job as keyof typeof colony.report.filled] ?? 0
		tile.capacity += capacity
		for (const [resource, amount] of Object.entries(byJob.get(job) ?? {}) as [ResourceId, number][]) {
			if (amount < 0) stratum.upkeep[resource] += amount
			else stratum.output[resource] += amount
		}
		stratum.tiles.set(name, tile)
		strata.set(category, stratum)
	}
	const civilians = colony.report.unemployed.reduce((sum, value) => sum + value, 0)
	if (civilians > 0) {
		strata.set("civilian", {
			tiles: new Map([["Civilian", { name: "Civilian", icon: "civilian", filled: civilians, capacity: civilians }]]),
			upkeep: RESOURCE_STOCK.zero(),
			output: RESOURCE_STOCK.zero(),
		})
	}
	for (const [category, stratum] of strata) {
		for (const [resource, amount] of Object.entries(byJob.get(`pop:${category}`) ?? {}) as [ResourceId, number][]) {
			if (amount < 0) stratum.upkeep[resource] += amount
			else stratum.output[resource] += amount
		}
	}
	const cards = [...CATEGORIES, "other", "civilian"]
		.filter((category) => strata.has(category))
		.map((category): JobStratum => {
			const stratum = strata.get(category)!
			const tiles = [...stratum.tiles.values()]
			return {
				name: CATEGORY_NAMES[category]!,
				filled: tiles.reduce((sum, tile) => sum + tile.filled, 0),
				capacity: tiles.reduce((sum, tile) => sum + tile.capacity, 0),
				jobs: tiles,
				upkeep: amounts({ flows: stratum.upkeep, sign: -1 }),
				output: amounts({ flows: stratum.output, sign: 1 }),
			}
		})
	return { ...CELLS.section({ heading: "Jobs", columns: [], rows: [] }), strata: cards }
}

function demographics({ state, colony }: ColonySectionParams): PanelSection {
	return CELLS.pairs({
		heading: "Demographics",
		pairs: [
			["Approval", explained({ colony, key: "happiness", text: CELLS.number(100 * colony.stability.happiness) + "%" })],
			...(GROWTH.grows({ state, colony }) ? [["Growing", monthly({ state, colony, key: "organic-pop-growth" })] as const] : []),
			...(assembles({ state, colony }) ? [["Assembling", monthly({ state, colony, key: "pop-assembly" })] as const] : []),
			["Civilians", CELLS.number(colony.report.unemployed.reduce((sum, value) => sum + value, 0))],
		],
	})
}

function shares({ colony, heading, keyOf }: SharesParams): PanelSection {
	const total = Math.max(1, colony.report.pops)
	const counts = new Map<string, number>()
	for (const group of colony.groups) counts.set(keyOf(group), (counts.get(keyOf(group)) ?? 0) + group.count)
	const rows = [...counts]
		.sort((a, b) => b[1] - a[1])
		.map(([name, count]) => CELLS.row({ cells: [name, CELLS.number(count), `${CELLS.number((100 * count) / total)}%`] }))
	return CELLS.section({ heading, columns: [heading === "Species" ? "Species" : "Ethic", "Pops", "Share"], rows })
}

function groups({ state, colony }: ColonySectionParams): PanelSection {
	const rows = colony.groups.map((group) =>
		CELLS.row({
			cells: [
				CELLS.speciesName(state.species[group.speciesId]!),
				TEXT.words(group.stratum),
				CELLS.number(group.count),
				CELLS.explained({
					text: CELLS.number(100 * GROWTH.habitability({ state, colony, group })) + "%",
					request: { scope: { kind: "group", empire: colony.empire, colony: colony.id, species: group.speciesId, ethic: group.ethic }, key: "habitability" },
				}),
			],
		}),
	)
	return CELLS.section({ heading: "Pop groups", columns: ["Species", "Stratum", "Pops", "Habitability"], rows })
}

function colony(params: PanelParams): PanelView {
	const { state } = params
	const found = params.subject < 0 ? state.colonies.find((entry) => entry.empire === params.empire) : state.colonies[params.subject]
	const title = found === undefined ? "Colony" : `${NAMES.settlement(state.worlds.bodies.homeEmpire[found.body]! >= 0)}: ${NAMES.body({ state, body: found.body })}`
	if (found === undefined) return CELLS.view({ params, title, sections: [] })
	const ref = { state, colony: found }
	const summary = [stats(ref), pops(ref), planet(ref), districts(ref), queue(found), ...production(ref)]
	const population = [
		jobs(ref),
		demographics(ref),
		shares({ colony: found, heading: "Species", keyOf: (group) => state.species[group.speciesId]!.name }),
		shares({ colony: found, heading: "Ethos", keyOf: (group) => (group.ethic === "" ? "None" : CELLS.ethic(group.ethic)) }),
		groups(ref),
	]
	return CELLS.view({
		params,
		title,
		sections: [...summary.map((section) => tabbed({ section, tab: SUMMARY })), ...population.map((section) => tabbed({ section, tab: POPULATION }))],
	})
}

export const PANEL_COLONY = { colony }
