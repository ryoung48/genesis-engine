import type {
	PlaceCountriesParams,
	PlacedCountries,
	SharePocketParams,
} from "@/model/history/sim/nations/placement/countries/types"
import { PLACEMENT_FORAGER_LAND } from "@/model/history/sim/nations/placement/forager-land"
import type { RealmLandParams } from "@/model/history/sim/nations/placement/forager-land/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { TITLE_CLAIM } from "@/model/history/sim/nations/title-claim"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"

// Leftover land goes to a neighbour that stays in its size bucket whenever one
// exists; this outweighs any placement score, which stays within a few units.
// When every neighbour would cross a bucket edge, the pocket founds its own
// realm if it has an eligible capital and otherwise joins the largest
// neighbour, where a few extra provinces move the size profile least. A pocket
// its new owner has no room for under the forager limit is shared out instead.
const BUCKET_CROSSING_PENALTY = 1000

// Hands a pocket out one province at a time, each to the realm it lies closest
// to for that realm's size. Land no neighbour has room for stays unassigned.
function sharePocket({
	members,
	provinces,
	assignment,
	seeds,
	sizes,
	r_xyz,
	foragerLand,
	claim,
}: SharePocketParams): void {
	const { adjOffset, adjList } = provinces
	const open = new Set(members)
	const border = new Set(
		members.filter((p) => {
			for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++)
				if (assignment[adjList[j]] >= 0) return true
			return false
		}),
	)
	for (;;) {
		let nearest = Infinity
		let taken = -1
		let recipient = -1
		for (const province of border)
			for (let j = adjOffset[province]; j < adjOffset[province + 1]; j++) {
				const nation = assignment[adjList[j]]
				if (nation < 0) continue
				const reach =
					PLACEMENT_FRONTIER.provinceSeedDistance({
						aProvince: seeds[nation],
						bProvince: province,
						provinceSeeds: provinces.seeds,
						r_xyz,
					}) / Math.sqrt(sizes[nation] + 1)
				if (
					reach < nearest &&
					foragerLand.fitsWith({ nation, provinces: [province] })
				) {
					nearest = reach
					taken = province
					recipient = nation
				}
			}
		if (taken < 0) return
		claim({ nation: recipient, provinces: [taken] })
		open.delete(taken)
		border.delete(taken)
		for (let j = adjOffset[taken]; j < adjOffset[taken + 1]; j++)
			if (open.has(adjList[j])) border.add(adjList[j])
	}
}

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
	leaderLevel,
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
	const foragerLand = PLACEMENT_FORAGER_LAND.track({
		provinces,
		agrarian,
		leaderLevel,
	})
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
		const homeUnit = TITLE_CLAIM.unitFor({
			titles: policy.titles,
			members: policy.titleMembers,
			provinceCount,
			assignment,
			province: seedProvince,
			remaining: target,
		})
		const seedUnit = foragerLand.fitsWith({
			nation,
			provinces: homeUnit.provinces,
		})
			? homeUnit
			: { provinces: [seedProvince], title: -1 }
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
			foragerLand.claim({ nation, provinces: unit })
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
				accepts: (province) =>
					foragerLand.fitsWith({ nation, provinces: [province] }),
			})
			if (claim < 0) break
			const unit = TITLE_CLAIM.unitFor({
				titles: policy.titles,
				members: policy.titleMembers,
				provinceCount,
				assignment,
				province: claim,
				remaining: Math.max(1, target - sizes[nation]),
			}).provinces
			claimUnit(
				foragerLand.fitsWith({ nation, provinces: unit }) ? unit : [claim],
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

		const join = ({ nation, provinces: joining }: RealmLandParams) => {
			foragerLand.claim({ nation, provinces: joining })
			for (const p of joining) {
				assignment[p] = nation
				claimedArea[nation] += provinces.areaKm2?.[p] ?? 0
			}
			sizes[nation] += joining.length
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
			if (recipient < 0 && seedProvince >= 0) {
				seeds.push(seedProvince)
				sizes.push(0)
				claimedArea.push(0)
			}
			const holder =
				recipient >= 0 ? recipient : seedProvince >= 0 ? nation : -1
			if (
				holder >= 0 &&
				foragerLand.fitsWith({ nation: holder, provinces: members })
			) {
				join({ nation: holder, provinces: members })
				continue
			}
			if (holder === nation) join({ nation, provinces: [seedProvince] })
			sharePocket({
				members: members.filter((p) => assignment[p] < 0),
				provinces,
				assignment,
				seeds,
				sizes,
				r_xyz,
				foragerLand,
				claim: join,
			})
		}
	}

	return { assignment, seeds, sizes }
}

export const PLACEMENT_COUNTRIES = { place: placeCountries }
