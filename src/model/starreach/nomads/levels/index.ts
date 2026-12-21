import type { LevelParams } from "@/model/starreach/nomads/levels/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const ARKSHIP_SPEED = 100 // common/scripted_variables/10_scripted_variables_nomads.txt:233 @arkship_max_speed_100
const LEVELS = new Map(TABLE.arkshipLevels.map((row) => [row.id, row]))

function of({ level }: LevelParams) {
	return LEVELS.get(level)!
}

function next({ level }: LevelParams) {
	const current = of({ level })
	return TABLE.arkshipLevels.find((row) => row.kind === current.kind && row.rank === current.rank + 1)
}

export const NOMAD_LEVELS = { of, next, ARKSHIP_SPEED }
