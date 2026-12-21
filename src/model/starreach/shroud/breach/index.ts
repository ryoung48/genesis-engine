import { SHROUD_TRACKS } from "@/model/starreach/shroud/tracks"
import { SITUATION } from "@/model/starreach/situations"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import type { EmpireRef } from "@/model/starreach/shroud/breach/types"

const TYPE = "situation-breach-shroud"
const START_MARK = "psionics-shroud-adopt"
const PSIONIC_TRAITS = ["latent-psionic", "psionic"]

function eligible({ state, empire }: EmpireRef): boolean {
	return state.traditions[empire]!.marks.includes(START_MARK) && state.species[empire]!.traits.some((trait) => PSIONIC_TRAITS.includes(trait))
}

function advance({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	if (!held.accessed && eligible({ state, empire }) && SITUATION_STARTS.once({ state, key: `shroud:breach:${empire}` })) {
		SHROUD_TRACKS.rolled({ state, empire })
		SITUATION.start({ state, type: TYPE, empire, target: -1 })
		held.accessed = true
	}
	if (held.accessed && !held.breached && state.situations.records.some((record) => record.type === TYPE && record.empire === empire && record.outcome === "complete")) held.breached = true
}

export const SHROUD_BREACH = { advance }
