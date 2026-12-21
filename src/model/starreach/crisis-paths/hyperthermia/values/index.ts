import type { ValuesRef } from "@/model/starreach/crisis-paths/hyperthermia/values/types"
import { TABLES } from "@/model/starreach/tables"

const DIFFICULTY = TABLES.actors().constants[0].difficulty
const DIFFICULTY_MULT = 0.5 // common/script_values/00_script_values.txt:3078-3082 gh_crisis_difficulty_value
const OPPONENT_BASE = -0.1 // 00_script_values.txt:3084-3092 gh_crisis_opponent_value, multiplied by the galaxy setup num_empires
const GAIN_ABOVE = 3 // events/infernals_crisis_events.txt:1360-1362 (more than three core systems with a conduit)
const GAIN = 3 // :1361
const LOSS = -3 // :1368
const FIRST_STAGE_END = 10 // common/situations/13_infernal_situations.txt:751 stage_1 end (a situation in stage_1 never loses progress, events/infernals_crisis_events.txt:1369-1376)

function difficulty(): number {
	return DIFFICULTY * DIFFICULTY_MULT
}

function opponents(): number {
	return OPPONENT_BASE * TABLES.galaxySize().scenario[0].numEmpireDefault
}

function monthly({ state, situation }: ValuesRef): number {
	const record = state.crisisPaths.records.find((entry) => entry.path === "hyperthermia")
	if (record === undefined) return 0
	const linked = record.hyper.core.filter((core) => core.conduit).length
	if (linked > GAIN_ABOVE) return GAIN
	if (linked === GAIN_ABOVE) return 0
	return situation.progress < FIRST_STAGE_END ? 0 : LOSS
}

function of({ state, situation }: ValuesRef): Record<string, () => number> {
	return { gh_crisis_difficulty_var: difficulty, gh_crisis_opponent_var: opponents, gh_crisis_monthly_var: () => monthly({ state, situation }) }
}

export const HYPERTHERMIA_VALUES = { of }
