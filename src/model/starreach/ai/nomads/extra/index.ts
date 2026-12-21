import type { ExtraParams } from "@/model/starreach/ai/nomads/extra/types"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { COMBAT } from "@/model/starreach/combat"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { TABLES } from "@/model/starreach/tables"
import type { ArkshipKind } from "@/model/starreach/tables/types"

const C = TABLES.nomads().constants[0]
const BASE = 10 // megastructures/29_nomad_arkships.txt ai_weight factor = 10
const ETHIC_FACTOR = 1.25 // inline_scripts/megastructures/arkship_ai_weight_ethic.txt
const FANATIC_FACTOR = 1.5
const MACHINE_FACTOR = 1.5
const ETHICS: Record<ArkshipKind, string[]> = {
	civilian: ["pacifist", "xenophile", "spiritualist", "authoritarian", "xenophobe"],
	science: ["materialist", "pacifist", "egalitarian", "xenophile", "militarist"],
	military: ["militarist", "authoritarian", "xenophobe", "spiritualist", "materialist", "egalitarian"],
}
const MID_GAME_MILITARY = 1.25 // 29_nomad_arkships.txt military threat escalation
const CRISIS_MILITARY = 2
const END_GAME_MILITARY = 1.5

function countOf({ state, empire, kind }: ExtraParams): number {
	return state.actors.nomads.arkships.filter((arkship) => arkship.empire === empire && NOMAD_LEVELS.of({ level: arkship.level }).kind === kind).length
}

function upgradable({ state, empire }: Pick<ExtraParams, "state" | "empire">): boolean {
	return state.actors.nomads.arkships.some((arkship) => {
		const next = NOMAD_LEVELS.next({ level: arkship.level })
		return arkship.empire === empire && next !== undefined && PREREQUISITES.met({ state, empire, techs: next.prerequisites })
	})
}

function startingKind({ state, empire }: Pick<ExtraParams, "state" | "empire">): ArkshipKind {
	return NOMAD_LEVELS.of({ level: state.actors.nomads.arkships.find((arkship) => arkship.empire === empire)!.level }).kind
}

function weight({ state, empire, kind }: ExtraParams): number {
	const { nomads } = state.actors
	const owned = nomads.arkships.filter((arkship) => arkship.empire === empire).length
	const total = owned + nomads.builds.filter((build) => build.empire === empire).length
	const mother = nomads.arkships.find((arkship) => arkship.empire === empire)!
	if (total >= C.arkshipBuildCap || upgradable({ state, empire }) || COMBAT.hostileSystems({ state, empire }).has(mother.system)) return 0
	const ethics = state.governments[empire]!.ethics
	let value = BASE
	for (const ethic of ETHICS[kind]) {
		if (ethics.includes(`fanatic-${ethic}`)) value *= FANATIC_FACTOR
		else if (ethics.includes(ethic)) value *= ETHIC_FACTOR
	}
	const archetype = state.species[empire]!.archetype
	if (kind !== "civilian" && (archetype === "machine" || archetype === "robot")) value *= MACHINE_FACTOR
	const same = countOf({ state, empire, kind })
	if (same === 0) value *= 1.25
	if (same >= 2) value *= 0.5
	if (same >= 3) value *= 0.25
	if (startingKind({ state, empire }) === kind) value *= 1.5
	const mid = ACTOR_SCHEDULE.midYears({ state }) > 0
	if (total < 2) value *= mid ? 2 * 1.5 : 2
	if (total < 3) value *= mid ? 1.25 * 2 : 1.25
	if (total >= 4) value *= 0.5
	if (total >= 6) value *= 0.25
	if (kind === "military") {
		if (mid) value *= MID_GAME_MILITARY
		if (state.actors.crisis.spawnDay >= 0) value *= CRISIS_MILITARY
		if (ACTOR_SCHEDULE.endYears({ state }) > 0) value *= END_GAME_MILITARY
	}
	return value
}

export const AI_NOMAD_EXTRA = { weight }
