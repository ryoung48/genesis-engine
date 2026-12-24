import { ECONOMY } from "@/model/history/sim/engine/economy"
import type {
	CrewParams,
	ExposureOfParams,
	NationParams,
	NavalExposure,
	NavalExposureCacheEntry,
	PortsParams,
	ReachParams,
	ReleaseParams,
	ShareParams,
	SplitParams,
} from "@/model/history/sim/engine/military/navy/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { RealmCacheEntry } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { MATH } from "@/model/shared/math/core"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"

const NAVAL_SHARE_CAP = 0.35
const LAND_BORDER_WEIGHT = 1
const BUILD_RATE = 0.25

const exposureCache = new WeakMap<RealmCacheEntry, NavalExposureCacheEntry>()

function crew({ techLevel }: CrewParams): number {
	return TECH_EFFECTS.crew({ techLevel })
}

function ships({ state, nation }: NationParams): number {
	return Math.round(state.shipsCurrent[nation])
}

function isHostile({ state, nation, other }: NationParams & { other: number }) {
	const relation = STATE.getRelation({ state, a: nation, b: other })
	return relation === "NONE" || relation === "WAR"
}

// Without an urban center on an ocean coast a realm can keep no navy, so its
// other ocean provinces are no ports to it.
function ports({ state, provinces }: PortsParams): number[] {
	const coast = provinces.filter((p) => state.provinceWaterBody[p] >= 0)
	return coast.some((p) => SETTLEMENT_TIER.index(state.popUrbanCurrent[p]) > 0)
		? coast
		: []
}

function exposureOf({
	state,
	nation,
	provinces,
}: ExposureOfParams): NavalExposure {
	if (provinces.length === 0) return { ports: 0, hostile: 0 }
	const inside = new Set(provinces)
	const former = STATE.getSovereign({ state, p: provinces[0] })
	let hostile = 0
	const { provinceAdjOffset, provinceAdjList } = state
	for (const p of provinces) {
		for (let i = provinceAdjOffset[p]; i < provinceAdjOffset[p + 1]; i++) {
			const neighbor = provinceAdjList[i]
			if (inside.has(neighbor)) continue
			const other = STATE.getSovereign({ state, p: neighbor })
			if (
				other >= 0 &&
				(other === former || isHostile({ state, nation, other }))
			) {
				hostile++
				break
			}
		}
	}
	return {
		ports: portCount({ state, provinces }) / provinces.length,
		hostile: hostile / provinces.length,
	}
}

function exposure({ state, nation }: NationParams): NavalExposure {
	const realm = ECONOMY.realm({ state, p: nation })
	const cached = exposureCache.get(realm)
	if (
		cached &&
		cached.hierarchyVersion === state.hierarchyVersion &&
		cached.relationVersion === state.relationVersion
	)
		return cached.exposure
	const computed = exposureOf({
		state,
		nation,
		provinces: STATE.getNationProvinces({ state, root: nation }),
	})
	exposureCache.set(realm, {
		hierarchyVersion: state.hierarchyVersion,
		relationVersion: state.relationVersion,
		exposure: computed,
	})
	return computed
}

function share({ exposure: { ports, hostile } }: ShareParams): number {
	return ports > 0
		? (NAVAL_SHARE_CAP * ports) / (ports + LAND_BORDER_WEIGHT * hostile)
		: 0
}

function portCount(params: PortsParams): number {
	return ports(params).length
}

function reaches({ state, nation, waterBody }: ReachParams): boolean {
	return ports({
		state,
		provinces: STATE.getNationProvinces({ state, root: nation }),
	}).some((p) => state.provinceWaterBody[p] === waterBody)
}

function strength({ state, nation }: NationParams): number {
	return (
		ships({ state, nation }) *
		crew({ techLevel: ECONOMY.realmTechLevel({ state, p: nation }) })
	)
}

function clear({ state, nation }: NationParams): void {
	state.shipsCurrent[nation] = 0
}

function split({ ships: whole, ports }: SplitParams): number[] {
	if (ports.every((count) => count <= 0))
		return ports.map((_, i) => (i === 0 ? whole : 0))
	return MATH.apportion({ shares: ports, total: whole })
}

function release({ state, from, to }: ReleaseParams): void {
	const counts = split({
		ships: ships({ state, nation: from }),
		ports: [from, ...to].map((nation) =>
			portCount({
				state,
				provinces: STATE.getNationProvinces({ state, root: nation }),
			}),
		),
	})
	for (const [i, nation] of to.entries()) {
		state.shipsCurrent[nation] = counts[i + 1]
		state.shipsCurrent[from] = Math.max(
			0,
			state.shipsCurrent[from] - counts[i + 1],
		)
	}
}

export const NAVY = {
	buildRate: BUILD_RATE,
	exposure,
	exposureOf,
	share,
	crew,
	ships,
	strength,
	ports,
	portCount,
	reaches,
	clear,
	split,
	release,
}
