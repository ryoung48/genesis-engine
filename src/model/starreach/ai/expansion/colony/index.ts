import type { EmpireParams } from "@/model/starreach/ai/expansion/colony/types"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { TABLES } from "@/model/starreach/tables"

const AI_MIN_HABITABILITY_TO_COLONIZE = TABLES.habitability().constants[0].aiMinHabitabilityToColonize

function best({ state, empire }: EmpireParams): number {
	const { deposits } = state.worlds
	let pick = -1
	let pickValue = 0
	let fallback = -1
	let fallbackValue = 0
	for (const { body, habitability } of COLONIZATION.candidates({ state, empire })) {
		const features = COLONY_FEATURES.ofBody({ state, body })
		const caps =
			deposits.generatorCap[body]! +
			deposits.miningCap[body]! +
			deposits.farmingCap[body]! +
			(features["district-cap:generator"] ?? 0) +
			(features["district-cap:mining"] ?? 0) +
			(features["district-cap:farming"] ?? 0)
		const value = habitability * caps
		if (habitability < AI_MIN_HABITABILITY_TO_COLONIZE) {
			if (value > fallbackValue) {
				fallback = body
				fallbackValue = value
			}
		} else if (value > pickValue) {
			pick = body
			pickValue = value
		}
	}
	return pick >= 0 ? pick : fallback
}

function plans({ state, empire }: EmpireParams): number {
	return best({ state, empire }) >= 0 ? 1 : 0
}

export const AI_COLONY_TARGET = { best, plans }
