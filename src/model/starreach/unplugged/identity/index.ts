import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { UNPLUGGED_AFTERMATH } from "@/model/starreach/unplugged/aftermath"
import { GRANTS } from "@/model/starreach/grants"
import type { Situation } from "@/model/starreach/situations/types"
import type { EmpireRef, SetVariableRef, ShiftRef, SituationRef, TraitRef, VariableRef } from "@/model/starreach/unplugged/identity/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.extremeFrontiers().unplugged
const CONSTANTS = TABLE.constants[0]
const IDENTITY = TABLE.identity
const TYPE = CONSTANTS.situation
const DISCOURAGE = `${TYPE}-discourage-change`
const EMBRACE = `${TYPE}-embrace-opinion`
const FINISHED_FLAG = "unplugged_has_finished_identity_situation_flag"
const DECYBERIZED_FLAG = "is_decyberized"
const CYBERIZED_FLAG = "is_cyberized"
const STAGE_ENDS = TABLES.situations().situations.find((entry) => entry.id === TYPE)!.stages.map((stage) => stage.end)
const FIRST_STAGE = 0
const SECOND_STAGE = 1
const LAST_STAGE_DEFAULT = 2
const OPTIONS = 2
const LEADER_TRAIT = "unplugged-cybernetic-positives-{step}" // 15_unplugged_traits.txt:40, 90, 138
const EMBRACE_SET = new Set(IDENTITY.embraceFactions)
const RESIST_SET = new Set(IDENTITY.resistFactions)

function key({ name }: Pick<VariableRef, "name">): string {
	return `unplugged_identity_${name}`
}

function read({ state, empire, name }: VariableRef): number {
	return FLAGS.value({ state, empire, flag: key({ name }) })
}

function write({ state, empire, name, value }: SetVariableRef): void {
	FLAGS.of({ state, empire })[key({ name })] = value
}

function start({ state, empire }: EmpireRef): void {
	write({ state, empire, name: "benefits", value: IDENTITY.startBenefits })
	write({ state, empire, name: "negatives", value: IDENTITY.startNegatives })
	write({ state, empire, name: "last", value: LAST_STAGE_DEFAULT })
	queue({ state, empire })
}

function queue({ state, empire }: EmpireRef): void {
	const extra = EVENT_ROLLS.rng({ state, key: `unplugged:identity:queue:${empire}:${state.day}` }).randint(0, IDENTITY.stageEventRandom)
	write({ state, empire, name: "next", value: state.day + IDENTITY.stageEventDays + extra })
}

function factionSign({ id, progress }: { id: string; progress: number }): number {
	if (EMBRACE_SET.has(id)) return 1
	if (RESIST_SET.has(id)) return -1
	if (id !== IDENTITY.statusQuoFaction) return 0
	if (progress < IDENTITY.statusQuoLow) return 1
	return progress > IDENTITY.statusQuoHigh ? -1 : 0
}

function factionTotal({ state, situation }: SituationRef): number {
	let total = 0
	for (const faction of state.factions[situation.empire]?.list ?? []) total += factionSign({ id: faction.id, progress: situation.progress }) * IDENTITY.factionChange * faction.support
	return total
}

function perkTotal({ state, situation }: SituationRef): number {
	const held = state.traditions[situation.empire]?.perks ?? []
	return IDENTITY.perks.filter((perk) => held.includes(perk)).length * IDENTITY.perkBonus
}

function clamp({ progress, total }: { progress: number; total: number }): number {
	const [lowFrom, lowTo, lowMin] = IDENTITY.settledLow
	const [highFrom, highTo, highMax] = IDENTITY.settledHigh
	let value = total
	if (progress > lowFrom && progress < lowTo) value = Math.max(value, lowMin)
	if (progress > highFrom && progress < highTo) value = Math.min(value, highMax)
	if (progress < IDENTITY.floorBelow) value = Math.max(value, 0)
	if (progress > IDENTITY.ceilingAbove) value = Math.min(value, 0)
	return value
}

function delta({ state, situation }: SituationRef): number {
	const recent = read({ state, empire: situation.empire, name: "recent" })
	let total = factionTotal({ state, situation }) + recent + perkTotal({ state, situation })
	if (situation.approach === DISCOURAGE) total *= 0.5
	if (situation.approach === EMBRACE) total *= 1.5
	return clamp({ progress: situation.progress, total })
}

function stageOf({ progress }: { progress: number }): number {
	const found = STAGE_ENDS.findIndex((end) => progress < end)
	return found < 0 ? STAGE_ENDS.length - 1 : found
}

function active({ state, empire }: EmpireRef): Situation | undefined {
	return state.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)
}

