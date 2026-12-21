import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { LEADER_GATES } from "@/model/starreach/leaders/gates"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { ModifierGroup } from "@/model/starreach/tables/types"
import { TEXT } from "@/model/shared/text"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GOVERNMENT } from "@/model/starreach/government"
import { OUTLINER } from "@/model/starreach/outliner"
import { CELLS } from "@/model/starreach/panels/cells"
import type { LeaderCellParams, LeaderInfo, PanelCell, GovernmentItem, PanelParams, PanelSection, PanelView, RelicStatusParams } from "@/model/starreach/panels/types"
import { COST } from "@/model/starreach/research/cost"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { RESEARCH } from "@/model/starreach/research"
import { TABLES } from "@/model/starreach/tables"

const RELIC_SCORES = new Map(TABLES.relics().relics.map((row) => [row.id, row.score]))
const STOCK_ROWS = ["energy", "minerals", "food", "alloys", "consumer-goods", "unity", "influence", "trade", "physics", "society", "engineering", "minor-artifacts"] as const

function leaderInfo({ state, empire, leader }: LeaderCellParams): LeaderInfo {
	const scope = LEADER_GATES.scope({ state, empire, subject: leader, pool: false })
	return {
		id: leader.id,
		isRuler: leader.isRuler,
		isHeir: leader.isHeir,
		name: leader.name,
		role: leader.class,
		age: Math.floor(PROGRESSION.age({ state, leader })),
		level: leader.level,
		xp: Math.floor(leader.xp),
		ethic: CELLS.ethic(leader.ethic),
		assignment: [
			leader.isRuler ? "Ruler" : leader.isHeir ? "Heir" : "",
			leader.council || leader.assignment.kind !== "none" ? OUTLINER.assignment({ leader }) : "",
		].filter(Boolean).join(", ") || "Unassigned",
		traits: leader.traits.map((id) => {
			const row = PROGRESSION.TRAIT_BY_ID.get(id)
			const groups: [string, ModifierGroup][] = []
			if (row) {
				groups.push(["Leader", row.self], ["Council", row.council])
				for (const effect of row.effects) {
					if (effect.class === leader.class) groups.push([TEXT.capitalize(leader.class), effect.modifiers], ["Planet", effect.planet], ["Sector", effect.sector])
				}
			}
			const effects = groups.flatMap(([label, group]) => [
				...group.fixed.map(({ key, value }) => ({ scope: label, key, value, active: true })),
				...group.triggered.flatMap(({ when, modifiers }) => {
					const active = LEADER_GATES.holds({ scope, predicate: when })
					return modifiers.map(({ key, value }) => ({ scope: label, key, value, active }))
				}),
			])
			return { name: TEXT.titleCase(TEXT.words(id)), tier: TEXT.words(row?.tier ?? "trait"), rank: row?.rank ?? 1, effects }
		}),
	}
}

function leaderCell(leaders: LeaderInfo[]): PanelCell {
	return { text: leaders.map((leader) => leader.name).join(", ") || "none", explain: null, leaders }
}

