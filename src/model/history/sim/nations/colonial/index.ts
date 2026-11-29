import type {
	AssignColonialRelationsParams,
	ClosestColonizerParams,
	ColonizerCandidatesParams,
	FixColonialRelationsParams,
} from "@/model/history/sim/nations/colonial/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"

const MIN_COLONIZER_PROVINCES = 8
const COLONIAL_SPREAD_MULTIPLIER = 1.5

function colonizerCandidates({
	seeds,
	size,
	waterAccess,
	nationColonizer,
}: ColonizerCandidatesParams): number[] {
	return Array.from(seeds).flatMap((capital, nation) =>
		nationColonizer[nation] < 0 &&
		waterAccess[capital] >= 2 &&
		size[nation] >= MIN_COLONIZER_PROVINCES
			? [nation]
			: [],
	)
}

function closestColonizer({
	capital,
	colonizers,
	geography,
	techLevel,
}: ClosestColonizerParams): number {
	const { seeds, provinceSeeds, r_xyz, maxSpreadRad } = geography
	const minColonialDistRad = maxSpreadRad * COLONIAL_SPREAD_MULTIPLIER
	let bestColonizer = -1
	let bestDist = Infinity
	for (const nation of colonizers) {
		const seat = seeds[nation]
		if (techLevel && !(techLevel[seat] > techLevel[capital])) continue
		const distance = PLACEMENT_FRONTIER.provinceSeedDistance({
			aProvince: seat,
			bProvince: capital,
			provinceSeeds,
			r_xyz,
		})
		if (!(distance >= minColonialDistRad && distance < bestDist)) continue
		bestDist = distance
		bestColonizer = nation
	}
	return bestColonizer
}

function assignColonialRelations(params: AssignColonialRelationsParams): void {
	const {
		nationColonizer,
		assignment,
		seeds,
		size,
		colonialFraction,
		waterAccess,
		provinceSeeds,
	} = params

	const nationCount = seeds.length
	const totalMass = size.reduce((s, v) => s + v, 0)
	let budgetRemaining = Math.round(totalMass * colonialFraction)
	if (budgetRemaining <= 0) return

	// Precompute which nations own at least one ocean-coastal province.
	const nationHasOceanCoastal = new Array(nationCount).fill(false)
	for (let p = 0; p < provinceSeeds.length; p++) {
		const n = assignment[p]
		if (n >= 0 && waterAccess[p] >= 2) nationHasOceanCoastal[n] = true
	}

	const colonizers = colonizerCandidates(params)
	if (colonizers.length === 0) return

	const candidateSet = new Set(colonizers)
	const targets = Array.from(seeds).flatMap((capital, nation) =>
		nationHasOceanCoastal[nation] && !candidateSet.has(nation)
			? [{ nation, capital }]
			: [],
	)
	if (targets.length === 0) return

	// Deterministic shuffle so colony type/size isn't ordered by habitability.
	for (let i = targets.length - 1; i > 0; i--) {
		const h = ((i * 2654435761) ^ (targets[i].capital * 31337)) >>> 0
		const j = (h >>> 0) % (i + 1)
		;[targets[i], targets[j]] = [targets[j], targets[i]]
	}

	for (const target of targets) {
		if (budgetRemaining <= 0) break
		const bestColonizer = closestColonizer({
			capital: target.capital,
			colonizers,
			geography: params,
			techLevel: null,
		})
		if (bestColonizer < 0) continue

		nationColonizer[target.nation] = bestColonizer
		budgetRemaining -= size[target.nation]
	}
}

function fixColonialRelations(params: FixColonialRelationsParams): void {
	const { seeds, nationColonizer, techLevel } = params
	if (!nationColonizer.some((overlord) => overlord >= 0)) return
	const colonizers = colonizerCandidates(params)
	for (const [nation, overlord] of nationColonizer.entries()) {
		if (overlord < 0) continue
		const capital = seeds[nation]
		if (techLevel[seeds[overlord]] > techLevel[capital]) continue
		nationColonizer[nation] = closestColonizer({
			capital,
			colonizers,
			geography: params,
			techLevel,
		})
	}
}

export const COLONIAL = { assignColonialRelations, fixColonialRelations }
