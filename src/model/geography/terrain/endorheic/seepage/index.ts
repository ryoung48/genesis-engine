import type {
	SeepageDrain,
	SeepageDrainsParams,
	SeepageRateParams,
	TerminalSalinityParams,
} from "@/model/geography/terrain/endorheic/seepage/types"
import { GROUNDWATER_CONFIG } from "@/model/geography/terrain/groundwater-config"
import { UNITS } from "@/model/shared/units"

const C = GROUNDWATER_CONFIG
const M_PER_KM = 1000

function drains({
	mesh,
	planetRadiusKm,
	elevationKm,
	isLand,
	basinId,
	basin,
	from,
}: SeepageDrainsParams): SeepageDrain[] {
	const { adjOffset, adjList, r_xyz } = mesh
	const out: SeepageDrain[] = []
	const seen = new Set<number>([from])
	const stack = [from]
	while (stack.length > 0) {
		const region = stack.pop() as number
		for (let j = adjOffset[region]; j < adjOffset[region + 1]; j++) {
			const nb = adjList[j]
			if (seen.has(nb)) continue
			seen.add(nb)
			const distanceKm = UNITS.regionDistanceKm({
				r_xyz,
				fromRegion: from,
				toRegion: nb,
				planetRadiusKm,
			})
			if (distanceKm > C.seepRadiusKm) continue
			if (isLand[nb]) stack.push(nb)
			if (basinId[nb] === basin) continue
			out.push({
				headM: isLand[nb] ? elevationKm[nb] * M_PER_KM : 0,
				distanceM: distanceKm * M_PER_KM,
			})
		}
	}
	return out
}

function rateMs({ drains: candidates, surfaceM }: SeepageRateParams): number {
	let gradient = 0
	for (const { headM, distanceM } of candidates)
		gradient = Math.max(gradient, (surfaceM - headM) / distanceM)
	return C.seepKMs * Math.min(C.seepGradientMax, gradient)
}

function terminalSalinityGL({
	inflowM3s,
	seepageM3s,
}: TerminalSalinityParams): number {
	return seepageM3s > 0
		? (C.riverSalinityGL * inflowM3s) / seepageM3s
		: Number.POSITIVE_INFINITY
}

export const SEEPAGE = { drains, rateMs, terminalSalinityGL }
