import type {
	AssignColonialRelationsParams,
	ClosestColonizerParams,
	ColonizeParams,
	InlandParentParams,
	LandBordersParams,
	NewestLandShareParams,
	SplitByAgeParams,
} from "@/model/history/sim/nations/colonial/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { STATELESS_FRONTIER } from "@/model/history/sim/nations/stateless-frontier"
import { TECH_LEVEL } from "@/model/society/tech-level"

const MIN_COLONIZER_PROVINCES = 8
const COLONIAL_SPREAD_MULTIPLIER = 1.5
// The 1066 start. State land added since then belongs to the newest states.
const NEWEST_BASELINE_TECH_LEVEL = 2.45

function newestLandShare({ techLevel }: NewestLandShareParams): number {
	const held = TECH_LEVEL.stateHeld({ techLevel })
	if (held <= 0) return 0
	return Math.max(
		0,
		1 - TECH_LEVEL.stateHeld({ techLevel: NEWEST_BASELINE_TECH_LEVEL }) / held,
	)
}

function newestNations({
	seeds,
	size,
	newestLandShare,
	contactYear,
	arrivalYear,
}: SplitByAgeParams): number[] {
	const ranked = Array.from(seeds, (_, nation) => nation).sort(
		(a, b) =>
			contactYear[seeds[b]] - contactYear[seeds[a]] ||
			arrivalYear[seeds[b]] - arrivalYear[seeds[a]] ||
			a - b,
	)
	let land = size.reduce((sum, value) => sum + value, 0) * newestLandShare
	return ranked.filter((nation) => {
		const newest = land > 0
		land -= size[nation]
		return newest
	})
}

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
	blockedColonizers,
}: ClosestColonizerParams): number {
	const { seeds, techLevel, provinceSeeds, r_xyz, maxSpreadRad } = geography
	const capital = seeds[target]
	const minColonialDistRad = maxSpreadRad * COLONIAL_SPREAD_MULTIPLIER
	let bestColonizer = -1
	let bestDist = Infinity
	for (const nation of colonizers) {
		const seat = seeds[nation]
		if (
			blockedColonizers.has(nation) ||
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

function inlandParent({
	target,
	neighbors,
	geography,
	landBorders,
}: InlandParentParams): number {
	const { seeds, techLevel, nationColonizer } = geography
	const parent = neighbors.get(target)?.find((neighbor) => {
		const overlord = nationColonizer[neighbor]
		return (
			overlord >= 0 &&
			techLevel[seeds[overlord]] > techLevel[seeds[target]] &&
			!landBorders.has(target * seeds.length + overlord)
		)
	})
	return parent ?? -1
}

function colonize({
	queue,
	budgets,
	colonizers,
	geography,
	landBorders,
}: ColonizeParams): void {
	const { seeds, size, nationColonizer, colonyRoot } = geography
	const neighbors = new Map<number, number[]>()
	for (const key of Array.from(landBorders).sort((a, b) => a - b)) {
		const nation = Math.floor(key / seeds.length)
		const list = neighbors.get(nation) ?? []
		list.push(key % seeds.length)
		neighbors.set(nation, list)
	}
	const remaining = budgets.slice()
	const pending = new Set(queue)
	const activeColonizers = new Set(
		Array.from(nationColonizer).filter((n) => n >= 0),
	)
	const blockedColonizers = new Set<number>()
	for (let nation = 0; nation < seeds.length; nation++) {
		if (nationColonizer[nation] < 0) continue
		for (const neighbor of neighbors.get(nation) ?? [])
			blockedColonizers.add(neighbor)
	}
	let grew = true
	while (grew) {
		grew = false
		for (const target of pending) {
			const { nation, pool, coastal } = target
			if (remaining[pool] <= 0) continue
			if (
				(neighbors.get(nation) ?? []).some((neighbor) =>
					activeColonizers.has(neighbor),
				)
			) {
				pending.delete(target)
				continue
			}
			if (coastal) {
				const overlord = closestColonizer({
					target: nation,
					colonizers,
					geography,
					landBorders,
					blockedColonizers,
				})
				if (overlord < 0) {
					pending.delete(target)
					continue
				}
				nationColonizer[nation] = overlord
			} else {
				const parent = inlandParent({
					target: nation,
					neighbors,
					geography,
					landBorders,
				})
				if (parent < 0) continue
				nationColonizer[nation] = nationColonizer[parent]
				colonyRoot[nation] =
					colonyRoot[parent] >= 0 ? colonyRoot[parent] : parent
			}
			activeColonizers.add(nationColonizer[nation])
			for (const neighbor of neighbors.get(nation) ?? [])
				blockedColonizers.add(neighbor)
			remaining[pool] -= size[nation]
			pending.delete(target)
			grew = true
			break
		}
	}
}

function assignColonialRelations(params: AssignColonialRelationsParams): void {
	const {
		assignment,
		seeds,
		size,
		colonialFraction,
		waterAccess,
		provinceSeeds,
	} = params

	const nationCount = seeds.length
	const totalMass = size.reduce((s, v) => s + v, 0)
	const budget = Math.round(totalMass * colonialFraction)
	if (budget <= 0) return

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
		candidateSet.has(nation)
			? []
			: [{ nation, capital, coastal: nationHasOceanCoastal[nation] }],
	)
	if (targets.length === 0) return

	// Deterministic shuffle so colony type/size isn't ordered by habitability.
	for (let i = targets.length - 1; i > 0; i--) {
		const h = ((i * 2654435761) ^ (targets[i].capital * 31337)) >>> 0
		const j = (h >>> 0) % (i + 1)
		;[targets[i], targets[j]] = [targets[j], targets[i]]
	}

	const targetOf = new Map(targets.map((target) => [target.nation, target]))
	const newest = newestNations(params).flatMap((nation) => {
		const target = targetOf.get(nation)
		return target ? [{ ...target, pool: 0 }] : []
	})
	const isNewest = new Set(newest.map(({ nation }) => nation))
	const older = targets.flatMap((target) =>
		isNewest.has(target.nation) ? [] : [{ ...target, pool: 1 }],
	)
	const olderBudget = Math.round(budget * params.olderColonyShare)
	const bordered = STATELESS_FRONTIER.find({ ...params, nationCount })
	const queue = [newest, older].flatMap((pool) => {
		const coastal = pool
			.filter((target) => target.coastal)
			.sort((a, b) => bordered[b.nation] - bordered[a.nation])
		let next = 0
		return pool.map((target) => (target.coastal ? coastal[next++] : target))
	})
	colonize({
		queue,
		budgets: [budget - olderBudget, olderBudget],
		colonizers,
		geography: params,
		landBorders: landBordersBetween(params),
	})
}

export const COLONIAL = { assignColonialRelations, newestLandShare }