function decay({ state, empire }: EmpireRef): void {
	const value = read({ state, empire, name: "recent" }) * IDENTITY.eventsDecay
	write({ state, empire, name: "recent", value: Math.abs(value) < IDENTITY.eventsZeroBand ? 0 : value })
}

function track({ state, empire, stage }: EmpireRef & { stage: number }): void {
	const last = read({ state, empire, name: "last" })
	if (last === stage + 1) write({ state, empire, name: "same", value: read({ state, empire, name: "same" }) + 1 })
	else {
		write({ state, empire, name: "different", value: read({ state, empire, name: "different" }) + 1 })
		write({ state, empire, name: "same", value: 0 })
	}
	write({ state, empire, name: "last", value: stage + 1 })
	if (read({ state, empire, name: "same" }) === IDENTITY.sameStageMonths) {
		write({ state, empire, name: "different", value: 0 })
		FLAGS.raise({ state, empire, flag: "unplugged_faction_allowed" })
	}
	if (read({ state, empire, name: "different" }) > IDENTITY.differentStageSwitches) {
		write({ state, empire, name: "different", value: 0 })
		FLAGS.raise({ state, empire, flag: "unplugged_faction_allowed" })
	}
}

function holders({ state, empire, trait }: EmpireRef & { trait: string }): Set<number> {
	const found = new Set<number>()
	for (const colony of state.colonies) if (colony.empire === empire) for (const group of colony.groups) if (state.species[group.speciesId]?.traits.includes(trait)) found.add(group.speciesId)
	return found
}

function traitId({ family, step }: { family: string; step: number }): string {
	return `${IDENTITY.traitPrefix}${family}-${step}`
}

function swap({ state, empire, family, to }: TraitRef & { to: number }): void {
	const wanted = traitId({ family, step: to })
	const others = [1, 2, 3].filter((step) => step !== to).map((step) => traitId({ family, step }))
	const species = new Set<number>()
	for (const trait of others) for (const id of holders({ state, empire, trait })) species.add(id)
	for (const id of species) {
		const traits = state.species[id]!.traits.filter((held) => !others.includes(held))
		if (!traits.includes(wanted)) traits.push(wanted)
		state.species[id]!.traits = traits
	}
}

function strip({ state, empire, family }: TraitRef): void {
	const all = [1, 2, 3].map((step) => traitId({ family, step }))
	for (const trait of all) for (const id of holders({ state, empire, trait })) state.species[id]!.traits = state.species[id]!.traits.filter((held) => !all.includes(held))
}

function updateFamily({ state, empire, family }: TraitRef): void {
	const level = read({ state, empire, name: family === "positives" ? "benefits" : "negatives" })
	const main = state.species[empire]!.traits
	const decyberized = main.includes(IDENTITY.decyberized)
	const changed = (level === 2 && !main.includes(traitId({ family, step: 2 }))) || (level === 1 && !main.includes(traitId({ family, step: 1 }))) || (level === 0 && holders({ state, empire, trait: traitId({ family, step: 1 }) }).size + holders({ state, empire, trait: traitId({ family, step: 2 }) }).size > 0)
	if (level === 2 && !main.includes(traitId({ family, step: 2 }))) swap({ state, empire, family, to: 2 })
	if (level === 1 && !main.includes(traitId({ family, step: 1 }))) swap({ state, empire, family, to: 1 })
	if (level === 0) strip({ state, empire, family })
	if (family === "positives" && changed && !decyberized) UNPLUGGED_AFTERMATH.queue({ state, empire })
}

function cybernetic({ state, empire }: EmpireRef): Set<number> {
	const found = new Set<number>()
	for (const family of IDENTITY.traitFamilies) for (const step of [1, 2, 3]) for (const id of holders({ state, empire, trait: traitId({ family, step }) })) found.add(id)
	return found
}

function commanderTrait({ state, empire }: EmpireRef): string | undefined {
	const main = state.species[empire]?.traits ?? []
	const step = [3, 2, 1].find((candidate) => main.includes(traitId({ family: "positives", step: candidate })))
	return step === undefined ? undefined : LEADER_TRAIT.replace("{step}", String(step))
}

function refreshCommanders({ state, empire }: EmpireRef): void {
	const wanted = commanderTrait({ state, empire })
	const all = [1, 2, 3].map((step) => LEADER_TRAIT.replace("{step}", String(step)))
	for (const leader of state.leaders[empire]?.roster ?? []) {
		if (leader.class !== "commander" || leader.isRuler) continue
		const kept = leader.traits.filter((held) => !all.includes(held))
		leader.traits = wanted === undefined ? kept : [...kept, wanted]
	}
}

