import { BUCKET_QUEUE } from "@/model/shared/bucket-queue"
import { UNITS } from "@/model/shared/units"
import { PATHFIND } from "@/model/society/infrastructure/pathfinding"
import { EDGE_USAGE } from "@/model/society/infrastructure/trade/routing/edge-usage"
import {
	ROUTE_TUNING,
	routePopulationThresholds,
} from "@/model/society/infrastructure/trade/routing/route-tuning"
import { SEA_HIERARCHY } from "@/model/society/infrastructure/trade/routing/sea/hierarchy"
import { OPEN_WATER } from "@/model/society/infrastructure/trade/routing/sea/open-water"
import type {
	AppendSeaRoutesParams,
	SeaCandidatesParams,
	SeaNeighborPairsParams,
	SeaPathParams,
	SeaRouteLimitParams,
	WaterDepthPenaltyParams,
} from "@/model/society/infrastructure/trade/routing/sea/types"
import { ROUTE_SEARCH } from "@/model/society/infrastructure/trade/routing/search"
import type {
	SeaCandidateGroup,
	SeaNeighborWorkspace,
} from "@/model/society/infrastructure/trade/routing/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

function collectSeaCandidates({
	state,
	settlementRegions,
	settlementWaterLandmarks,
	settlementPortRegions,
	urbanPopulation,
	membership,
}: SeaCandidatesParams): SeaCandidateGroup[] {
	const thresholds = routePopulationThresholds(state.leaderLevel)
	const groups = new Map<number, SeaCandidateGroup>()
	const minWaterBodySize =
		state.regionProvince.length * ROUTE_TUNING.sea.minBodyShare
	for (let province = 0; province < state.P; province++) {
		const anchorRegion = settlementRegions[province] ?? -1
		const waterLandmark = settlementWaterLandmarks[province] ?? -1
		const portRegion = settlementPortRegions[province] ?? -1
		const population = urbanPopulation[province] ?? 0
		if (
			anchorRegion < 0 ||
			waterLandmark < 0 ||
			portRegion < 0 ||
			(state.landmarks.size[waterLandmark] ?? 0) < minWaterBodySize ||
			state.desolate[province] ||
			(membership
				? !membership[province]
				: population < thresholds.portSettlementMin)
		) {
			continue
		}
		const candidate = { province, anchorRegion, portRegion }
		const group = groups.get(waterLandmark)
		if (group) {
			group.candidates.push(candidate)
			continue
		}
		groups.set(waterLandmark, {
			waterLandmark,
			candidates: [candidate],
		})
	}
	return [...groups.values()]
}

function computeWaterDepthPenalty({
	state,
	planetRadiusKm,
}: WaterDepthPenaltyParams): Float32Array {
	const waterDepth = new Int32Array(state.regionProvince.length).fill(-1)
	const penalty = new Float32Array(state.regionProvince.length)
	const queue = new Int32Array(state.regionProvince.length)
	let head = 0
	let tail = 0

	for (let region = 0; region < state.regionProvince.length; region++) {
		if (state.regionIsLand.length > 0 && state.regionIsLand[region]) continue
		for (
			let i = state.regionAdjOffset[region],
				end = state.regionAdjOffset[region + 1];
			i < end;
			i++
		) {
			const neighbor = state.regionAdjList[i]
			if (state.regionIsLand.length === 0 || !state.regionIsLand[neighbor]) {
				continue
			}
			waterDepth[region] = 1
			queue[tail++] = region
			break
		}
	}

	while (head < tail) {
		const current = queue[head++]
		const nextDepth = waterDepth[current] + 1
		for (
			let i = state.regionAdjOffset[current],
				end = state.regionAdjOffset[current + 1];
			i < end;
			i++
		) {
			const neighbor = state.regionAdjList[i]
			if (waterDepth[neighbor] >= 0) {
				continue
			}
			waterDepth[neighbor] = nextDepth
			queue[tail++] = neighbor
		}
	}

	const radius = planetRadiusKm ?? UNITS.defaultPlanetRadiusKm
	const spacingKm = Math.sqrt(
		(4 * Math.PI * radius * radius) / state.regionProvince.length,
	)
	for (let region = 0; region < waterDepth.length; region++) {
		const depth = waterDepth[region]
		if (depth <= 0) continue
		const tail =
			depth === 1
				? ROUTE_TUNING.sea.coastalPenalty
				: ROUTE_TUNING.sea.nearCoastPenalty *
					Math.max(
						0,
						1 - ((depth - 2) * spacingKm) / ROUTE_TUNING.sea.clearanceKm,
					)
		penalty[region] = Math.round(tail * 2) / 2
	}
	return penalty
}

