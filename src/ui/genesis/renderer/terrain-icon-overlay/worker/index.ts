import type { IconPlacement } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type {
	IconWorkerRequest,
	IconWorkerResponse,
	PlaceInWorkerParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/worker/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

/** Places icons off the main thread. Takes one request at a time. */
function create() {
	const worker = new Worker(new URL("./placement.worker.ts", import.meta.url), {
		type: "module",
	})
	let sent: TerrainIconSource | null = null

	function place({
		source,
		view,
	}: PlaceInWorkerParams): Promise<IconPlacement> {
		return new Promise((resolve, reject) => {
			worker.onmessage = ({ data }: MessageEvent<IconWorkerResponse>) =>
				resolve(data)
			worker.onerror = ({ message }) => reject(new Error(message))
			const request: IconWorkerRequest = {
				source: source === sent ? null : source,
				view,
			}
			sent = source
			worker.postMessage(request)
		})
	}

	return { place, terminate: () => worker.terminate() }
}

export const TERRAIN_ICON_WORKER = { create }
