import type {
	AssignColonialRelationsParams,
	ClosestColonizerParams,
	LandBordersParams,
} from "@/model/history/sim/nations/colonial/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"

const MIN_COLONIZER_PROVINCES = 8
const COLONIAL_SPREAD_MULTIPLIER = 1.5

function landBordersBetween({
	seeds,
	assignment,
	regionProvince,
	regionAdjOffset,
	regionAdjList,
}: LandBordersParams): Set<number> {
	const borders = new Set<number>()
	for (let region = 0; region < regionProvince.length; region++) {
		const province = regionProvince[region]
		const nation = province < 0 ? -1 : assignment[province]
		if (nation < 0) continue
		for (
			let i = regionAdjOffset[region];
			i < regionAdjOffset[region + 1];
			i++
		) {
			const neighbor = regionProvince[regionAdjList[i]]
			const other = neighbor < 0 ? -1 : assignment[neighbor]
			if (other >= 0 && other !== nation)
				borders.add(nation * seeds.length + other)
		}
	}
	return borders
}

function closestColonizer({
	target,
	colonizers,
	geography,
	landBorders,
}: ClosestColonizerParams): number {
	const { seeds, techLevel, provinceSeeds, r_xyz, maxSpreadRad } = geography
	const capital = seeds[target]
	const minColonialDistRad = maxSpreadRad * COLONIAL_SPREAD_MULTIPLIER
	let bestColonizer = -1
	let bestDist = Infinity
	for (const nation of colonizers) {
		const seat = seeds[nation]
		if (
			!(techLevel[seat] > techLevel[capital]) ||
			landBorders.has(target * seeds.length + nation)
		)
			continue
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

	const colonizers = Array.from(seeds).flatMap((capital, nation) =>
		waterAccess[capital] >= 2 && size[nation] >= MIN_COLONIZER_PROVINCES
			? [nation]
			: [],
	)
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

	const landBorders = landBordersBetween(params)
	for (const target of targets) {
		if (budgetRemaining <= 0) break
		const bestColonizer = closestColonizer({
			target: target.nation,
			colonizers,
			geography: params,
			landBorders,
		})
		if (bestColonizer < 0) continue

		nationColonizer[target.nation] = bestColonizer
		budgetRemaining -= size[target.nation]
	}
}

export const COLONIAL = { assignColonialRelations }
