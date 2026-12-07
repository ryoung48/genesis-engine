import type {
	FloodplainSpread,
	FloodplainSpreadParams,
} from "@/model/geography/terrain/floodplain/types"
import { SURFACE_CONFIG } from "@/model/geography/terrain/surface-config"
import { SPREAD } from "@/model/shared/spread"

const C = SURFACE_CONFIG

function spread({
	mesh,
	planetRadiusKm,
	isLand,
	discharge,
	elevationKm,
	qMin,
}: FloodplainSpreadParams): FloodplainSpread {
	const n = mesh.numRegions
	const qRef = C.floodplainQ[1]
	const [reachMin, reachRef, reachMax] = C.floodplainKm
	const handNone = C.floodplainHandKm[1]
	const dist = new Float64Array(n).fill(Infinity)
	const base = new Float32Array(n)
	const reach = new Float32Array(n)
	const source = new Int32Array(n).fill(-1)
	for (let r = 0; r < n; r++) {
		if (!isLand[r] || discharge[r] < qMin) continue
		dist[r] = 0
		base[r] = elevationKm[r]
		source[r] = r
		reach[r] = Math.min(
			reachMax,
			Math.max(
				reachMin,
				reachRef * (discharge[r] / qRef) ** C.floodplainExponent,
			),
		)
	}
	const cellKm = Math.sqrt((4 * Math.PI * planetRadiusKm * planetRadiusKm) / n)
	SPREAD.km({
		mesh,
		radiusKm: planetRadiusKm,
		dist,
		maxKm: reachMax + cellKm,
		canEnter: ({ from, to }) =>
			isLand[to] === 1 && elevationKm[to] - base[from] < handNone,
		onReach: ({ from, to }) => {
			base[to] = base[from]
			reach[to] = reach[from]
			source[to] = source[from]
		},
	})
	const part = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		if (!(dist[r] <= reach[r] + 0.5 * cellKm)) continue
		part[r] =
			dist[r] === 0
				? Math.min(1, (2 * reach[r]) / cellKm)
				: Math.max(0, Math.min(1, (reach[r] - dist[r]) / cellKm + 0.5))
	}
	return { base, source, part }
}

export const FLOODPLAIN = { spread }
