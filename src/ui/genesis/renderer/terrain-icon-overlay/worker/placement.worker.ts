/// <reference lib="webworker" />

import { TERRAIN_ICON_PLACEMENT } from "@/ui/genesis/renderer/terrain-icon-overlay/placement"
import type {
	IconWorkerRequest,
	IconWorkerResponse,
} from "@/ui/genesis/renderer/terrain-icon-overlay/worker/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

declare const self: DedicatedWorkerGlobalScope

let sites: TerrainIconSites | null = null

self.onmessage = ({
	data: { source, view },
}: MessageEvent<IconWorkerRequest>) => {
	if (source) sites = TERRAIN_ICONS.build(source)
	if (!sites) throw new Error("No world to place terrain icons on")
	const send = (response: IconWorkerResponse, transfer: Transferable[]) =>
		self.postMessage(response, transfer)
	for (const tier of TERRAIN_ICON_PLACEMENT.place({ sites, view }))
		send(tier, [tier.anchor.buffer, tier.tile.buffer, tier.icon.buffer])
	send(null, [])
}
