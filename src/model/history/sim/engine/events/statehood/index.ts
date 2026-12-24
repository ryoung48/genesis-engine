import { DERIVE } from "@/model/history/sim/engine/derive"
import type {
	AbsorbParams,
	ClaimOption,
	ClaimOptionsParams,
	DistanceParams,
	HoldingParams,
	HoldingsParams,
	LandHoldings,
	ProvinceParams,
	StatehoodRunParams,
	StretchParams,
} from "@/model/history/sim/engine/events/statehood/types"
import { LAND_SHARES } from "@/model/history/sim/engine/land-shares"
import { STATE } from "@/model/history/sim/engine/state"
import { FORAGER_LIMIT } from "@/model/history/sim/forager-limit"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import { UNITS } from "@/model/shared/units"

const STRETCH_PENALTY = 3

function isHeld({ state, p }: ProvinceParams): boolean {
	return !state.desolate[p] && !state.uninhabited[p] && !state.stateless[p]
}

function isOpen({ state, p }: ProvinceParams): boolean {
	return !state.desolate[p] && !state.uninhabited[p] && !!state.stateless[p]
}

function hasStateNeighbor({ state, p }: ProvinceParams): boolean {
	for (
		let j = state.provinceAdjOffset[p];
		j < state.provinceAdjOffset[p + 1];
		j++
	)
		if (isHeld({ state, p: state.provinceAdjList[j] })) return true
	return false
}

function distanceKm({ state, a, b }: DistanceParams): number {
	return UNITS.regionDistanceKm({
		r_xyz: state.province_xyz,
		fromRegion: a,
		toRegion: b,
		planetRadiusKm: state.planetRadiusKm,
	})
}

function stretch({ state, nation, province, members }: StretchParams): number {
	return (
		distanceKm({ state, a: nation, b: province }) /
		(state.land.spacingKm * Math.sqrt((members + 1) / Math.PI))
	)
}

function landHoldings({ state }: HoldingsParams): LandHoldings {
	const holdings = {
		foragerKm2: new Float64Array(state.P),
		agrarianKm2: new Float64Array(state.P),
	}
	for (let p = 0; p < state.P; p++)
		if (isHeld({ state, p }))
			addHolding({
				state,
				holdings,
				nation: state.sovereignCurrent[p],
				province: p,
			})
	return holdings
}

function addHolding({
	state,
	holdings,
	nation,
	province,
}: HoldingParams): void {
	const land = state.land.foraging[province]
		? holdings.foragerKm2
		: holdings.agrarianKm2
	land[nation] += state.land.areaKm2[province]
}

function hasRoom({ state, holdings, nation, province }: HoldingParams) {
	return (
		!state.land.foraging[province] ||
		FORAGER_LIMIT.allows({
			foragerKm2: holdings.foragerKm2[nation] + state.land.areaKm2[province],
			agrarianKm2: holdings.agrarianKm2[nation],
			leaderLevel: state.leaderLevel,
		})
	)
}

function claimOptions({
	state,
	frontier,
	members,
	holdings,
}: ClaimOptionsParams): ClaimOption[] {
	DERIVE.ensureHierarchyClean(state)
	const year = state.time / STATE.yearMs
	const options: ClaimOption[] = []
	for (const province of frontier) {
		const contact = TARGET_PROFILE.contactShare({
			years: year - state.contactYear[province],
		})
		const enclosure = new Map<number, number>()
		for (
			let j = state.provinceAdjOffset[province];
			j < state.provinceAdjOffset[province + 1];
			j++
		) {
			const neighbor = state.provinceAdjList[j]
			if (!isHeld({ state, p: neighbor })) continue
			const nation = state.sovereignCurrent[neighbor]
			enclosure.set(nation, (enclosure.get(nation) ?? 0) + 1)
		}
		for (const [nation, count] of enclosure) {
			if (!hasRoom({ state, holdings, nation, province })) continue
			options.push({
				nation,
				province,
				weight:
					contact *
					count ** 2 *
					Math.exp(
						-STRETCH_PENALTY *
							Math.max(
								0,
								stretch({
									state,
									nation,
									province,
									members: members[nation],
								}) - 1,
							),
					),
			})
		}
	}
	return options
}

function absorb({ state, rng, held, wanted }: AbsorbParams): void {
	const land = state.land
	let deficit = wanted - held
	land.counters.unmetDemand = Math.max(0, deficit)
	if (deficit <= 0) return
	DERIVE.ensureHierarchyClean(state)
	const members = new Int32Array(state.P)
	for (let p = 0; p < state.P; p++)
		if (isHeld({ state, p })) members[state.sovereignCurrent[p]]++
	const holdings = landHoldings({ state })
	const frontier = new Set<number>()
	for (let p = 0; p < state.P; p++)
		if (isOpen({ state, p }) && hasStateNeighbor({ state, p })) frontier.add(p)
	while (deficit > 0 && frontier.size > 0) {
		const choice = rng.weightedChoice(
			claimOptions({ state, frontier, members, holdings }).map((option) => ({
				v: option,
				w: option.weight,
			})),
		)
		if (!choice) break
		if (!isOpen({ state, p: choice.province }))
			land.counters.absorptionViolations++
		STATE.claimStateless({
			state,
			nation: choice.nation,
			province: choice.province,
		})
		land.counters.absorptions++
		members[choice.nation]++
		addHolding({ state, holdings, ...choice })
		frontier.delete(choice.province)
		for (
			let j = state.provinceAdjOffset[choice.province];
			j < state.provinceAdjOffset[choice.province + 1];
			j++
		) {
			const neighbor = state.provinceAdjList[j]
			if (isOpen({ state, p: neighbor })) frontier.add(neighbor)
		}
		deficit--
	}
	land.counters.unmetDemand = Math.max(0, deficit)
}

function run({ state, rng }: StatehoodRunParams): void {
	const land = state.land
	if (!land.governed) return
	LAND_SHARES.refresh({ state })
	let held = 0
	let unsettled = 0
	for (let p = 0; p < state.P; p++) {
		if (isHeld({ state, p })) held++
		if (!state.desolate[p] && state.uninhabited[p]) unsettled++
	}
	const wanted = Math.round(land.stateHeldTarget * (land.habitable - unsettled))
	absorb({ state, rng, held, wanted })
	LAND_SHARES.refresh({ state })
}

export const STATEHOOD = { run }
