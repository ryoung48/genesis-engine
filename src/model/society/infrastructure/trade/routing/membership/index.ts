import { SPACING } from "@/model/shared/spacing"
import type {
	MarketCenterParams,
	MembershipChanges,
	MembershipParams,
	SpacedTierParams,
	SpacingKmParams,
} from "@/model/society/infrastructure/trade/routing/membership/types"
import {
	ROUTE_TUNING,
	routePopulationThresholds,
} from "@/model/society/infrastructure/trade/routing/route-tuning"

// Every town above the major size bar, market center or not. It has no roads of
// its own; it keeps the largest towns among the minor ends.
const LARGE_TIER = 3

function spacingKm({ tier, techLevel }: SpacingKmParams): number {
	const { referenceTechLevel, maxTechLevel, minorKm, techGrowth, majorRatio } =
		ROUTE_TUNING.membership.spacing
	const base =
		minorKm *
		techGrowth ** (Math.min(techLevel, maxTechLevel) - referenceTechLevel)
	return tier === 0 || tier === LARGE_TIER ? base * majorRatio : base
}

function spacedTier({
	state,
	techLevel,
	tier,
	eligible,
	priority,
	population,
}: SpacedTierParams): Uint8Array {
	const radiusKm = state.planetRadiusKm
	if (radiusKm === undefined || !techLevel) return eligible
	const { r_xyz } = state.world
	const regions =
		tier === 2 ? state.settlementPortRegions : state.settlementRegions
	const ranked: number[] = []
	const spaced = eligible.slice()
	for (let p = 0; p < eligible.length; p++) {
		if (!eligible[p]) continue
		if (regions[p] >= 0) ranked.push(p)
	}
	const rank = (p: number) =>
		priority?.[p] ? 0 : state.membership[tier][p] ? 1 : 2
	ranked.sort(
		(a, b) => rank(a) - rank(b) || population[b] - population[a] || a - b,
	)
	const xyz = new Float32Array(ranked.length * 3)
	const minDistanceKm = new Float64Array(ranked.length)
	for (let i = 0; i < ranked.length; i++) {
		const region = regions[ranked[i]]
		xyz[3 * i] = r_xyz[3 * region]
		xyz[3 * i + 1] = r_xyz[3 * region + 1]
		xyz[3 * i + 2] = r_xyz[3 * region + 2]
		minDistanceKm[i] = priority?.[ranked[i]]
			? 0
			: spacingKm({ tier, techLevel: techLevel[ranked[i]] })
	}
	const accepted = SPACING.select({ xyz, minDistanceKm, radiusKm })
	for (let i = 0; i < ranked.length; i++)
		if (!accepted[i]) spaced[ranked[i]] = 0
	return spaced
}

// A road outlives its market center by the usual dwell, so a center that moves
// away and back between batches keeps it.
function isCenter({ state, province, was }: MarketCenterParams): boolean {
	const since = state.batch - state.centerBatch[province]
	return was ? since < ROUTE_TUNING.membership.minDwellBatches : since === 0
}

function advance({
	state,
	urbanPopulation,
	techLevel,
	markets,
}: MembershipParams): MembershipChanges {
	const thresholds = routePopulationThresholds(state.world.leaderLevel)
	const limits = [
		thresholds.majorSettlementMin,
		thresholds.minorSettlementMin,
		thresholds.portSettlementMin,
		thresholds.majorSettlementMin,
	]
	const land = new Set<number>()
	const sea = new Set<number>()
	const count = state.world.P
	const eligible = limits.map(() => new Uint8Array(count))
	for (let p = 0; p < count; p++) {
		if (markets[p] === p) state.centerBatch[p] = state.batch
		const population = urbanPopulation[p] ?? 0
		for (let tier = 0; tier < limits.length; tier++) {
			const group = tier === 2 ? state.seaGroups[p] : state.landGroups[p]
			if (group < 0) continue
			const was = state.membership[tier][p]
			const entered = state.enteredBatch[tier][p]
			if (tier === 0 && !isCenter({ state, province: p, was })) continue
			eligible[tier][p] = Number(
				was
					? !(
							population <
								limits[tier] * ROUTE_TUNING.membership.releaseShare &&
							state.batch - entered >= ROUTE_TUNING.membership.minDwellBatches
						)
					: tier === 0 || tier === LARGE_TIER
						? population > limits[tier]
						: population >= limits[tier],
			)
		}
	}
	const next: Uint8Array[] = eligible.slice()
	next[0] = spacedTier({
		state,
		techLevel,
		tier: 0,
		eligible: eligible[0],
		priority: null,
		population: urbanPopulation,
	})
	next[LARGE_TIER] = spacedTier({
		state,
		techLevel,
		tier: LARGE_TIER,
		eligible: eligible[LARGE_TIER],
		priority: null,
		population: urbanPopulation,
	})
	next[1] = spacedTier({
		state,
		techLevel,
		tier: 1,
		eligible: eligible[1],
		priority: next[0].map((major, p) => major | next[LARGE_TIER][p]),
		population: urbanPopulation,
	})
	next[2] = spacedTier({
		state,
		techLevel,
		tier: 2,
		eligible: eligible[2],
		priority: null,
		population: urbanPopulation,
	})
	let changes = 0
	for (let p = 0; p < count; p++) {
		for (let tier = 0; tier < limits.length; tier++) {
			const group = tier === 2 ? state.seaGroups[p] : state.landGroups[p]
			if (group < 0) continue
			if (next[tier][p] === state.membership[tier][p]) continue
			state.membership[tier][p] = next[tier][p]
			state.enteredBatch[tier][p] = next[tier][p] ? state.batch : -1
			if (tier === LARGE_TIER) continue
			if (tier === 2) sea.add(group)
			else land.add(group)
			changes++
		}
		const longSea = Number(
			(urbanPopulation[p] ?? 0) >= thresholds.shortRouteMaxPop,
		)
		if (state.membership[2][p] && longSea !== state.longSea[p])
			sea.add(state.seaGroups[p])
		state.longSea[p] = longSea
	}
	return { land, sea, count: changes }
}
export const ROUTE_MEMBERSHIP = { advance, spacingKm }