function computeSeaRouteMaxLengthKm({
	state,
	sourcePopulation,
	targetPopulation,
}: SeaRouteLimitParams): number {
	const thresholds = routePopulationThresholds(state.leaderLevel)
	return sourcePopulation < thresholds.shortRouteMaxPop &&
		targetPopulation < thresholds.shortRouteMaxPop
		? ROUTE_TUNING.sea.shortRouteMaxLengthKm
		: ROUTE_TUNING.sea.maxLengthKm
}

function floodPairKeys({
	state,
	waterLandmark,
	candidates,
	waterDepthPenalty,
	workspace,
}: SeaNeighborPairsParams): Set<number> {
	workspace.stamp++
	if (workspace.stamp === 0x7fffffff) {
		workspace.queued.fill(0)
		workspace.settled.fill(0)
		workspace.owner.fill(-1)
		workspace.stamp = 1
	}
	const stamp = workspace.stamp
	const queue = workspace.queue
	queue.clear()
	const pairKeys = new Set<number>()
	const candidateSpan = candidates.length

	for (let sourceIndex = 0; sourceIndex < candidates.length; sourceIndex++) {
		const region = candidates[sourceIndex]?.portRegion ?? -1
		if (region < 0) continue
		if (workspace.queued[region] !== stamp) {
			workspace.distance[region] = 0
			workspace.owner[region] = sourceIndex
			workspace.queued[region] = stamp
			queue.push(region)
		}
	}

	while (queue.size > 0) {
		const current = queue.pop()
		if (current < 0) break
		if (workspace.settled[current] === stamp) continue
		workspace.settled[current] = stamp
		for (
			let i = state.regionAdjOffset[current],
				end = state.regionAdjOffset[current + 1];
			i < end;
			i++
		) {
			const neighbor = state.regionAdjList[i]
			if (state.landmarks.regionLandmark[neighbor] !== waterLandmark) {
				continue
			}
			if (workspace.queued[neighbor] === stamp) {
				const currentOwner = workspace.owner[current]
				const neighborOwner = workspace.owner[neighbor]
				if (
					currentOwner >= 0 &&
					neighborOwner >= 0 &&
					currentOwner !== neighborOwner
				) {
					pairKeys.add(
						PATHFIND.pairKey({
							a: currentOwner,
							b: neighborOwner,
							span: candidateSpan,
						}),
					)
				}
			}
			const nextDistance =
				workspace.distance[current] +
				ROUTE_TUNING.sea.newEdgeCost * ROUTE_TUNING.search.costScale +
				(waterDepthPenalty[current] + waterDepthPenalty[neighbor]) *
					(ROUTE_TUNING.search.costScale / 2)
			if (
				workspace.queued[neighbor] !== stamp ||
				nextDistance < workspace.distance[neighbor]
			) {
				workspace.distance[neighbor] = nextDistance
				workspace.owner[neighbor] = workspace.owner[current]
				workspace.queued[neighbor] = stamp
				queue.push(neighbor)
			}
		}
	}

	return pairKeys
}

function collectSeaNeighborPairs(
	params: SeaNeighborPairsParams,
): Array<[number, number]> {
	const span = params.candidates.length
	const pairKeys = Number.isFinite(params.openWaterLimitKm)
		? OPEN_WATER.neighborPairKeys({
				...params,
				limitKm: params.openWaterLimitKm,
			})
		: floodPairKeys(params)
	return [...pairKeys]
		.map((key) => [Math.floor(key / span), key % span] as [number, number])
		.sort(
			([sourceA, targetA], [sourceB, targetB]) =>
				sourceA - sourceB || targetA - targetB,
		)
}

// The unlimited search is faster, so the limited one runs only where its way
// crosses too much open water.
function findSeaPath({
	workspace,
	openWater,
	openWaterLimitKm: limitKm,
	...sea
}: SeaPathParams): number[] {
	const { state, waterLandmark, edgeUsed } = sea
	const direct = ROUTE_SEARCH.findPath({
		...sea,
		workspace,
		groupId: waterLandmark,
		groupIds: null,
		kind: "sea",
	})
	const stretchKm = (pathRegions: number[]) =>
		OPEN_WATER.longestKm({ state, openWater, pathRegions })
	if (!Number.isFinite(limitKm) || stretchKm(direct) <= limitKm) return direct
	const path = OPEN_WATER.findPath({
		...sea,
		openWater,
		limitKm,
	})
	const straight = ROUTE_SEARCH.straightenSea({
		state,
		waterDepthPenalty: sea.waterDepthPenalty,
		edgeUsed,
		groupId: waterLandmark,
		path,
	})
	return stretchKm(straight) <= limitKm ? straight : path
}

