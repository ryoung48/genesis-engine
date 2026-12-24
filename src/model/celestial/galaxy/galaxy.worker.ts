/// <reference lib="webworker" />

import { GALAXY } from "@/model/celestial/galaxy"
import type { Galaxy } from "@/model/celestial/galaxy/types"
import type {
	GalaxyWorkerRequest,
	GalaxyWorkerResponse,
} from "@/model/celestial/galaxy/worker-protocol/types"
import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"

declare const self: DedicatedWorkerGlobalScope

function buildTransferList(galaxy: Galaxy): Transferable[] {
	return [
		galaxy.r_xy.buffer,
		galaxy.r_edge.buffer,
		galaxy.adjOffset.buffer,
		galaxy.adjList.buffer,
		galaxy.lanes.buffer,
		galaxy.systemStarOffset.buffer,
		galaxy.starParent.buffer,
		galaxy.starRole.buffer,
		galaxy.starSpectralClass.buffer,
		galaxy.starLuminosityClass.buffer,
		galaxy.starSubtype.buffer,
		galaxy.starOrbitalDistanceAU.buffer,
		galaxy.starEccentricity.buffer,
		galaxy.starInclinationDeg.buffer,
		galaxy.starAge.buffer,
		galaxy.starMass.buffer,
		galaxy.starDiameter.buffer,
		galaxy.starTemperature.buffer,
		galaxy.starLuminosity.buffer,
		galaxy.starMao.buffer,
		galaxy.nationAssignment.buffer,
		galaxy.nationSeeds.buffer,
		galaxy.nationSize.buffer,
		galaxy.nationColors.buffer,
		galaxy.colonies.system.buffer,
		galaxy.colonies.nation.buffer,
		galaxy.colonies.starIndex.buffer,
		galaxy.colonies.bodyIndex.buffer,
		galaxy.colonies.moonIndex.buffer,
		galaxy.colonies.habitability.buffer,
		galaxy.colonies.lanesFromCapital.buffer,
		galaxy.colonyPopulation.buffer,
		galaxy.stationPopulation.buffer,
		galaxy.stations.system.buffer,
		galaxy.stations.kind.buffer,
		galaxy.stations.nation.buffer,
		galaxy.stations.starIndex.buffer,
		galaxy.stations.bodyIndex.buffer,
		galaxy.sectorState.assignment.buffer,
		galaxy.cultureAssignment.buffer,
		galaxy.cultureSeeds.buffer,
		galaxy.cultureSize.buffer,
		galaxy.cultureColors.buffer,
		galaxy.cultureBlendSecondary.buffer,
		galaxy.cultureBlendWeight.buffer,
	]
}

self.onmessage = (event: MessageEvent<GalaxyWorkerRequest>) => {
	const message = event.data
	if (message.type !== "generate") return

	const progressCb = (label: string, pct: number) => {
		self.postMessage({
			type: "progress",
			label,
			pct,
		} satisfies GalaxyWorkerResponse)
	}

	try {
		const spawned = GALAXY.spawn(message.params, progressCb)
		const { galaxy, timings } = spawned
		const worlds = message.params.pregenerateAllSystems ? spawned.worlds : null
		const transfers = new Set([
			...buildTransferList(galaxy),
			...(worlds ? GALAXY_WORLDS.transferables(worlds) : []),
		])
		self.postMessage(
			{ type: "done", galaxy, timings, worlds } satisfies GalaxyWorkerResponse,
			[...transfers],
		)
	} catch (error) {
		const err = error instanceof Error ? error : new Error(String(error))
		self.postMessage({
			type: "error",
			message: err.message,
			stack: err.stack,
		} satisfies GalaxyWorkerResponse)
	}
}
