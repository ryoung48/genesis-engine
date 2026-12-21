import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { SealEmpireRef, SealWeightRef } from "@/model/starreach/ai/megastructures/seal/types"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import { SHROUD_SEAL } from "@/model/starreach/shroud/seal"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.auras().constants[0]
const COVENANT = "end-of-the-cycle"
const ADOPTED_TRADITIONS = ["psionics-adopt", "psionics-shroud-adopt"] // common/scripted_triggers/08_scripted_triggers_shroud.txt:42-47

function isPsionic({ state, empire }: SealEmpireRef): boolean {
	const marks = state.traditions[empire]!.marks
	return ADOPTED_TRADITIONS.some((mark) => marks.includes(mark)) || SPECIES.psionic({ species: state.species[empire]! })
}

function covenantElsewhere({ state, empire }: SealEmpireRef): boolean {
	return state.shroud.some((held, other) => other !== empire && held.patron === COVENANT && ACTOR_ROSTER.kindOf({ state, empire: other }) === "regular")
}

function aiWeight({ state, empire, system }: SealWeightRef): number {
	let weight = 0
	const near = SHROUD_SEAL.neighborsOf({ state, system })
	const outsider = !isPsionic({ state, empire })
	if (outsider && near.some((next) => SHROUD_AURAS.hostileAt({ state, system: next, empire }))) weight += C.sealAiNeighborHostile
	if (outsider && SHROUD_AURAS.hostileAt({ state, system, empire })) weight += C.sealAiOwnHostile
	if (SHROUD_SEAL.seals({ state, empire }) < C.sealAiRushBelow && covenantElsewhere({ state, empire })) weight = C.sealAiRush
	if (near.some((next) => SHROUD_SEAL.sealsIn({ state, system: next }) > 0)) weight = 0
	return weight
}

export const AI_SEAL = { aiWeight }