function overview(params: PanelParams): PanelSection {
	const { state, empire } = params
	const government = state.governments[empire]!
	const { archetype, speciesClass } = state.species[empire]!
	const conditional = GOVERNMENT.conditionalEntries({ government, archetype, speciesClass })
	const names = TABLES.governmentNames()
	const type = state.empireTypes[empire]!
	const origin = TABLES.origins().origins.find((row) => row.id === type.origin)
	const authority = TABLES.authorities().authorities.find((row) => row.id === government.authority)
	const scope = { kind: "empire", empire } as const
	const colonies = state.colonies.filter((colony) => colony.empire === empire)
	const roster = state.leaders[empire]!.roster
	const leaders = roster.map((leader) => leaderInfo({ state, empire, leader }))
	return CELLS.pairs({
		heading: "Overview",
		pairs: [
			["Species", CELLS.speciesName(state.species[empire]!)],
			["Government", GOVERNMENT.name({ ...government, origin: state.empireTypes[empire]!.origin })],
			["Authority", CELLS.government([{
				kind: "authority", id: government.authority,
				name: names.authorities[government.authority] ?? TEXT.words(government.authority),
				effects: TABLES.sumModifiers(authority?.modifiers ?? []), start: [],
			}])],
			["Ethics", CELLS.ethicCell(government.ethics)],
			["Civics", CELLS.government(government.civics.map<GovernmentItem>((id) => ({
				kind: "civic", id, name: names.civics[id] ?? TEXT.words(id), start: [],
				effects: TABLES.sumModifiers([
					...(TABLES.civics().civics.find((row) => row.id === id)?.modifiers ?? []),
					...(conditional.get(id) ?? []),
				]),
			})))],
			["Origin", CELLS.government([{
				kind: "origin", id: type.origin, name: names.origins[type.origin] ?? TEXT.words(type.origin),
				effects: TABLES.sumModifiers(origin?.modifiers ?? []),
				start: origin?.start.filter((op) => EMPIRE_TYPES.holds({ state, empire, predicate: op.when })) ?? [],
			}])],
			["Ruler", leaderCell(leaders.filter((leader) => leader.isRuler))],
			...(government.termEndsDay < 0 ? [] : [["Next election or term end", CELLS.date({ day: government.termEndsDay })] as const]),
			["Leaders", leaderCell(leaders.filter((leader) => !leader.isRuler).sort((a, b) => Number(b.isHeir) - Number(a.isHeir)))],
			["Settled worlds", colonies.length],
			["Pops", colonies.reduce((sum, colony) => sum + colony.report.pops, 0)],
			["Fleet power", CELLS.explained({ text: CELLS.number(state.relations.strength[empire]!), request: { scope, key: "fleet-power" } })],
			["Empire size", CELLS.explained({ text: CELLS.number(COST.empireSize({ state, empire })), request: { scope, key: "empire-size" } })],
			["Naval capacity", CELLS.explained({ text: CELLS.number(NAVAL.cap({ state, empire })), request: { scope, key: "naval-cap" } })],
			["Claims held", state.claims.filter((claim) => claim.claimant === empire).length],
		],
	})
}

function stockpile(params: PanelParams): PanelSection {
	const { state, empire } = params
	const stock = state.stockpiles[empire]!
	const rows = STOCK_ROWS.map((resource) =>
		CELLS.row({
			cells: [
				CELLS.resource(resource),
				stock.resources[resource],
				stock.net[resource] === 0
					? CELLS.signed(0)
					: CELLS.explained({ text: CELLS.signed(stock.net[resource]), request: { scope: { kind: "empire", empire }, key: `income:${resource}` } }),
			],
		}),
	)
	return CELLS.section({ heading: "Stockpile and monthly net", columns: ["Resource", "Stock", "Net"], rows })
}

function relicStatus({ state, holding, relic }: RelicStatusParams): string {
	if (holding.active?.relic === relic && holding.active.endDay > state.day) return `active until ${CELLS.date({ day: holding.active.endDay })}`
	return state.day < holding.cooldownUntil ? `cooldown until ${CELLS.date({ day: holding.cooldownUntil })}` : "ready"
}

function relics(params: PanelParams): PanelSection {
	const { state, empire } = params
	const holding = state.relics.holdings[empire]
	const rows = (holding?.held ?? []).map((entry) => CELLS.row({ cells: [TEXT.words(entry.relic), CELLS.date({ day: entry.receivedDay }), RELIC_SCORES.get(entry.relic) ?? 0, relicStatus({ state, holding: holding!, relic: entry.relic })] }))
	return CELLS.section({ heading: "Relics", columns: ["Relic", "Received", "Score", "Status"], rows })
}

