import type { FeatureSiteParams } from "@/model/starreach/megastructures/features/types"
import { TABLES } from "@/model/starreach/tables"
import { STATIONS } from "@/model/starreach/territory/stations"

const FEATURES: ReadonlySet<string> = new Set(TABLES.worlds().features.map((row) => row.id))
const FURNACE_PREFIX = "arc-furnace-"
const SWARM_STAGE_PREFIX = "solar-shell-swarm-"
const SWARM_FEATURE_PREFIX = "dyson-swarm-"

function featureOf({ stage }: { stage: string }): string | undefined {
	const id = stage.startsWith(SWARM_STAGE_PREFIX) ? SWARM_FEATURE_PREFIX + stage.slice(SWARM_STAGE_PREFIX.length) : stage
	return (id.startsWith(FURNACE_PREFIX) || id.startsWith(SWARM_FEATURE_PREFIX)) && FEATURES.has(id) ? id : undefined
}

function apply({ state, site }: FeatureSiteParams): void {
	const feature = featureOf({ stage: site.stage })
	if (feature === undefined || site.body < 0) return
	const family = feature.startsWith(FURNACE_PREFIX) ? FURNACE_PREFIX : SWARM_FEATURE_PREFIX
	const held = (state.worlds.features.features[site.body] ??= []).filter((id) => !id.startsWith(family))
	state.worlds.features.features[site.body] = [...held, feature]
	if (!state.territory.stations.some((station) => station.body === site.body) && STATIONS.outputOf({ state, body: site.body }) > 0) {
		state.territory.stations.push({ empire: site.empire, body: site.body })
	}
	STATIONS.refresh({ state, empire: site.empire })
}

export const MEGASTRUCTURE_FEATURES = { apply }
