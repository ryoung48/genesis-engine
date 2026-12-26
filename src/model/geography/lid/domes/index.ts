import type {
	RaiseDomesParams,
	RaisedDomes,
} from "@/model/geography/lid/domes/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { VEC3 } from "@/model/shared/math/vec3"

function raise({
	mesh,
	domes,
	inlandKm,
	relief,
	rough,
	shape,
}: RaiseDomesParams): RaisedDomes {
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const domeOf = new Int16Array(n).fill(-1)
	const frames = domes.map((dome) => {
		const along = VEC3.unit(VEC3.cross({ a: dome.at, b: dome.axis }))
		return { ...dome, along, across: VEC3.cross({ a: dome.at, b: along }) }
	})
	for (let r = 0; r < n; r++) {
		if (inlandKm[r] <= 0) continue
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		const bend = 1 + shape.warpAmp * relief({ r, km: shape.warpKm, octaves: 4 })
		const rugged =
			1 +
			rough * shape.ruggedAmp * relief({ r, km: shape.ruggedKm, octaves: 4 })
		let squares = 0
		let most = 0
		frames.forEach((dome, i) => {
			const km = SWELLS.apartKm({ a: p, b: dome.at })
			if (km > 4 * dome.reachKm * dome.stretch) return
			const u = VEC3.dot({ a: p, b: dome.along })
			const v = VEC3.dot({ a: p, b: dome.across })
			const flat = Math.hypot(u, v) || 1
			const t =
				((km * bend) / dome.reachKm) *
				Math.hypot(
					u / flat / Math.sqrt(dome.stretch),
					(v / flat) * Math.sqrt(dome.stretch),
				)
			const lift =
				dome.peakKm *
				Math.exp(-(t ** 1.6)) *
				(1 - Math.exp(-inlandKm[r] / (shape.gateShare * dome.reachKm)))
			squares += lift * lift
			if (lift <= most) return
			most = lift
			domeOf[r] = i
		})
		liftKm[r] = Math.sqrt(squares) * rugged
	}
	return { liftKm, domeOf }
}

export const LID_DOMES = { raise }
