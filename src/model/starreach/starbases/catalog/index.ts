import { COMPONENTS } from "@/model/starreach/designs/components"
import type { BaseRef, EmpireRefParams, IdParams, RankParams } from "@/model/starreach/starbases/catalog/types"
import { TABLES } from "@/model/starreach/tables"
import type { Ring } from "@/model/starreach/starbases/rings/types" // M33
import type { Starbase } from "@/model/starreach/starbases/types" // M33
import type { CraftRow, RingLevelRow, StarbaseBuildingRow, StarbaseLevelRow, StarbaseModuleRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.starbases()
const CONSTANTS = TABLE.constants[0]!
const PLATFORM = TABLE.platforms[0]!
const STARTS = TABLE.starbaseStarts
const LEVELS: readonly StarbaseLevelRow[] = [...TABLE.starbaseLevels].sort((a, b) => a.rank - b.rank)
const MAX_RANK = LEVELS.length - 1
const RING_TABLE = TABLES.rings() // M33
const RING_LEVELS: readonly RingLevelRow[] = [...RING_TABLE.ringLevels].sort((a, b) => a.rank - b.rank) // M33
const MODULES = new Map<string, StarbaseModuleRow>([...TABLE.starbaseModules, ...RING_TABLE.ringModules].map((row) => [row.id, row]))
const BUILDINGS = new Map<string, StarbaseBuildingRow>([...TABLE.starbaseBuildings, ...RING_TABLE.ringBuildings].map((row) => [row.id, row]))

function level({ rank }: RankParams): StarbaseLevelRow {
	return LEVELS[rank]!
}

function isRing(starbase: Starbase): starbase is Ring { // M33
	return "body" in starbase
}

function ladder({ starbase }: BaseRef): readonly (StarbaseLevelRow | RingLevelRow)[] { // M33
	return isRing(starbase) ? RING_LEVELS : LEVELS
}

function levelOf({ starbase }: BaseRef): StarbaseLevelRow | RingLevelRow { // M33
	return ladder({ starbase })[starbase.level]!
}

function maxRankOf({ starbase }: BaseRef): number { // M33
	return ladder({ starbase }).length - 1
}

function rankOf({ id }: IdParams): number {
	return LEVELS.findIndex((row) => row.id === id)
}

function module({ id }: IdParams): StarbaseModuleRow | undefined {
	return MODULES.get(id)
}

function building({ id }: IdParams): StarbaseBuildingRow | undefined {
	return BUILDINGS.get(id)
}

function platformCapacity({ starbase }: BaseRef): number {
	let total = levelOf({ starbase }).platformCapacity
	for (const id of starbase.buildings) total += BUILDINGS.get(id)!.platformCapacity
	return total
}

function batteries({ starbase }: BaseRef): number {
	return starbase.modules.filter((id) => MODULES.get(id)!.weaponLine !== "").length
}

function bestCraft({ state, empire }: EmpireRefParams): CraftRow | undefined {
	let chosen: CraftRow | undefined
	for (const row of COMPONENTS.available({ state, empire }).craft) {
		if (chosen === undefined || row.tier > chosen.tier) chosen = row
	}
	return chosen
}

export const STARBASE_CATALOG = {
	CONSTANTS,
	PLATFORM,
	STARTS,
	MAX_RANK,
	LEVELS,
	RING_LEVELS, // M33
	level,
	isRing, // M33
	ladder, // M33
	levelOf, // M33
	maxRankOf, // M33
	rankOf,
	module,
	building,
	platformCapacity,
	batteries,
	bestCraft,
}
