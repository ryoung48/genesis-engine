import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { PLANET_TARGETS } from "@/model/starreach/apocalypse/targets"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import { WORLDS } from "@/model/starreach/worlds"
import type { ColonyOpRef, EffectRef, KillColonyRef, ModifierRef, OpinionRef, PopsKilledRef, SurviveRef, SympathyRef, TargetRef } from "@/model/starreach/apocalypse/types"

const TABLE = TABLES.apocalypse()
const CONSTANTS = TABLE.constants[0]
const DIPLOMACY = TABLES.diplomacy().constants[0]
const VICTIM_MODIFIER = "colossus-victim"
const GESTALT_ETHIC = "collective"
const SYMPATHETIC_ETHICS = ["equality", "fanatic-equality", "open", "fanatic-open"]
const SURVIVING_ARCHETYPES = ["lithoid", "robot", "machine"]
const MACHINE_ARCHETYPES = ["robot", "machine"]
const DEVOLVED_STRATUM = "residence"
const EXTERMINATUS_FLAG = "exterminatus"

function survives({ state, speciesId, ethic, who }: SurviveRef): boolean {
	const archetype = state.species[speciesId]?.archetype ?? "biological"
	if (who === "without-ethic") return ethic !== ""
	if (who === "machine") return !MACHINE_ARCHETYPES.includes(archetype)
	if (who === "non-infernal") return SURVIVING_ARCHETYPES.includes(archetype)
	return false
}

function killPops({ state, colony, who }: KillColonyRef): number {
	let killed = 0
	for (const group of colony.groups) {
		if (survives({ state, speciesId: group.speciesId, ethic: group.ethic, who })) continue
		killed += group.count
		group.count = 0
	}
	return killed
}

function destroyColony({ state, colony }: ColonyOpRef): void {
	const first = colony.groups[0]
	colony.groups = first === undefined ? [] : [{ ...first, count: 0 }]
	for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = 0
	for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = slot === "government" ? "default" : ""
	colony.buildings = []
	colony.queue = []
	colony.capitalTier = 0
	colony.occupier = COLONY.NO_OCCUPIER
	ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.colony === colony.id) })
	state.armies.planets = state.armies.planets.filter((planet) => planet.colony !== colony.id)
	if (!state.apocalypse.razed.includes(colony.id)) state.apocalypse.razed.push(colony.id)
}

function addModifier({ state, body, id, days }: ModifierRef): void {
	state.apocalypse.bodyModifiers = state.apocalypse.bodyModifiers.filter((entry) => entry.body !== body || entry.id !== id)
	state.apocalypse.bodyModifiers.push({ body, id, until: state.day + days })
}

function addDepositSet({ state, body }: TargetRef): void {
	const sets = TABLE.depositSets
	const pick = sets[EVENT_ROLLS.rng({ state, key: `apocalypse:deposits:${state.day}:${body}` }).randint(0, sets.length - 1)]!
	for (const id of pick.deposits) DEPOSITS.add({ deposits: state.worlds.deposits, body, id })
}

function applyEffect({ state, empire, row, body, colony, effect }: EffectRef): number {
	switch (effect.op) {
		case "kill-pops":
			return colony === undefined ? 0 : killPops({ state, colony, who: effect.who })
		case "destroy-colony":
			if (colony !== undefined) destroyColony({ state, colony })
			return 0
		case "set-class":
			WORLDS.changeClass({ state, body, to: effect.to, clearBlockers: false, rerollDeposits: effect.to === "volcanic" })
			return 0
		case "clear-deposits":
			DEPOSITS.clear({ deposits: state.worlds.deposits, body })
			return 0
		case "add-deposit-set":
			addDepositSet({ state, empire, row, body })
			return 0
		case "add-deposit":
			DEPOSITS.add({ deposits: state.worlds.deposits, body, id: effect.id })
			return 0
		case "body-modifier":
			addModifier({ state, body, id: effect.id, days: effect.days })
			return 0
		case "own-modifier":
			if (colony?.empire === empire) addModifier({ state, body, id: effect.id, days: effect.days })
			return 0
		case "convert-ethic":
			for (const group of colony?.groups ?? []) if (group.ethic !== "") group.ethic = effect.to
			return 0
		case "occupy":
			if (colony !== undefined && colony.empire !== empire && COLONY.totalPops({ groups: colony.groups }) > 0) colony.occupier = empire
			return 0
		case "devolve-pops":
			for (const group of colony?.groups ?? []) group.stratum = DEVOLVED_STRATUM
			return 0
	}
}

