import type { BeltField } from "@/model/geography/deformable-lid/belts/types"
import type { GuideFieldParams } from "@/model/geography/sluggish-lid/flow-guide/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { VEC3 } from "@/model/shared/math/vec3"

const POLE_Z = 0.9999
const LEAST_PULL = 1e-4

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

function blend({ mesh, guides }: GuideFieldParams): BeltField {
	const n = mesh.numRegions
	const nearShare = new Float32Array(n)
	const along = new Float32Array(3 * n)
	for (let r = 0; r < n; r++) {
		const up = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		const east = VEC3.unit(
			VEC3.cross({
				a: Math.abs(up[2]) < POLE_Z ? [0, 0, 1] : [1, 0, 0],
				b: up,
			}),
		)
		const north = VEC3.cross({ a: up, b: east })
		let cos2 = 0
		let sin2 = 0
		let nearest = 0
		for (const { track, alongKm, acrossKm, reachKm, angle } of guides) {
			if (acrossKm[r] === Infinity) continue
			const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
			const near = Math.exp(-((Math.hypot(acrossKm[r], beyond) / reachKm) ** 2))
			if (near < LEAST_PULL) continue
			const way = TRACKS.at({ track, km: alongKm[r] }).along
			const turn =
				2 *
				(Math.atan2(
					VEC3.dot({ a: way, b: north }),
					VEC3.dot({ a: way, b: east }),
				) +
					angle)
			nearest = Math.max(nearest, near)
			cos2 += near * Math.cos(turn)
			sin2 += near * Math.sin(turn)
		}
		const turned = 0.5 * Math.atan2(sin2, cos2)
		nearShare[r] = nearest
		for (let i = 0; i < 3; i++)
			along[3 * r + i] =
				Math.cos(turned) * east[i] + Math.sin(turned) * north[i]
	}
	return { insideKm: new Float32Array(0), nearShare, along }
}

export const FLOW_GUIDE = { field, blend }