function research(params: PanelParams): PanelSection {
	const { state, empire } = params
	const rows = RESEARCH.AREAS.map((area) => {
		const progress = state.research[empire]!.areas[area]
		return CELLS.row({
			cells: [
				area,
				progress.current === "" ? "none" : CELLS.techLabel(progress.current),
				progress.progress,
				CELLS.explained({ text: "speed", request: { scope: { kind: "area", empire, area }, key: "research-speed" } }),
				progress.offers.map(CELLS.techLabel).join(", "),
			],
		})
	})
	return CELLS.section({ heading: "Research", columns: ["Area", "Current", "Progress", "Speed", "Offers"], rows })
}

function faction({ state, empire }: PanelParams): PanelSection {
	const record = ACTOR_ROSTER.recordOf({ state, empire })!
	const fleets = state.fleets.fleets.filter((fleet) => fleet.empire === empire)
	return CELLS.pairs({
		heading: "Faction",
		pairs: [
			["Kind", TEXT.capitalize(TEXT.words(record.kind))],
			["Type", TEXT.capitalize(record.type.replaceAll(/[-_]/g, " "))],
			["Fleets", fleets.length],
			["Ships", fleets.reduce((sum, fleet) => sum + fleet.ships.length, 0)],
			["Systems held", state.galaxy.systemOwner.filter((owner) => owner === empire).length],
		],
	})
}

function empire(params: PanelParams): PanelView {
	const { state, empire } = params
	const sections = ACTOR_ROSTER.listed(params) ? [overview(params), stockpile(params), distribution(params), relics(params)] : [faction(params)]
	return {
		...CELLS.view({ params, title: CELLS.empireName(params), sections }),
		worlds: OUTLINER.colonyRows(params),
		tree: { known: state.techs[empire]!, research: state.research[empire]!, factor: COST.empireFactor(params) },
	}
}

function tech(params: PanelParams): PanelView {
	const { state, empire: id } = params
	const known = new Set(state.techs[id]!)
	const table = TABLES.technology().techs
	const tally = new Map<string, { known: number; total: number }>()
	for (const entry of table) {
		const key = `${entry.area}|${entry.tier}`
		const found = tally.get(key) ?? { known: 0, total: 0 }
		found.total += 1
		if (known.has(entry.id)) found.known += 1
		tally.set(key, found)
	}
	const rows = [...tally.entries()]
		.map(([key, count]) => ({ area: key.split("|")[0]!, tier: Number(key.split("|")[1]), count }))
		.sort((a, b) => a.area.localeCompare(b.area) || a.tier - b.tier)
		.map(({ area, tier, count }) => CELLS.row({ cells: [area, tier, count.known, count.total] }))
	const recent = [...state.techs[id]!].slice(-12).reverse().map((tech) => CELLS.row({ cells: [CELLS.techLabel(tech)] }))
	const sections = [
		research(params),
		CELLS.section({ heading: "Technologies by area and tier", columns: ["Area", "Tier", "Known", "Total"], rows }),
		CELLS.section({ heading: "Latest known", columns: ["Technology"], rows: recent }),
	]
	return CELLS.view({ params, title: `${CELLS.empireName(params)} technology`, sections })
}

function traditions(params: PanelParams): PanelView {
	const { state, empire: id } = params
	const held = state.traditions[id]!
	const trees = held.trees.map((tree) => {
		const entries = TABLES.traditions().traditions.filter((entry) => entry.tree === tree)
		const taken = entries.filter((entry) => held.taken.includes(entry.id)).length
		return CELLS.row({ cells: [TEXT.words(tree), taken, entries.length] })
	})
	const perks = held.perks.map((perk) => CELLS.row({ cells: [TEXT.words(perk)] }))
	const sections = [
		CELLS.section({ heading: "Tradition trees", columns: ["Tree", "Taken", "Traditions"], rows: trees }),
		CELLS.section({ heading: "Ascension perks", columns: ["Perk"], rows: perks }),
	]
	return CELLS.view({ params, title: `${CELLS.empireName(params)} traditions`, sections })
}

