import type { ClassRef } from "@/model/starreach/worlds/districts/types"
import { TABLES } from "@/model/starreach/tables"

const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))
const SETS = new Map(TABLES.planetClasses().districtSets.map((row) => [row.id, row]))
const STANDARD_SET = "standard"

function districtSet({ classId }: ClassRef): string {
	return CLASSES.get(classId)?.districtSet ?? STANDARD_SET
}

function climate({ classId }: ClassRef): string | null {
	return CLASSES.get(classId)?.climate ?? null
}

function allowed({ classId }: ClassRef): readonly string[] {
	return (SETS.get(districtSet({ classId })) ?? SETS.get(STANDARD_SET)!).districts
}

function cityRow({ classId }: ClassRef): string {
	return (SETS.get(districtSet({ classId })) ?? SETS.get(STANDARD_SET)!).city
}

export const WORLD_DISTRICTS = { districtSet, climate, allowed, cityRow }
