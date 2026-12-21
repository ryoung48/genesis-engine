import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { HireParams } from "@/model/starreach/paragons/recruit/types"
import { TABLES } from "@/model/starreach/tables"

const KNOWN = new Set(TABLES.leaderTraits().traits.map((row) => row.id))

function hire({ state, empire, preset }: HireParams): number {
	const leader = POOL.enlist({
		state,
		empire,
		isHeir: false,
		candidate: {
			name: preset.name,
			class: preset.class,
			ethic: preset.ethic,
			birthDay: state.day - Math.round(preset.age * PROGRESSION.DAYS_PER_YEAR),
			traits: preset.traits.filter((trait) => KNOWN.has(trait)),
			pendingNegative: preset.pendingNegative,
		},
	})
	leader.level = Math.max(leader.level, preset.level)
	leader.xp = Math.max(leader.xp, PROGRESSION.XP_THRESHOLDS[preset.level - 2] ?? 0)
	leader.offer = []
	state.paragons.legends.push({ empire, leader: leader.id, id: preset.id, tier: preset.tier, immortal: preset.immortal })
	return leader.id
}

export const RECRUIT = { hire }
