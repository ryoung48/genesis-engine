import { LANDFORM_IMPACTS } from "@/model/geography/terrain/landforms/impacts"
import { LANDFORM_RELIEF } from "@/model/geography/terrain/landforms/relief"
import { LANDFORM_RULES } from "@/model/geography/terrain/landforms/rules"
import type {
	LandformClearOfParams,
	LandformFeature,
	LandformFeaturesParams,
	LandformGroup,
	LandformPickParams,
	LandformsComputeParams,
	LandformsResult,
	LandformType,
	LandformVent,
	LandformVentsParams,
} from "@/model/geography/terrain/landforms/types"

const rules = LANDFORM_RULES.rules
const YIELDS_TO: Partial<Record<LandformType, LandformType>> = {
	volcano: "caldera",
	greatPeak: "volcano",
}
const types: readonly LandformType[] = rules.map((rule) => rule.type)
const typeCode = Object.fromEntries(
	types.map((type, i) => [type, i]),
) as Record<LandformType, number>
const groupOf = Object.fromEntries(
	rules.map((rule) => [rule.type, rule.group]),
) as Record<LandformType, LandformGroup>

function features({
	mesh,
	score,
	minCells,
	maxCells,
}: LandformFeaturesParams): LandformFeature[] {
	const { adjOffset, adjList } = mesh
	const seen = new Uint8Array(score.length)
	const found: LandformFeature[] = []
	const queue: number[] = []
	for (let start = 0; start < score.length; start++) {
		if (seen[start] || score[start] <= 0) continue
		seen[start] = 1
		queue.length = 0
		queue.push(start)
		let best = start
		let key = 0
		for (let q = 0; q < queue.length; q++) {
			const r = queue[q]
			key += score[r]
			if (score[r] > score[best]) best = r
			for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
				const a = adjList[j]
				if (seen[a] || score[a] <= 0) continue
				seen[a] = 1
				queue.push(a)
			}
		}
		if (queue.length < minCells || queue.length > maxCells) continue
		found.push({ region: best, key, sizeCells: queue.length })
	}
	return found
}

function pick({
	mesh,
	planetRadiusKm,
	features: candidates,
	spacingKm,
	maxCount,
}: LandformPickParams): LandformFeature[] {
	const { r_xyz } = mesh
	const minDot = Math.cos(spacingKm / planetRadiusKm)
	const sorted = candidates
		.slice()
		.sort((a, b) => b.key - a.key || a.region - b.region)
	const kept: LandformFeature[] = []
	for (const candidate of sorted) {
		if (kept.length >= maxCount) break
		const c = 3 * candidate.region
		const crowded = kept.some((other) => {
			const o = 3 * other.region
			const dot =
				r_xyz[c] * r_xyz[o] +
				r_xyz[c + 1] * r_xyz[o + 1] +
				r_xyz[c + 2] * r_xyz[o + 2]
			return dot > minDot
		})
		if (!crowded) kept.push(candidate)
	}
	return kept
}

function vents({
	sites,
	edifices,
	ventRegion,
}: LandformVentsParams): LandformVent[] {
	if (!ventRegion) return []
	const out: LandformVent[] = []
	edifices.forEach((edifice, index) => {
		if (!edifice.primary) return
		const site = sites[edifice.siteIndex]
		out.push({
			region: ventRegion[index],
			kind: site.kind,
			active: site.active,
			supervolcano: site.supervolcano,
		})
	})
	return out
}

function clearOf({
	mesh,
	features: candidates,
	taken,
}: LandformClearOfParams): LandformFeature[] {
	const { adjOffset, adjList } = mesh
	const near = new Set<number>()
	for (const { region } of taken) {
		near.add(region)
		for (let j = adjOffset[region]; j < adjOffset[region + 1]; j++)
			near.add(adjList[j])
	}
	return candidates.filter((candidate) => !near.has(candidate.region))
}

function compute(params: LandformsComputeParams): LandformsResult {
	const startedAt = performance.now()
	const { mesh, planetRadiusKm } = params
	const relief = LANDFORM_RELIEF.compute({
		mesh,
		isLand: params.isLand,
		elevationKm: params.elevationKm,
		topography: params.topography,
		temperatureMonthly: params.climate.temperature_monthly,
		flow: params.rivers.flow,
	})
	const craterKm = LANDFORM_IMPACTS.compute({
		mesh,
		seed: params.seed,
		planetRadiusKm,
		isLand: params.isLand,
		rock: params.surface.rock,
		glaciated: params.surface.glaciated,
		rainfallAnnual: params.rainfall.annual,
		stampedCraters: params.stampedCraters,
	})
	const context = { ...params, relief, craterKm }
	const region: number[] = []
	const type: number[] = []
	const rank: number[] = []
	const sizeCells: number[] = []
	const counts = {} as Record<LandformType, number>
	const candidates = {} as Record<LandformType, number>
	const markers = new Map<LandformType, LandformFeature[]>()
	for (const rule of rules) {
		const found = features({
			mesh,
			score: rule.score(context),
			minCells: rule.minCells,
			maxCells: rule.maxCells,
		})
		candidates[rule.type] = found.length
		const winner = YIELDS_TO[rule.type]
		const kept = pick({
			mesh,
			planetRadiusKm,
			features: clearOf({
				mesh,
				features: found,
				taken: winner ? (markers.get(winner) ?? []) : [],
			}),
			spacingKm: rule.spacingKm,
			maxCount: rule.maxCount,
		})
		markers.set(rule.type, kept)
		counts[rule.type] = kept.length
		kept.forEach((feature, i) => {
			region.push(feature.region)
			type.push(typeCode[rule.type])
			rank.push(i)
			sizeCells.push(feature.sizeCells)
		})
	}
	return {
		sites: {
			region: Int32Array.from(region),
			type: Uint8Array.from(type),
			rank: Uint16Array.from(rank),
			sizeCells: Int32Array.from(sizeCells),
		},
		stats: {
			counts,
			candidates,
			total: region.length,
			stageMs: performance.now() - startedAt,
		},
	}
}

export const LANDFORMS = { types, typeCode, groupOf, vents, compute }
