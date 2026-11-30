import type {
	PlaceCountriesParams,
	PlacedCountries,
} from "@/model/history/sim/nations/placement/countries/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { TITLE_CLAIM } from "@/model/history/sim/nations/title-claim"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"

// Leftover land goes to a neighbour that stays in its size bucket whenever one
// exists; this outweighs any placement score, which stays within a few units.
// When every neighbour would cross a bucket edge, the pocket founds its own
// realm if it has an eligible capital and otherwise joins the largest
// neighbour, where a few extra provinces move the size profile least.
const BUCKET_CROSSING_PENALTY = 1000

function placeCountries({
	provinces,
	active: baseActive,
	habitability,
	waterAccess,
	provinceContinent,
	migrationWave,
	r_xyz,
	seed,
	maxSpreadRad,
	targets,
	targetAreasKm2,
	policy,
	agrarian,
}: PlaceCountriesParams): PlacedCountries {
	const provinceCount = provinces.count
	const active = baseActive
	const activeCount = active.reduce((a, b) => a + b, 0)
	if (activeCount === 0)
		return {
			assignment: new Int32Array(provinceCount).fill(-1),
			seeds: [],
			sizes: [],
		}
	const noise = new SimplexNoise(seed ^ 0xdeadbeef)
	const assignment = new Int32Array(provinceCount).fill(-1)
	const blocked = new Uint8Array(provinceCount)
	const seeds: number[] = []
	const sizes: number[] = []
	const claimedArea: number[] = []
	let assigned = 0

	for (let targetIdx = 0; targetIdx < targets.length; targetIdx++) {
		const target = targets[targetIdx]
		const components = PLACEMENT_FRONTIER.buildOpenComponents({
			active,
			assignment,
			adjOffset: provinces.adjOffset,
			adjList: provinces.adjList,
		})
		const seedProvince = PLACEMENT_FRONTIER.selectSeed({
			seed: seed + targetIdx,
			target,
			active,
			assignment,
			blocked,
			habitability,
			waterAccess,
			migrationWave: migrationWave,
			provinceContinent,
			componentId: components.componentId,
			componentSizes: components.sizes,
			adjOffset: provinces.adjOffset,
			adjList: provinces.adjList,
			agrarian,
		})
		if (seedProvince < 0) continue

		const nation = seeds.length
		const seedUnit = TITLE_CLAIM.unitFor({
			titles: policy.titles,
			members: policy.titleMembers,
			provinceCount,
			assignment,
			province: seedProvince,
			remaining: target,
		})
		const seat =
			seedUnit.title >= 0 ? policy.titles.seat[seedUnit.title] : seedProvince
		const root = PLACEMENT_FRONTIER.capitalEligible({
			agrarian,
			province: seat,
		})
			? seat
			: seedProvince
		seeds.push(root)
		sizes.push(0)
		claimedArea.push(0)

		const frontier = new Set<number>()
		const claimUnit = (unit: number[]) => {
			for (const province of unit) {
				claimedArea[nation] += provinces.areaKm2?.[province] ?? 0
				PLACEMENT_FRONTIER.claimProvinceDynamic({
					nation,
					province,
					active,
					assignment,
					sizes,
					frontier,
					adjOffset: provinces.adjOffset,
					adjList: provinces.adjList,
				})
				assigned++
			}
		}
		claimUnit(seedUnit.provinces)

		while (
			targetAreasKm2 && provinces.areaKm2
				? claimedArea[nation] < targetAreasKm2[targetIdx]
				: sizes[nation] < target
		) {
			const claim = PLACEMENT_FRONTIER.bestClaim({
				target,
				nation,
				seedProvince: root,
				frontier,
				active,
				assignment,
				habitability,
				waterAccess,
				r_xyz,
				provinceSeeds: provinces.seeds,
				adjOffset: provinces.adjOffset,
				adjList: provinces.adjList,
				noise,
				maxSpreadRad,
				sharedBorderWeight: PLACEMENT_FRONTIER.sharedBorderWeight,
			})
			if (claim < 0) break
			claimUnit(
				TITLE_CLAIM.unitFor({
					titles: policy.titles,
					members: policy.titleMembers,
					provinceCount,
					assignment,
					province: claim,
					remaining: Math.max(1, target - sizes[nation]),
				}).provinces,
			)
		}

		const blockHops = Math.max(1, Math.round(Math.sqrt(target) * 0.5))
		PLACEMENT_FRONTIER.markBlocked({
			start: root,
			hops: blockHops,
			active,
			blocked,
			adjOffset: provinces.adjOffset,
			adjList: provinces.adjList,
		})
	}

	if (assigned < activeCount) {
		const components = PLACEMENT_FRONTIER.buildOpenComponents({
			active,
			assignment,
			adjOffset: provinces.adjOffset,
			adjList: provinces.adjList,
		})
		const componentMembers: number[][] = new Array(components.sizes.length)
		for (let i = 0; i < componentMembers.length; i++) componentMembers[i] = []
		for (let p = 0; p < provinceCount; p++) {
			const cid = components.componentId[p]
			if (cid >= 0) componentMembers[cid].push(p)
		}

		for (let cid = 0; cid < componentMembers.length; cid++) {
			const members = componentMembers[cid]
			if (members.length === 0) continue
			const memberArea = members.reduce(
				(sum, p) => sum + (provinces.areaKm2?.[p] ?? 0),
				0,
			)
			const sizeFor = (nation: number) =>
				targetAreasKm2 && provinces.areaKm2
					? [
							Math.max(1, Math.round(claimedArea[nation] / 10000)),
							Math.max(
								1,
								Math.round((claimedArea[nation] + memberArea) / 10000),
							),
						]
					: [sizes[nation], sizes[nation] + members.length]

			let bestNation = -1
			let bestScore = -Infinity
			let largestNation = -1
			for (let i = 0; i < members.length; i++) {
				const province = members[i]
				for (
					let j = provinces.adjOffset[province],
						jEnd = provinces.adjOffset[province + 1];
					j < jEnd;
					j++
				) {
					const nation = assignment[provinces.adjList[j]]
					if (nation < 0) continue
					if (largestNation < 0 || sizes[nation] > sizes[largestNation])
						largestNation = nation
					const score =
						PLACEMENT_FRONTIER.nationPlacementScore({
							province,
							habitability,
							waterAccess,
							provinceContinent,
							target: members.length,
						}) -
						sizes[nation] * 0.02 -
						(TARGET_PROFILE.bucketOf({ size: sizeFor(nation)[0] }) ===
						TARGET_PROFILE.bucketOf({ size: sizeFor(nation)[1] })
							? 0
							: BUCKET_CROSSING_PENALTY)
					if (score > bestScore) {
						bestScore = score
						bestNation = nation
					}
				}
			}

			const nation = seeds.length
			let seedProvince = -1
			let seedScore = -Infinity
			for (let i = 0; i < members.length; i++) {
				const province = members[i]
				if (!PLACEMENT_FRONTIER.capitalEligible({ agrarian, province }))
					continue
				const score =
					PLACEMENT_FRONTIER.nationPlacementScore({
						province,
						habitability,
						waterAccess,
						provinceContinent,
						target: members.length,
					}) * (agrarian ? agrarian[province] : 1)
				if (score > seedScore) {
					seedProvince = province
					seedScore = score
				}
			}
			const crosses = bestScore < -BUCKET_CROSSING_PENALTY / 2
			const recipient =
				bestNation >= 0 && !crosses
					? bestNation
					: seedProvince < 0
						? largestNation
						: -1
			if (recipient >= 0) {
				for (let i = 0; i < members.length; i++) {
					assignment[members[i]] = recipient
				}
				sizes[recipient] += members.length
				claimedArea[recipient] += memberArea
				assigned += members.length
				continue
			}
			if (seedProvince < 0) continue
			seeds.push(seedProvince)
			sizes.push(members.length)
			claimedArea.push(memberArea)
			for (let i = 0; i < members.length; i++) {
				assignment[members[i]] = nation
			}
			assigned += members.length
		}
	}

	return { assignment, seeds, sizes }
}

export const PLACEMENT_COUNTRIES = { place: placeCountries }