function politics(params: PanelParams): PanelView {
	const { state, empire: id } = params
	const policies = Object.entries(state.policies[id]!.held).map(([group, option]) => CELLS.row({ cells: [TEXT.words(group), TEXT.words(option)] }))
	const edicts = state.edicts[id]!.active.map((edict) => CELLS.row({ cells: [TEXT.words(edict)] }))
	const factions = state.factions[id]!.list.map((faction) =>
		CELLS.row({ cells: [TEXT.words(faction.id), CELLS.ethicCell([faction.ethic]), faction.pops, faction.support, faction.approval] }),
	)
	const council = state.council[id]!
	const agendas = [
		CELLS.row({ cells: [council.agenda === "" ? "none" : TEXT.words(council.agenda), council.progress] }),
		...council.active.map((agenda) => CELLS.row({ cells: [`${TEXT.words(agenda.id)} (active)`, agenda.endsDay] })),
	]
	const sections = [
		CELLS.section({ heading: "Policies", columns: ["Policy", "Option"], rows: policies }),
		CELLS.section({ heading: "Edicts", columns: ["Edict"], rows: edicts }),
		CELLS.section({ heading: "Factions", columns: ["Faction", "Ethic", "Pops", "Support", "Approval"], rows: factions }),
		CELLS.section({ heading: "Council agenda", columns: ["Agenda", "Progress or ends"], rows: agendas }),
	]
	return CELLS.view({ params, title: `${CELLS.empireName(params)} politics`, sections })
}

function population({ state, empire: id }: PanelParams) {
	const pops = new Map<number, number>()
	for (const colony of state.colonies) {
		if (colony.empire !== id) continue
		for (const group of colony.groups) pops.set(group.speciesId, (pops.get(group.speciesId) ?? 0) + group.count)
	}
	return pops
}

function distribution(params: PanelParams) {
	const counts = [...population(params)].filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])
	const total = counts.reduce((sum, [, count]) => sum + count, 0)
	const rows = counts.map(([id, count]) => CELLS.row({
		cells: [CELLS.speciesName(params.state.species[id]!), count, (100 * count / total).toFixed(1) + "%"],
	}))
	return CELLS.section({ heading: "Pop distribution", columns: ["Species", "Pops", "Share"], rows })
}

function species(params: PanelParams): PanelView {
	const { state, empire: id } = params
	const pops = population(params)
	const rows = state.rights
		.filter((rights) => rights.empire === id)
		.map((rights) => {
			const entry = state.species[rights.species]!
			return CELLS.row({
				cells: [
					CELLS.speciesName(entry),
					TEXT.words(entry.form),
					entry.parents.map((parent) => state.species[parent]?.name ?? "").join(" and "),
					pops.get(rights.species) ?? 0,
					TEXT.words(rights.citizenship),
					TEXT.words(rights.livingStandard),
					TEXT.words(rights.purge),
					TEXT.words(rights.integration),
				],
			})
		})
	const flows = state.refugees.flows
		.filter((flow) => flow.to === id || flow.from === id)
		.slice(-10)
		.map((flow) => CELLS.row({ cells: [CELLS.date({ day: flow.day }), CELLS.speciesName(state.species[flow.species]!), flow.count, flow.from < 0 ? "outside" : CELLS.empireName({ state, empire: flow.from }), CELLS.empireName({ state, empire: flow.to })] }))
	const sections = [
		CELLS.section({ heading: "Species and rights", columns: ["Species", "Form", "Lineage", "Pops", "Citizenship", "Living standard", "Purge", "Integration"], rows }),
		CELLS.section({ heading: "Recent refugee flows", columns: ["Day", "Species", "Count", "From", "To"], rows: flows }),
	]
	return CELLS.view({ params, title: `${CELLS.empireName(params)} species`, sections })
}

export const PANEL_EMPIRE = { leaderInfo, empire, tech, traditions, politics, species }
