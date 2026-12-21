import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { FLAGS } from "@/model/starreach/flags"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import type { ColonyRef, EmpireRef, RecordRef, SituationRef, StateRef, ToxifyRow } from "@/model/starreach/frontiers/toxify/types"
import { POPS } from "@/model/starreach/pops"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { WORLDS } from "@/model/starreach/worlds"

const TABLE = TABLES.extremeFrontiers().toxify
const CONSTANTS = TABLE.constants[0]
const TYPE = "situation-toxify-world"
const CLIMATES = new Map(TABLE.climates.map((row) => [row.climate, row]))
const CLASSES = new Map(TABLE.classes.map((row) => [row.class, row]))
const CLASS_ROWS = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))

function capital({ state, empire }: EmpireRef): number {
	return state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.capitalTier - a.capitalTier || a.id - b.id)[0]?.id ?? -1
}

function aiMayStart({ state, colony }: ColonyRef): boolean {
	const { empire } = colony
	return capital({ state, empire }) !== colony.id && !state.situations.active.some((situation) => situation.type === TYPE && situation.empire === empire)
}

function recentFlag({ colony }: { colony: number }): string {
	return `recently_toxified_planet:${colony}`
}

function markRecent({ state, colony }: ColonyRef): void {
	FLAGS.of({ state, empire: colony.empire })[recentFlag({ colony: colony.id })] = state.day + CONSTANTS.recentDays
}

function recent({ state, colony }: ColonyRef): boolean {
	return FLAGS.value({ state, empire: colony.empire, flag: recentFlag({ colony: colony.id }) }) > state.day
}

function climateRows({ state, colony }: ColonyRef): ToxifyRow[] {
	const classId = state.worlds.bodies.classId[colony.body]!
	return [CLIMATES.get(CLASS_ROWS.get(classId)?.climate ?? ""), CLASSES.get(classId)].flatMap((row) => (row === undefined ? [] : [row]))
}

function start({ state, colony }: ColonyRef): void {
	markRecent({ state, colony })
}

function cycle({ state, situation }: SituationRef): void {
	const colony = state.colonies[situation.target]
	if (colony === undefined || recent({ state, colony })) return
	const held = state.worlds.deposits.deposits[colony.body]!
	const others = held.filter((id) => id !== CONSTANTS.displacement)
	const rng = EVENT_ROLLS.rng({ state, key: `toxify:${situation.id}:${state.day}` })
	if (others.length > 0) held.splice(held.indexOf(others[rng.randint(0, others.length - 1)]!), 1)
	DEPOSITS.add({ deposits: state.worlds.deposits, body: colony.body, id: CONSTANTS.displacement })
	situation.progress += CONSTANTS.cycleProgress
	markRecent({ state, colony })
	const where = { system: state.worlds.bodies.system[colony.body]!, body: colony.body }
	STORY_EFFECTS.apply({ state, empire: colony.empire, ops: [...TABLE.random, ...climateRows({ state, colony }).map((row) => row.income)], where, rng })
}

function resettle({ state, colony }: ColonyRef): void {
	const home = capital({ state, empire: colony.empire })
	if (home < 0 || home === colony.id) return
	for (const group of colony.groups) if (group.count > 0) POPS.addGroup({ state, colony: home, speciesId: group.speciesId, ethic: group.ethic, count: group.count })
}

function finish({ state, colony }: ColonyRef): void {
	const { body } = colony
	resettle({ state, colony })
	PLANET_EFFECTS.destroyColony({ state, colony })
	DEPOSITS.clear({ deposits: state.worlds.deposits, body })
	for (const row of climateRows({ state, colony })) DEPOSITS.add({ deposits: state.worlds.deposits, body, id: row.deposit })
	WORLDS.changeClass({ state, body, to: CONSTANTS.targetClass, clearBlockers: false, rerollDeposits: false })
}

function paid({ state, record }: RecordRef): void {
	const colony = state.colonies[record.target]
	if (colony === undefined || colony.empire !== record.empire) return
	finish({ state, colony })
}

function month({ state }: StateRef): void {
	for (const situation of state.situations.active) if (situation.type === TYPE) cycle({ state, situation })
	for (const record of state.situations.records) {
		if (record.type === TYPE && record.outcome === "complete" && record.end === state.day) paid({ state, record })
	}
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const TOXIFY = { registration, start, aiMayStart, TYPE }