function updateTraits({ state, empire }: EmpireRef): void {
	const species = cybernetic({ state, empire })
	for (const family of IDENTITY.traitFamilies) updateFamily({ state, empire, family })
	refreshCommanders({ state, empire })
	if (read({ state, empire, name: "benefits" }) !== 0 || read({ state, empire, name: "negatives" }) !== 0 || state.species[empire]!.traits.includes(IDENTITY.decyberized)) return
	for (const id of species) if (!state.species[id]!.traits.includes(IDENTITY.decyberized)) state.species[id]!.traits.push(IDENTITY.decyberized)
}

function step({ state, empire, name }: VariableRef): void {
	write({ state, empire, name, value: read({ state, empire, name }) - 1 })
}

function finish({ state, situation }: SituationRef): void {
	FLAGS.raise({ state, empire: situation.empire, flag: FINISHED_FLAG })
	situation.ending = "destroy"
}

function pays({ state, empire }: EmpireRef): boolean {
	return state.stockpiles[empire]!.resources.influence >= IDENTITY.changeTrendInfluence
}

function choosesCost({ state, empire, event }: EmpireRef & { event: string }): boolean {
	if (!pays({ state, empire })) return false
	return EVENT_ROLLS.rng({ state, key: `unplugged:identity:option:${empire}:${event}:${state.day}` }).random() < 1 / OPTIONS
}

function decyberize({ state, situation, both }: SituationRef & { both: boolean }): void {
	const { empire } = situation
	step({ state, empire, name: "negatives" })
	if (both) step({ state, empire, name: "benefits" })
	updateTraits({ state, empire })
}

function stageOne({ state, situation, event }: SituationRef & { event: string }): void {
	const { empire } = situation
	const last = event === IDENTITY.stageOneEvents[2]
	decyberize({ state, situation, both: true })
	if (last) FLAGS.raise({ state, empire, flag: DECYBERIZED_FLAG })
	if (last) finish({ state, situation })
}

function stageThree({ state, situation, event }: SituationRef & { event: string }): void {
	const { empire } = situation
	decyberize({ state, situation, both: false })
	if (event !== IDENTITY.stageThreeEvents[2]) return
	FLAGS.raise({ state, empire, flag: CYBERIZED_FLAG })
	finish({ state, situation })
}

function stageTwo({ state, situation, event }: SituationRef & { event: string }): void {
	if (event !== IDENTITY.stageTwoEvents[2]) return
	GRANTS.apply({ state, empire: situation.empire, income: [{ resource: IDENTITY.unityReward.resource, mult: IDENTITY.unityReward.mult, min: IDENTITY.unityReward.min, max: IDENTITY.unityReward.max }], flat: [] })
	finish({ state, situation })
}

function pick({ state, empire, stage }: EmpireRef & { stage: number }): string {
	const events = [IDENTITY.stageOneEvents, IDENTITY.stageTwoEvents, IDENTITY.stageThreeEvents][stage]!
	if (stage === SECOND_STAGE) {
		write({ state, empire, name: "neutral", value: read({ state, empire, name: "neutral" }) + 1 })
		const seen = read({ state, empire, name: "neutral" })
		return events[Math.min(seen, events.length) - 1]!
	}
	const level = read({ state, empire, name: stage === FIRST_STAGE ? "benefits" : "negatives" })
	return events[level === 3 ? 0 : level === 2 ? 1 : 2]!
}

function stageEvent({ state, situation }: SituationRef): void {
	const { empire } = situation
	const stage = stageOf({ progress: situation.progress })
	const event = pick({ state, empire, stage })
	if (stage !== SECOND_STAGE && choosesCost({ state, empire, event })) state.stockpiles[empire]!.resources.influence -= IDENTITY.changeTrendInfluence
	else if (stage === FIRST_STAGE) stageOne({ state, situation, event })
	else if (stage === SECOND_STAGE) stageTwo({ state, situation, event })
	else stageThree({ state, situation, event })
	if (situation.ending === "running") queue({ state, empire })
}

function month({ state, empire }: EmpireRef): void {
	const situation = active({ state, empire })
	if (situation === undefined) return
	decay({ state, empire })
	track({ state, empire, stage: stageOf({ progress: situation.progress }) })
	if (state.day >= read({ state, empire, name: "next" })) stageEvent({ state, situation })
}

function shift({ state, empire, amount }: ShiftRef): boolean {
	if (active({ state, empire }) === undefined) return false
	write({ state, empire, name: "recent", value: read({ state, empire, name: "recent" }) + amount })
	return true
}

export const UNPLUGGED_IDENTITY = { start, delta, month, active, shift, commanderTrait, refreshCommanders }
