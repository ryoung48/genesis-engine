import type { Layers } from "@/model/starreach/designs/layers/types"
import type { GrowParams, SystemEmpireParams, SystemParams } from "@/model/starreach/megastructures/citadels/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { TABLES } from "@/model/starreach/tables"
import type { StarbaseLevelRow } from "@/model/starreach/tables/types"

const FAMILY = "deep-space-citadel"
const STAGE_PREFIX = `${FAMILY}-`
const LEVEL_IDS = ["starhold", "star-fortress", "citadel"] as const
const LEVELS: readonly StarbaseLevelRow[] = LEVEL_IDS.map((id) => STARBASE_CATALOG.LEVELS.find((row) => row.id === id)!)
const UPGRADE_FROM = new Map(TABLES.megastructures().megastructureStages.filter((row) => row.family === FAMILY).map((row) => [row.id, row.upgradeFrom[0]]))

function levelOf({ stage }: { stage: string }): StarbaseLevelRow | undefined {
	return LEVELS[Number(stage.slice(STAGE_PREFIX.length))]
}

function built({ state, system, empire }: SystemEmpireParams): StarbaseLevelRow[] {
	return state.megastructures.sites
		.filter((site) => site.family === FAMILY && site.system === system && site.empire === empire && site.stage !== "")
		.map((site) => levelOf({ stage: site.stage })!)
}

function layersAt({ state, system, empire }: SystemEmpireParams): Layers {
	const levels = built({ state, system, empire })
	return { shield: 0, armor: levels.reduce((sum, row) => sum + row.armor, 0), hull: levels.reduce((sum, row) => sum + row.hp, 0) }
}

function platformCapacity({ state, system, empire }: SystemEmpireParams): number {
	return built({ state, system, empire }).reduce((sum, row) => sum + row.platformCapacity, 0)
}

function inSystem({ state, system }: SystemParams): number {
	return state.megastructures.sites.filter((site) => site.family === FAMILY && site.system === system).length
}

function grow({ state, site, stage }: GrowParams): void {
	const outpost = state.territory.outposts.find((row) => row.system === site.system)
	if (outpost === undefined) return
	const next = levelOf({ stage: stage.id })!
	const previousId = UPGRADE_FROM.get(stage.id)
	const previous = previousId === undefined ? undefined : levelOf({ stage: previousId })
	outpost.hp += next.hp - (previous?.hp ?? 0)
	outpost.armor += next.armor - (previous?.armor ?? 0)
}

export const MEGASTRUCTURE_CITADELS = { layersAt, platformCapacity, inSystem, grow }
