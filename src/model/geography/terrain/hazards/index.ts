import type {
	ComputeHazardsParams,
	GenesisHazards,
	GradualFalloffParams,
	NormalizeFieldParams,
	PercentileParams,
	PropagateInfluenceParams,
	QuakeSeedField,
	QuakeSeedParams,
	StrongBoundaryParams,
	ThresholdFieldParams,
} from "@/model/geography/terrain/hazards/types"
import { MATH } from "@/model/shared/math/core"

const VOLCANO_HAZARD_KM = 100
const VOLCANO_MIN_INFLUENCE = 0.05

function gradualFalloff({
	distance,
	reach,
	power = 1.35,
}: GradualFalloffParams): number {
	if (!Number.isFinite(distance)) return 0
	return Math.pow(1 - MATH.clamp01(distance / reach), power)
}

function percentile({ values, q }: PercentileParams): number {
	if (values.length === 0) return 0
	values.sort((a, b) => a - b)
	const index = Math.min(
		values.length - 1,
		Math.max(0, Math.floor(q * (values.length - 1))),
	)
	return values[index]
}

function normalizeField({
	values,
	percentileQ,
}: NormalizeFieldParams): Float32Array {
	const samples: number[] = []
	for (let i = 0; i < values.length; i++) {
		const value = values[i]
		if (Number.isFinite(value) && value > 1e-5) samples.push(value)
	}
	const scale = percentile({ values: samples, q: percentileQ })
	const normalized = new Float32Array(values.length)
	if (scale <= 1e-6) return normalized
	const invScale = 1 / scale
	for (let i = 0; i < values.length; i++) {
		normalized[i] = MATH.clamp01(values[i] * invScale)
	}
	return normalized
}

function propagateInfluence({
	mesh,
	seeds,
	base,
	decay,
	minValue,
}: PropagateInfluenceParams): Float32Array {
	const out = new Float32Array(base)
	const queue = [...seeds]
	const { adjOffset, adjList } = mesh
	let head = 0
	while (head < queue.length) {
		const r = queue[head++]
		const propagated = out[r] * decay
		if (propagated <= minValue) continue
		for (let j = adjOffset[r], jEnd = adjOffset[r + 1]; j < jEnd; j++) {
			const nb = adjList[j]
			if (propagated > out[nb] + 1e-4) {
				out[nb] = propagated
				queue.push(nb)
			}
		}
	}
	return out
}

function thresholdField({
	source,
	minValue,
}: ThresholdFieldParams): Float32Array {
	const out = new Float32Array(source.length)
	for (let i = 0; i < source.length; i++) {
		if (source[i] >= minValue) out[i] = source[i]
	}
	return out
}

function isStrongBoundary({
	type,
	stress,
	cutoff,
	bothOcean,
	oceanic,
}: StrongBoundaryParams): boolean {
	if (oceanic === "full") {
		const factor = type === 1 ? 0.96 : type === 3 ? 1.18 : 1
		return stress >= cutoff * factor
	}
	if (type === 1) return stress >= cutoff * 0.96
	if (type === 3) return stress >= cutoff * 1.18
	return bothOcean ? stress >= cutoff * 2.3 : stress >= cutoff * 1.45
}

function quakeSeedField({
	boundary,
	oceanic,
}: QuakeSeedParams): QuakeSeedField {
	const N = boundary.r_stress.length
	const stress = normalizeField({
		values: boundary.r_stress,
		percentileQ: 0.97,
	})
	const base = new Float32Array(N)
	const seeds: number[] = []
	const boundaryStressValues: number[] = []
	for (let r = 0; r < N; r++) {
		if (boundary.r_boundaryType[r] !== 0 && stress[r] > 0.01) {
			boundaryStressValues.push(stress[r])
		}
	}
	const cutoff = Math.max(
		0.3,
		percentile({ values: boundaryStressValues, q: 0.82 }),
	)
	const minSeed = oceanic === "full" ? 0 : 0.2
	for (let r = 0; r < N; r++) {
		const type = boundary.r_boundaryType[r]
		if (type === 0) continue
		const bothOcean = boundary.r_bothOcean[r] === 1
		const hasOcean = boundary.r_hasOcean[r] === 1
		let seed = 0
		if (
			isStrongBoundary({ type, stress: stress[r], cutoff, bothOcean, oceanic })
		) {
			if (type === 1) seed = 0.42 + stress[r] * 0.5
			else if (type === 3) seed = 0.3 + stress[r] * 0.42
			else if (type === 2)
				seed = (bothOcean ? 0.08 : 0.18) + stress[r] * (bothOcean ? 0.16 : 0.24)
		}
		if (hasOcean || bothOcean) seed *= 1.02
		if (seed > minSeed) {
			base[r] = seed
			seeds.push(r)
		}
	}
	return { seeds, base, stress }
}

