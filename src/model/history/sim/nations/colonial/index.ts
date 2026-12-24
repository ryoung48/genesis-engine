import type {
	AssignColonialRelationsParams,
	AssignEraParams,
	ClosestColonizerParams,
	ColonialTarget,
	ColonizeParams,
	InlandParentParams,
	LandBordersParams,
	NewestLandShareParams,
	ShuffledTargetsParams,
	SplitByAgeParams,
} from "@/model/history/sim/nations/colonial/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { TECH_LEVEL } from "@/model/society/tech-level"

const MIN_COLONIZER_PROVINCES = 8
const COLONIAL_SPREAD_MULTIPLIER = 1.5
const OCEAN_COASTAL = 2
const NEWEST = 0
const OLDER = 1
// The 1066 start. State land added since then belongs to the newest states.
const NEWEST_BASELINE_LEADER_LEVEL = 3.296

function newestLandShare({ leaderLevel }: NewestLandShareParams): number {
	const held = TECH_LEVEL.stateHeld({ leaderLevel })
	if (held <= 0) return 0
	return Math.max(
		0,
		1 -
			TECH_LEVEL.stateHeld({ leaderLevel: NEWEST_BASELINE_LEADER_LEVEL }) /
				held,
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
	anyTech,
}: ClosestColonizerParams): number {
	const { seeds, techLevel, nationColonizer } = geography
	const { provinceSeeds, r_xyz, maxSpreadRad } = geography
	const capital = seeds[target]
	const minColonialDistRad = maxSpreadRad * COLONIAL_SPREAD_MULTIPLIER
	let bestColonizer = -1
	let bestDist = Infinity
	for (const nation of colonizers) {
		const seat = seeds[nation]
		if (
			blockedColonizers.has(nation) ||
			nationColonizer[nation] >= 0 ||
			!(anyTech || techLevel[seat] > techLevel[capital]) ||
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
	anyTech,
}: InlandParentParams): number {
	const { seeds, techLevel, nationColonizer } = geography
	const parent = neighbors.get(target)?.find((neighbor) => {
		const overlord = nationColonizer[neighbor]
		return (
			overlord >= 0 &&
			(anyTech || techLevel[seeds[overlord]] > techLevel[seeds[target]]) &&
			!landBorders.has(target * seeds.length + overlord)
		)
	})
	return parent ?? -1
}

// Colonies stay clear of every empire. A former colony may border an empire
// other than its own, and one on the newest land may have caught up in tech.
function colonize({
	queue,
	budgets,
	colonizers,
	geography,
	landBorders,
	former,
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
		if (former || nationColonizer[nation] < 0) continue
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
				activeColonizers.has(nation) ||
				(!former &&
					(neighbors.get(nation) ?? []).some((neighbor) =>
						activeColonizers.has(neighbor),
					))
			) {
				pending.delete(target)
				continue
			}
			const anyTech = former && pool === NEWEST
			if (coastal) {
				const overlord = closestColonizer({
					target: nation,
					colonizers,
					geography,
					landBorders,
					blockedColonizers,
					anyTech,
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
					anyTech,
				})
				if (parent < 0) continue
				nationColonizer[nation] = nationColonizer[parent]
				colonyRoot[nation] =
					colonyRoot[parent] >= 0 ? colonyRoot[parent] : parent
			}
			activeColonizers.add(nationColonizer[nation])
			if (!former)
				for (const neighbor of neighbors.get(nation) ?? [])
					blockedColonizers.add(neighbor)
			remaining[pool] -= size[nation]
			pending.delete(target)
			grew = true
			break
		}
	}
}

function shuffledTargets({
	seeds,
	coastal,
	excluded,
}: ShuffledTargetsParams): ColonialTarget[] {
	const targets = Array.from(seeds).flatMap((capital, nation) =>
		excluded.has(nation)
			? []
			: [{ nation, capital, coastal: coastal[nation], pool: OLDER }],
	)
	// Deterministic shuffle so colony type/size isn't ordered by habitability.
	for (let i = targets.length - 1; i > 0; i--) {
		const h = ((i * 2654435761) ^ (targets[i].capital * 31337)) >>> 0
		const j = (h >>> 0) % (i + 1)
		;[targets[i], targets[j]] = [targets[j], targets[i]]
	}
	return targets
}

function assignEra({
	params,
	colonizers,
	excluded,
	newest,
	coastal,
	landBorders,
	nationColonizer,
	fraction,
	olderShare,
	former,
}: AssignEraParams): void {
	const land = params.size.reduce((sum, value) => sum + value, 0)
	const budget = Math.round(land * fraction)
	if (budget <= 0 || colonizers.length === 0) return
	const targets = shuffledTargets({ seeds: params.seeds, coastal, excluded })
	if (targets.length === 0) return
	const targetOf = new Map(targets.map((target) => [target.nation, target]))
	const first = newest.flatMap((nation) => {
		const target = targetOf.get(nation)
		return target ? [{ ...target, pool: NEWEST }] : []
	})
	const isNewest = new Set(newest)
	const olderBudget = Math.round(budget * olderShare)
	colonize({
		queue: [...first, ...targets.filter(({ nation }) => !isNewest.has(nation))],
		budgets: [budget - olderBudget, olderBudget],
		colonizers,
		geography: { ...params, nationColonizer },
		landBorders,
		former,
	})
}

function assignColonialRelations(params: AssignColonialRelationsParams): void {
	const { assignment, seeds, size, waterAccess, governmentType } = params
	const { nationColonizer, formerColonizer } = params
	if (params.colonialFraction + params.formerFraction <= 0) return
	const coastal = new Array<boolean>(seeds.length).fill(false)
	for (let p = 0; p < assignment.length; p++) {
		const n = assignment[p]
		if (n >= 0 && waterAccess[p] >= OCEAN_COASTAL) coastal[n] = true
	}
	const tribal = (capital: number) =>
		GOVERNMENT_CATALOG.familyOfIndex(governmentType[capital]) === "tribal"
	const colonizers = Array.from(seeds).flatMap((capital, nation) =>
		waterAccess[capital] >= OCEAN_COASTAL &&
		size[nation] >= MIN_COLONIZER_PROVINCES &&
		!tribal(capital)
			? [nation]
			: [],
	)
	const newest = newestNations(params)
	const landBorders = landBordersBetween(params)
	const shared = { params, newest, coastal, landBorders }
	assignEra({
		...shared,
		colonizers,
		excluded: new Set(colonizers),
		nationColonizer,
		fraction: params.colonialFraction,
		olderShare: params.olderColonyShare,
		former: false,
	})
	const everColonizer = nationColonizer.slice()
	const isNewest = new Set(newest)
	assignEra({
		...shared,
		colonizers: colonizers.filter((nation) => !isNewest.has(nation)),
		excluded: new Set(
			Array.from(seeds).flatMap((capital, nation) => {
				const colonizer = nationColonizer[nation]
				if (colonizer >= 0) return [nation, colonizer]
				return tribal(capital) ? [nation] : []
			}),
		),
		nationColonizer: everColonizer,
		fraction: params.formerFraction,
		olderShare: params.olderFormerShare,
		former: true,
	})
	formerColonizer.set(
		everColonizer.map((colonizer, nation) =>
			nationColonizer[nation] >= 0 ? -1 : colonizer,
		),
	)
}

export const COLONIAL = { assignColonialRelations, newestLandShare }
