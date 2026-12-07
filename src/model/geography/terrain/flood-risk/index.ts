import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import type { FloodRiskParams } from "@/model/geography/terrain/flood-risk/types"
import { FLOODPLAIN } from "@/model/geography/terrain/floodplain"
import { SURFACE_CONFIG } from "@/model/geography/terrain/surface-config"
import { MATH } from "@/model/shared/math/core"

const Q_MIN = 250
const Q_MAX = 16000
const PEAK_RANGE: [number, number] = [1.5, 4]
const SWING_FLOOR = 0.35

function confinementFactor(topoCode: number): number {
	switch (topoCode) {
		case CLASSIFICATION.topoFlat:
		case CLASSIFICATION.topoMarsh:
			return 1
		case CLASSIFICATION.topoPlateau:
			return 0.7
		case CLASSIFICATION.topoHill:
			return 0.5
		case CLASSIFICATION.topoMountain:
			return 0.15
		default:
			return 0
	}
}

function compute({
	mesh,
	planetRadiusKm,
	isLand,
	elevationKm,
	topography,
	flow,
	flowMonthly,
}: FloodRiskParams): Float32Array {
	const n = mesh.numRegions
	const [handFull, handNone] = SURFACE_CONFIG.floodplainHandKm
	const { base, source, part } = FLOODPLAIN.spread({
		mesh,
		planetRadiusKm,
		isLand,
		discharge: flow,
		elevationKm,
		qMin: Q_MIN,
	})
	const sizeSpan = Math.log10(Q_MAX / Q_MIN)
	const risk = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		if (!isLand[r] || part[r] <= 0) continue
		const src = source[r]
		const mean = flow[src]
		let peak = 0
		for (let m = 0; m < 12; m++) peak = Math.max(peak, flowMonthly[m * n + src])
		const size = MATH.clamp01(Math.log10(mean / Q_MIN) / sizeSpan)
		const swing = MATH.ramp({ range: PEAK_RANGE, x: peak / mean })
		const hand = MATH.smoothstep({
			edge0: handNone,
			edge1: handFull,
			x: elevationKm[r] - base[r],
		})
		risk[r] =
			part[r] *
			hand *
			size *
			(SWING_FLOOR + (1 - SWING_FLOOR) * swing) *
			confinementFactor(topography[r])
	}
	return MATH.normalizeToP99({ values: risk })
}

export const FLOOD_RISK = { compute }