function computeHazards({
	mesh,
	boundary,
	distFields,
	elevationKm,
	isLand,
	volcanoActivity,
	planetRadiusKm,
}: ComputeHazardsParams): GenesisHazards {
	const N = elevationKm.length
	const earthquake = new Float32Array(N)
	const volcano = new Float32Array(N)
	const danger = new Float32Array(N)

	const {
		seeds: quakeSeeds,
		base: quakeSeedBase,
		stress: stressNorm,
	} = quakeSeedField({
		boundary,
		oceanic: "damped",
	})

	const tectonicReach = Math.max(7, Math.round(16 * Math.sqrt(N / 10000)))
	const coastalReach = Math.max(5, Math.round(12 * Math.sqrt(N / 10000)))

	const quakeBelt = propagateInfluence({
		mesh,
		seeds: quakeSeeds,
		base: quakeSeedBase,
		decay: 0.84,
		minValue: 0.09,
	})

	const volcanoSeeds: number[] = []
	for (let r = 0; r < N; r++) if (volcanoActivity[r] > 0) volcanoSeeds.push(r)
	const edgeKm = Math.sqrt((4 * Math.PI * planetRadiusKm ** 2) / N)
	const volcanoField = propagateInfluence({
		mesh,
		seeds: volcanoSeeds,
		base: volcanoActivity,
		decay: VOLCANO_MIN_INFLUENCE ** (edgeKm / VOLCANO_HAZARD_KM),
		minValue: VOLCANO_MIN_INFLUENCE,
	})

	for (let r = 0; r < N; r++) {
		const type = boundary.r_boundaryType[r]
		const stress = stressNorm[r]
		const localStress = MATH.smoothstep({ edge0: 0.06, edge1: 0.5, x: stress })
		const mountainProximity = gradualFalloff({
			distance: distFields.distMountain[r],
			reach: tectonicReach,
			power: 0.9,
		})
		const coastalBoundaryProximity = gradualFalloff({
			distance: distFields.distCoastline[r],
			reach: coastalReach,
			power: 1.05,
		})
		const land = isLand[r] ? 1 : 0
		const activeBoundary = type === 1 || type === 2 || type === 3
		const activeMargin =
			activeBoundary &&
			(boundary.r_hasOcean[r] === 1 || boundary.r_bothOcean[r] === 1)

		let quake = Math.max(
			localStress * 0.72,
			quakeBelt[r],
			quakeSeedBase[r] * 0.95,
			mountainProximity * (0.05 + 0.22 * localStress),
			coastalBoundaryProximity *
				(activeMargin ? 0.015 + 0.1 * localStress : 0.002 + 0.02 * localStress),
		)
		if (quakeSeedBase[r] > 0) {
			if (type === 1) quake = Math.max(quake, 0.12 + localStress * 0.66)
			else if (type === 2) quake = Math.max(quake, 0.01 + localStress * 0.28)
			else if (type === 3) quake = Math.max(quake, 0.05 + localStress * 0.42)
		}
		if (!activeBoundary && coastalBoundaryProximity > 0)
			quake = Math.min(
				quake,
				Math.max(quakeBelt[r], coastalBoundaryProximity * 0.06),
			)
		if (localStress < 0.12 && quakeBelt[r] < 0.15 && mountainProximity < 0.12)
			quake *= 0.18
		if (type === 2 && boundary.r_bothOcean[r] === 1 && localStress < 0.24)
			quake *= 0.3
		if (type === 3 && localStress < 0.16) quake *= 0.55
		if (!land && !boundary.r_hasOcean[r]) quake *= 0.55

		earthquake[r] = MATH.clamp01(quake)
		volcano[r] = MATH.clamp01(volcanoField[r])
	}

	const strongEarthquakeSeeds = thresholdField({
		source: earthquake,
		minValue: 0.8,
	})
	const strongSeedList: number[] = []
	for (let r = 0; r < N; r++) {
		if (strongEarthquakeSeeds[r] > 0) strongSeedList.push(r)
	}
	const diffusedEarthquake = propagateInfluence({
		mesh,
		seeds: strongSeedList,
		base: strongEarthquakeSeeds,
		decay: 0.78,
		minValue: 0.24,
	})
	for (let r = 0; r < N; r++) {
		earthquake[r] = diffusedEarthquake[r]
		danger[r] = MATH.clamp01(
			Math.max(
				earthquake[r] * 0.98,
				volcano[r],
				earthquake[r] * 0.45 + volcano[r] * 0.55,
			),
		)
	}

	return { earthquake, volcano, danger }
}

export const HAZARDS = {
	computeHazards,
	quakeSeeds: quakeSeedField,
}
