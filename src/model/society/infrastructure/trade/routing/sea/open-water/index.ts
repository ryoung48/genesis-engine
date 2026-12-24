import { BUCKET_QUEUE } from "@/model/shared/bucket-queue"
import { MATH } from "@/model/shared/math/core"
import { DistanceHeap } from "@/model/shared/min-heap"
import { UNITS } from "@/model/shared/units"
import { PATHFIND } from "@/model/society/infrastructure/pathfinding"
import { ROUTE_TUNING } from "@/model/society/infrastructure/trade/routing/route-tuning"
import type {
	LongestStretchParams,
	OpenWater,
	OpenWaterFieldParams,
	OpenWaterLimitParams,
	OpenWaterPairsParams,
	OpenWaterPathParams,
	RegionPair,
	SailedLabel,
	SailedLabels,
	SailParams,
} from "@/model/society/infrastructure/trade/routing/sea/open-water/types"

const TUNING = ROUTE_TUNING.sea.openWater

function limitKm({ leaderLevel }: OpenWaterLimitParams): number {
	if (leaderLevel >= TUNING.oceanLevel) return Number.POSITIVE_INFINITY
	const km = MATH.piecewise({
		domain: [...TUNING.levels],
		range: [...TUNING.limitsKm],
		x: leaderLevel,
	})
	return Math.floor(km / TUNING.stepKm) * TUNING.stepKm
}

function field({ state, planetRadiusKm }: OpenWaterFieldParams): OpenWater {
	const { regionAdjOffset, regionAdjList, regionIsLand, r_xyz } = state
	const count = state.regionProvince.length
	const region = new Uint8Array(count)
	const slotKm = new Float32Array(regionAdjList.length)
	if (regionIsLand.length === 0) return { region, slotKm }
	const km = ({ from, to }: RegionPair) =>
		UNITS.regionDistanceKm({
			r_xyz,
			fromRegion: from,
			toRegion: to,
			planetRadiusKm,
		})
	const landKm = new Float64Array(count).fill(Infinity)
	const nearestLand = new Int32Array(count).fill(-1)
	const heap = new DistanceHeap()
	const spread = (from: number) => {
		for (
			let slot = regionAdjOffset[from];
			slot < regionAdjOffset[from + 1];
			slot++
		) {
			const to = regionAdjList[slot]
			if (regionIsLand[to]) continue
			const distance = km({ from: nearestLand[from], to })
			if (distance >= landKm[to]) continue
			landKm[to] = distance
			nearestLand[to] = nearestLand[from]
			heap.push(distance, to)
		}
	}
	for (let land = 0; land < count; land++) {
		if (!regionIsLand[land]) continue
		landKm[land] = 0
		nearestLand[land] = land
		spread(land)
	}
	while (heap.size) {
		const { key } = heap
		const water = heap.pop()
		if (key === landKm[water]) spread(water)
	}
	for (let r = 0; r < count; r++)
		region[r] = Number(landKm[r] > TUNING.nearLandKm)
	for (let from = 0; from < count; from++)
		for (
			let slot = regionAdjOffset[from];
			slot < regionAdjOffset[from + 1];
			slot++
		) {
			const to = regionAdjList[slot]
			if (region[from] || region[to]) slotKm[slot] = km({ from, to })
		}
	return { region, slotKm }
}

function longestKm({
	state,
	openWater,
	pathRegions,
}: LongestStretchParams): number {
	let longest = 0
	let stretch = 0
	for (let i = 1; i < pathRegions.length; i++) {
		const to = pathRegions[i]
		let slot = state.regionAdjOffset[pathRegions[i - 1]]
		while (state.regionAdjList[slot] !== to) slot++
		stretch += openWater.slotKm[slot]
		longest = Math.max(longest, stretch)
		if (!openWater.region[to]) stretch = 0
	}
	return longest
}