function sympathetic({ state, empire, victim, other }: SympathyRef): boolean {
	if (FEDERATIONS.of({ state, empire })?.members.includes(other) === true) return false
	const near = RELATIONS.hasContact({ state, a: other, b: empire }) || (victim >= 0 && RELATIONS.hasContact({ state, a: other, b: victim }))
	if (!near) return false
	const ethics = state.governments[other]!.ethics
	return (victim >= 0 && FEDERATIONS.of({ state, empire: victim })?.members.includes(other) === true) || ethics.some((ethic) => SYMPATHETIC_ETHICS.includes(ethic))
}

function react({ state, empire, victim, row, populated }: OpinionRef): void {
	const pick = (rows: string[]) => rows[populated ? 0 : Math.min(1, rows.length - 1)]!
	if (victim >= 0 && victim !== empire && ACTOR_ROSTER.kindOf({ state, empire: victim }) === "regular") {
		OPINION.add({ state, holder: victim, target: empire, modifier: pick(row.victimOpinion) })
		THREAT.add({ state, holder: victim, source: empire, amount: populated || row.victimOpinion.length === 1 ? DIPLOMACY.destructionThreatColony : DIPLOMACY.destructionThreatBarren })
	}
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === empire || other === victim || ACTOR_ROSTER.kindOf({ state, empire: other }) !== "regular") continue
		if (sympathetic({ state, empire, victim, other })) OPINION.add({ state, holder: other, target: empire, modifier: pick(row.otherOpinion) })
	}
}

function recordKills({ state, victim, killed }: PopsKilledRef): void {
	if (victim >= 0 && killed > 0) state.armies.ledger[victim]!.popsKilled += killed
}

function run({ state, empire, row, body }: TargetRef): number {
	const colony = PLANET_TARGETS.colonyOn({ state, body })
	const victim = PLANET_TARGETS.ownedBy({ state, body })
	let killed = 0
	for (const effect of row.effects) killed += applyEffect({ state, empire, row, body, colony, victim, effect })
	return killed
}

function apply({ state, empire, row, body }: TargetRef): void {
	const colony = PLANET_TARGETS.colonyOn({ state, body })
	const victim = PLANET_TARGETS.ownedBy({ state, body })
	const populated = colony !== undefined && COLONY.totalPops({ groups: colony.groups }) > 0
	const wasCapital = colony !== undefined && colony.capitalTier > 0
	const killed = run({ state, empire, row, body })
	recordKills({ state, victim: victim === empire ? -1 : victim, killed })
	SHROUD_OBJECTIVES.count({ state, empire: empire, objective: "kill-pop", amount: killed })
	if (populated && victim >= 0 && victim !== empire && !state.governments[victim]!.ethics.includes(GESTALT_ETHIC)) addModifier({ state, body, id: VICTIM_MODIFIER, days: CONSTANTS.victimDays })
	if (wasCapital) FLAGS.raise({ state, empire, flag: EXTERMINATUS_FLAG })
	react({ state, empire, victim, row, populated })
	state.apocalypse.shots.push({ day: state.day, empire, weapon: row.weapon, body, victim, populated })
	MODIFIERS.invalidate()
}

export const PLANET_EFFECTS = { apply, run, addModifier, destroyColony } // M45