function appendSeaRoutes({
	state,
	candidateGroups,
	waterDepthPenalty,
	openWater,
	openWaterLimitKm,
	workspace,
	neighborWorkspace,
	seaUsage,
	urbanPopulation,
	planetRadiusKm,
	routes,
	work,
}: AppendSeaRoutesParams): void {
	const thresholds = routePopulationThresholds(state.leaderLevel)
	for (const { waterLandmark, candidates } of candidateGroups) {
		const desired = new Set<number>()
		work.desired.set(waterLandmark, desired)
		if (candidates.length < 2) continue
		const candidatePopulation = candidates.map(
			(candidate) => urbanPopulation[candidate.province] ?? 0,
		)
		const neighborStart = performance.now()
		const neighborPairs = collectSeaNeighborPairs({
			state,
			waterLandmark,
			candidates,
			waterDepthPenalty,
			workspace: neighborWorkspace,
			openWater,
			openWaterLimitKm,
		})
		work.neighborMs += performance.now() - neighborStart
		const candidatePairs = SEA_HIERARCHY.pairs({
			count: candidates.length,
			edges: neighborPairs,
			lengths: neighborPairs.map(([a, b]) =>
				UNITS.regionDistanceKm({
					r_xyz: state.r_xyz,
					fromRegion: candidates[a].portRegion,
					toRegion: candidates[b].portRegion,
					planetRadiusKm,
				}),
			),
			roots: SEA_HIERARCHY.roots({
				edges: neighborPairs,
				flags: Uint8Array.from(candidatePopulation, (population) =>
					Number(population >= thresholds.shortRouteMaxPop),
				),
				weights: candidatePopulation,
			}),
			stretch: ROUTE_TUNING.sea.majorStretch,
		})
		for (const [sourceIndex, targetIndex] of candidatePairs) {
			const source = candidates[sourceIndex]
			const target = candidates[targetIndex]
			const maxLen = computeSeaRouteMaxLengthKm({
				state,
				sourcePopulation: candidatePopulation[sourceIndex],
				targetPopulation: candidatePopulation[targetIndex],
			})
			const key = PATHFIND.pairKey({
				a: source.province,
				b: target.province,
				span: state.P,
			})
			desired.add(key)
			if (work.stored.has(key) || (work.rejected.get(key) ?? -1) >= maxLen)
				continue
			if (work.rejected.has(key)) work.retried++
			work.attempted++
			work.rejected.set(key, maxLen)
			if (
				Math.max(
					UNITS.regionDistanceKm({
						r_xyz: state.r_xyz,
						fromRegion: source.anchorRegion,
						toRegion: target.anchorRegion,
						planetRadiusKm,
					}),
					UNITS.regionDistanceKm({
						r_xyz: state.r_xyz,
						fromRegion: source.portRegion,
						toRegion: target.portRegion,
						planetRadiusKm,
					}),
				) > maxLen
			) {
				continue
			}
			work.searched++
			const waterPath = findSeaPath({
				state,
				workspace,
				startRegion: source.portRegion,
				endRegion: target.portRegion,
				waterLandmark,
				edgeUsed: seaUsage,
				waterDepthPenalty,
				openWater,
				openWaterLimitKm,
			})
			if (waterPath.length < 2) continue
			const pathRegions = [
				source.anchorRegion,
				...waterPath,
				target.anchorRegion,
			]
			const lengthKm = UNITS.regionPathLengthKm({
				r_xyz: state.r_xyz,
				pathRegions,
				planetRadiusKm,
			})
			if (lengthKm > maxLen) continue
			work.rejected.delete(key)
			routes.push({
				fromProvince: source.province,
				toProvince: target.province,
				kind: TRANSPORT.ROUTE_SEA,
				pathRegions,
			})
			EDGE_USAGE.recordPath({
				adjOffset: state.regionAdjOffset,
				adjList: state.regionAdjList,
				counts: seaUsage,
				pathRegions,
				firstEdge: 2,
				endEdge: pathRegions.length - 1,
				delta: 1,
			})
		}
	}
}

function createSeaNeighborWorkspace(size: number): SeaNeighborWorkspace {
	const distance = new Float32Array(size)
	return {
		distance,
		owner: new Int32Array(size).fill(-1),
		queued: new Int32Array(size),
		settled: new Int32Array(size),
		queue: BUCKET_QUEUE.create({
			distance,
			bucketCount: ROUTE_TUNING.search.seaBucketCount,
		}),
		stamp: 0,
	}
}

export const SEA_ROUTES = {
	appendSeaRoutes,
	collectSeaCandidates,
	computeWaterDepthPenalty,
	createSeaNeighborWorkspace,
}
