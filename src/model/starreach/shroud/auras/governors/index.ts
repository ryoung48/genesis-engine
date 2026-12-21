import type { Leader } from "@/model/starreach/leaders/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type { GovernorRef } from "@/model/starreach/shroud/auras/governors/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.auras().constants[0]
const PSIONIC_TRAITS: ReadonlySet<string> = new Set(C.psionicLeaderTraits)

function psionicGovernor({ state, system, owner }: GovernorRef): Leader | undefined {
	const sector = SECTOR_RECORDS.ofSystem({ state, system })
	if (sector === undefined || sector.empire !== owner) return undefined
	const leader = state.leaders[owner]?.roster.find((entry) => entry.assignment.kind === "sector" && entry.assignment.id === sector.id)
	return leader !== undefined && leader.traits.some((trait) => PSIONIC_TRAITS.has(trait)) ? leader : undefined
}

function sectorLeader(params: GovernorRef): number {
	return (psionicGovernor(params)?.level ?? 0) * C.sectorLeaderPerLevel
}

function governors(params: GovernorRef): number {
	return psionicGovernor(params)?.level ?? 0
}

export const AURA_GOVERNORS = { sectorLeader, governors }
