import { FLOODPLAIN } from "@/model/geography/terrain/floodplain"
import type {
	PlainEdgesParams,
	RiverSedimentMask,
	RiverSedimentParams,
} from "@/model/geography/terrain/rocks/river-sediment/types"
import { SURFACE_CONFIG } from "@/model/geography/terrain/surface-config"
import { MATH } from "@/model/shared/math/core"

const C = SURFACE_CONFIG

function plainEdges({ sedimentKm, isLand }: PlainEdgesParams): {
	low: number
	high: number
} {
	const land: number[] = []
	for (let r = 0; r < sedimentKm.length; r++)
		if (isLand[r]) land.push(sedimentKm[r])
	land.sort((a, b) => a - b)
	const at = (p: number) =>
		land[
			Math.max(0, Math.min(land.length - 1, Math.round(p * (land.length - 1))))
		] ?? 0
	const low = Math.max(C.alluviumKm[0], at(1 - C.plainsShare - C.plainsBand))
	const high = Math.max(
		low + 1e-4,
		C.alluviumKm[0] * 2,
		at(1 - C.plainsShare + C.plainsBand),
	)
	return { low, high }
}

function mask({
	mesh,
	planetRadiusKm,
	isLand,
	sedimentKm,
	discharge,
	elevationKm,
}: RiverSedimentParams): RiverSedimentMask {
	const n = mesh.numRegions
	const edges = plainEdges({ sedimentKm, isLand })
	const river = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		if (!isLand[r]) continue
		river[r] = MATH.ramp({ range: [edges.low, edges.high], x: sedimentKm[r] })
	}
	const handFull = C.floodplainHandKm[0]
	const handNone = C.floodplainHandKm[1]
	const { base, part } = FLOODPLAIN.spread({
		mesh,
		planetRadiusKm,
		isLand,
		discharge,
		elevationKm,
		qMin: C.floodplainQ[0],
	})
	for (let r = 0; r < n; r++) {
		if (part[r] < C.floodplainPart) continue
		const level = MATH.smoothstep({
			edge0: handNone,
			edge1: handFull,
			x: elevationKm[r] - base[r],
		})
		river[r] = Math.max(river[r], level)
	}
	return { river, plainLowKm: edges.low, plainHighKm: edges.high }
}

export const RIVER_SEDIMENT = { mask }