// Cheapest first, and a region is sailed again whenever a dearer way reaches it
// after at least one step less open water, so a longer way along the coast is
// found where the direct one is too wide.
function sail({
	state,
	openWater,
	waterLandmark,
	waterDepthPenalty,
	limitKm: limit,
	edgeUsed,
	sources,
	labels,
	target,
	onStep,
}: SailParams): number {
	const { regionAdjOffset, regionAdjList } = state
	const { costScale } = ROUTE_TUNING.search
	const newEdgeCost = ROUTE_TUNING.sea.newEdgeCost * costScale
	const existingEdgeCost = ROUTE_TUNING.sea.existingEdgeCost * costScale
	const count = openWater.region.length
	const openKm = new Float64Array(count).fill(Infinity)
	const owner = new Int32Array(count).fill(-1)
	const latest = new Int32Array(count).fill(-1)
	const queue = BUCKET_QUEUE.create({
		distance: labels.cost,
		bucketCount: ROUTE_TUNING.search.seaBucketCount,
	})
	const add = ({ region, cost, openKm: km, previous, owner }: SailedLabel) => {
		const known = latest[region]
		if (
			known >= 0 &&
			labels.cost[known] <= cost &&
			labels.openKm[known] < km + TUNING.stepKm
		)
			return
		latest[region] = labels.region.length
		labels.region.push(region)
		labels.cost.push(cost)
		labels.openKm.push(km)
		labels.previous.push(previous)
		labels.owner.push(owner)
		queue.push(latest[region])
	}
	sources.forEach((region, index) => {
		add({ region, cost: 0, openKm: 0, previous: -1, owner: index })
	})
	while (queue.size > 0) {
		const label = queue.pop()
		if (label < 0) break
		const region = labels.region[label]
		const sailedKm = labels.openKm[label]
		if (sailedKm > openKm[region] - TUNING.stepKm) continue
		openKm[region] = sailedKm
		owner[region] = labels.owner[label]
		if (region === target) return label
		for (
			let slot = regionAdjOffset[region];
			slot < regionAdjOffset[region + 1];
			slot++
		) {
			const neighbor = regionAdjList[slot]
			if (state.landmarks.regionLandmark[neighbor] !== waterLandmark) continue
			onStep({ label, slot, openKm, owner })
			const nextKm = sailedKm + openWater.slotKm[slot]
			if (nextKm > limit) continue
			const arrivedKm = openWater.region[neighbor] ? nextKm : 0
			if (arrivedKm > openKm[neighbor] - TUNING.stepKm) continue
			add({
				region: neighbor,
				cost:
					labels.cost[label] +
					(edgeUsed?.[slot] ? existingEdgeCost : newEdgeCost) +
					(waterDepthPenalty[region] + waterDepthPenalty[neighbor]) *
						(costScale / 2),
				openKm: arrivedKm,
				previous: label,
				owner: labels.owner[label],
			})
		}
	}
	return -1
}

function emptyLabels(): SailedLabels {
	return { region: [], cost: [], openKm: [], previous: [], owner: [] }
}

function neighborPairKeys({
	candidates,
	...sea
}: OpenWaterPairsParams): Set<number> {
	const span = candidates.length
	const labels = emptyLabels()
	const pairKeys = new Set<number>()
	sail({
		...sea,
		edgeUsed: null,
		sources: candidates.map((candidate) => candidate.portRegion),
		labels,
		target: -1,
		onStep: ({ label, slot, openKm, owner }) => {
			const neighbor = sea.state.regionAdjList[slot]
			const a = labels.owner[label]
			const b = owner[neighbor]
			if (b < 0 || a === b) return
			if (
				labels.openKm[label] + sea.openWater.slotKm[slot] + openKm[neighbor] <=
				sea.limitKm
			)
				pairKeys.add(PATHFIND.pairKey({ a, b, span }))
		},
	})
	return pairKeys
}

function findPath({
	startRegion,
	endRegion,
	...sea
}: OpenWaterPathParams): number[] {
	const labels = emptyLabels()
	const path: number[] = []
	for (
		let label = sail({
			...sea,
			sources: [startRegion],
			labels,
			target: endRegion,
			onStep: () => undefined,
		});
		label >= 0;
		label = labels.previous[label]
	)
		path.push(labels.region[label])
	return path.reverse()
}

export const OPEN_WATER = {
	limitKm,
	field,
	longestKm,
	neighborPairKeys,
	findPath,
}
