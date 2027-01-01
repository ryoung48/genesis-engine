/// <reference lib="webworker" />

import { ICON_CLEARANCE } from "@/ui/genesis/renderer/terrain-icon-overlay/clearance"
import { TERRAIN_ICON_PLACEMENT } from "@/ui/genesis/renderer/terrain-icon-overlay/placement"
import type {
	IconTier,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type {
	IconWorkerRequest,
	IconWorkerResponse,
} from "@/ui/genesis/renderer/terrain-icon-overlay/worker/types"
import { FARMLAND } from "@/ui/genesis/shared/farmland"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type {
	TerrainIconSites,
	TerrainIconSource,
} from "@/ui/genesis/shared/terrain-icons/types"

declare const self: DedicatedWorkerGlobalScope

let current: { source: TerrainIconSource; icons: TerrainIconSites } | null =
	null
/** Kept to work out which icons later fields cover. */
const iconTiers: Record<TerrainIconView["kind"], IconTier[]> = {
	globe: [],
	map: [],
}

self.onmessage = ({
	data: { source, view, towns },
}: MessageEvent<IconWorkerRequest>) => {
	if (source) current = { source, icons: TERRAIN_ICONS.build(source) }
	if (!current) throw new Error("No world to place terrain icons on")
	const send = (response: IconWorkerResponse) => self.postMessage(response)
	const sites = towns
		? FARMLAND.fields({ source: current.source, towns })
		: current.icons
	const tiers: IconTier[] = []
	for (const tier of TERRAIN_ICON_PLACEMENT.place({ sites, view })) {
		tiers.push(tier)
		send({ tier })
	}
	const fields = tiers.at(-1)
	if (!towns) iconTiers[view.kind] = tiers
	const grid = towns && fields ? ICON_CLEARANCE.gridOf(fields) : null
	send({
		cleared: grid
			? iconTiers[view.kind].map((tier) =>
					ICON_CLEARANCE.cleared({ tier, grid }),
				)
			: [],
	})
}
