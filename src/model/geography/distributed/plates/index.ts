import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type {
	BuildPlatesParams,
	WholePlatesParams,
} from "@/model/geography/distributed/plates/types"
import { PLATE_MAP } from "@/model/geography/lid/plate-map"
import type { PlateMap } from "@/model/geography/lid/plate-map/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { SPREAD } from "@/model/shared/spread"

const P = DISTRIBUTED_CONFIG.plates

function whole({ mesh, plateOf }: WholePlatesParams): Int32Array {
	const { cells } = SPREAD.components({
		mesh,
		isMember: () => true,
		canConnect: ({ from, to }) => plateOf[from] === plateOf[to],
	})
	const out = new Int32Array(mesh.numRegions).fill(-1)
	const seen = new Set<number>()
	for (const patch of [...cells].sort((a, b) => b.length - a.length)) {
		const plate = plateOf[patch[0]]
		if (seen.has(plate)) continue
		seen.add(plate)
		for (const r of patch) out[r] = plate
	}
	SPREAD.km({
		mesh,
		radiusKm: 1,
		dist: Float64Array.from(out, (id) => (id < 0 ? Infinity : 0)),
		maxKm: Infinity,
		canEnter: () => true,
		onReach: ({ from, to }) => {
			out[to] = out[from]
		},
	})
	const ids = [...seen].sort((a, b) => a - b)
	return out.map((id) => ids.indexOf(id))
}

function build({ mesh, net, pieces, inlandKm }: BuildPlatesParams): PlateMap {
	const n = mesh.numRegions
	const { r_xyz } = mesh
	const plateOf = new Int32Array(n)
	const nearest = new Float32Array(n).fill(P.stripKm)
	for (let r = 0; r < n; r++) {
		let most = -Infinity
		net.seeds.forEach(([x, y, z], id) => {
			const cos = x * r_xyz[3 * r] + y * r_xyz[3 * r + 1] + z * r_xyz[3 * r + 2]
			if (cos <= most) return
			most = cos
			plateOf[r] = id
		})
	}
	for (const { arc, track, fromKm, alongKm, acrossKm } of pieces)
		for (let r = 0; r < n; r++) {
			const across = Math.abs(acrossKm[r])
			if (across >= nearest[r]) continue
			if (alongKm[r] < 0 || alongKm[r] > track.lengthKm) continue
			nearest[r] = across
			const i = MATH.clamp({
				value: Math.round((fromKm + alongKm[r]) / TRACKS.stepKm),
				lo: 0,
				hi: arc.overs.length - 1,
			})
			plateOf[r] = acrossKm[r] > 0 ? arc.overs[i] : arc.unders[i]
		}
	return PLATE_MAP.finish({
		mesh,
		plateOf: whole({ mesh, plateOf }),
		inlandKm,
		oceanBelow: P.oceanBelow,
		edgeReachKm: DISTRIBUTED_CONFIG.stress.reachKm,
	})
}

export const DISTRIBUTED_PLATES = { build }
