import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import type { SealEmpireRef, SealSystemRef } from "@/model/starreach/shroud/seal/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.auras().constants[0]
const FAMILY = "shroud-seal" // M46g

function neighborsOf({ state, system }: SealSystemRef): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

function sealsIn({ state, system }: SealSystemRef): number {
	return state.megastructures.sites.filter((site) => site.system === system && site.family === FAMILY).length
}

function holdsRelic({ state, empire }: SealEmpireRef): boolean {
	return (state.relics.holdings[empire]?.held ?? []).some((entry) => entry.relic === C.sealRelic)
}

function seals({ state, empire }: SealEmpireRef): number {
	return state.megastructures.sites.filter((site) => site.empire === empire && site.family === FAMILY).length
}

function relicSealIn({ state, system }: SealSystemRef): boolean {
	return state.megastructures.sites.some((site) => site.system === system && site.family === FAMILY && holdsRelic({ state, empire: site.empire }))
}

function neighborSeals({ state, system }: SealSystemRef): number {
	const near = neighborsOf({ state, system })
	let total = 0
	for (const next of near) total += sealsIn({ state, system: next }) > 0 ? C.sealNeighborTerms : 0
	const seen = new Set([system, ...near])
	for (const next of near) {
		for (const far of neighborsOf({ state, system: next })) {
			if (seen.has(far)) continue
			seen.add(far)
			if (relicSealIn({ state, system: far })) total += 1
		}
	}
	return total
}

function decay({ state, system }: SealSystemRef): number {
	if (GALACTIC_FLAGS.has({ state, flag: C.sealDisabledFlag })) return 0
	const own = sealsIn({ state, system }) > 0
	const near = neighborSeals({ state, system })
	if (!own && near === 0) return 0
	return (own ? C.sealDecrease : 0) - near
}

function income({ state, empire }: SealEmpireRef): number {
	return holdsRelic({ state, empire }) ? C.sealRelicUnity : 0
}

function navalCap({ state, empire }: SealEmpireRef): number {
	return holdsRelic({ state, empire }) ? C.sealRelicNavalCap : 0
}

export const SHROUD_SEAL = { decay, seals, sealsIn, neighborsOf, income, navalCap }
