import type { BeltField } from "@/model/geography/deformable-lid/belts/types"
import type { GuideFieldParams } from "@/model/geography/sluggish-lid/flow-guide/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { VEC3 } from "@/model/shared/math/vec3"

function field({ mesh, guides }: GuideFieldParams): BeltField {
	const n = mesh.numRegions
	const nearShare = new Float32Array(n)
	const along = new Float32Array(3 * n)
	for (const { track, alongKm, acrossKm, reachKm, angle } of guides)
		for (let r = 0; r < n; r++) {
			if (acrossKm[r] === Infinity) continue
			const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
			const near = Math.exp(-((Math.hypot(acrossKm[r], beyond) / reachKm) ** 2))
			if (near <= nearShare[r]) continue
			nearShare[r] = near
			along.set(
				VEC3.rotateAbout({
					p: TRACKS.at({ track, km: alongKm[r] }).along,
					axis: VEC3.at({ xyz: mesh.r_xyz, cell: r }),
					angle,
				}),
				3 * r,
			)
		}
	return { insideKm: new Float32Array(0), nearShare, along }
}

export const FLOW_GUIDE = { field }
