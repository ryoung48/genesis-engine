import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type {
	FrameContinentsParams,
	FramedContinent,
} from "@/model/geography/early-plates/outline/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"

const C = EARLY_CONFIG.continents
const COAST_SALT = 0xe111
const FAR_KM = Math.PI * SWELLS.earthKm

function frame({
	mesh,
	seed,
	continents,
}: FrameContinentsParams): FramedContinent[] {
	const grain = TRACKS.grain((seed ^ COAST_SALT) >>> 0)
	return continents.map((body, lane): FramedContinent => {
		const { front, cuts, inlets } = body
		const framed = (strand: (typeof cuts)[number]) =>
			DISTRIBUTED_OUTLINE.frameStrand({ mesh, strand, reachKm: FAR_KM })
		const limitKm = new Float32Array(mesh.numRegions).fill(Infinity)
		if (front) {
			const { chain, seas } = front
			const { alongKm, acrossKm } = TRACKS.frame({
				mesh,
				track: chain,
				reachKm: FAR_KM,
			})
			for (let r = 0; r < mesh.numRegions; r++) {
				const beyond = Math.max(-alongKm[r], alongKm[r] - chain.lengthKm, 0)
				const coastKm =
					C.insetKm +
					C.coastWave.ampKm *
						grain({
							alongKm: alongKm[r],
							acrossKm: 0,
							longKm: C.coastWave.km,
							wideKm: 1,
							lane,
						})
				limitKm[r] = seas
					? coastKm - acrossKm[r] + 2 * beyond
					: acrossKm[r] -
						coastKm +
						2 * beyond -
						(beyond > 0
							? 0
							: C.clip.steep * Math.max(0, -acrossKm[r] - C.clip.seawardKm)) +
						C.clip.slope * Math.max(0, -acrossKm[r] - C.clip.reachKm)
			}
		}
		for (const { distKm, widthKm } of [...cuts, ...inlets].map(framed))
			for (let r = 0; r < mesh.numRegions; r++)
				limitKm[r] = Math.min(limitKm[r], distKm[r] - widthKm[r])
		return { body, strands: body.strands.map(framed), limitKm }
	})
}

export const EARLY_OUTLINE = { frame }
