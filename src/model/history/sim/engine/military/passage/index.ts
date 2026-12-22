import { DERIVE } from "@/model/history/sim/engine/derive"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import type {
	BetweenParams,
	CarriedParams,
	DaysParams,
	FleetParams,
	LinkParams,
	NationLiftParams,
	NavalBase,
	NearestPortParams,
	Passage,
	PassageCache,
	RoutesParams,
	SearchParams,
	SideFleet,
	SideParams,
	UsableParams,
	WarRoutesParams,
} from "@/model/history/sim/engine/military/passage/types"
import type { CoalitionMember } from "@/model/history/sim/engine/military/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { War } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { PriorityHeap } from "@/model/shared/min-heap"

const TROOPS_PER_CREW = 1

const START: Passage = {
	landKm: 0,
	seaKm: 0,
	crossings: 0,
	embark: -1,
	landing: -1,
	waterBody: -1,
}

const cache = new WeakMap<War, PassageCache>()

function days({ passage, techLevel }: DaysParams): number {
	return (
		TECH_EFFECTS.marchDays({ distanceKm: passage.landKm, techLevel }) +
		TECH_EFFECTS.sailDays({ distanceKm: passage.seaKm, techLevel }) +
		passage.crossings * (TECH_EFFECTS.loadingDays + TECH_EFFECTS.landingDays)
	)
}

function oceanOf({ state, link, from }: LinkParams): number {
	const body = state.provinceWaterBody[from]
	return body >= 0 &&
		state.provinceWaterBody[state.provinceAdjList[link]] === body
		? body
		: -1
}

function search({
	state,
	from,
	targets,
	holders,
	nearest,
	afloat,
}: SearchParams): Map<number, Passage> {
	const wanted = new Set(targets)
	const found = new Map<number, Passage>()
	const settled = new Set<number>()
	const best = new Map<number, number>([[from, 0]])
	const heap = new PriorityHeap<{ province: number; passage: Passage }>()
	heap.push(0, { province: from, passage: START })
	for (let top = heap.pop(); top; top = heap.pop()) {
		const { province, passage } = top.value
		if (settled.has(province)) continue
		settled.add(province)
		if (wanted.has(province)) {
			found.set(province, passage)
			if (nearest || found.size === wanted.size) break
		}
		for (
			let link = state.provinceAdjOffset[province];
			link < state.provinceAdjOffset[province + 1];
			link++
		) {
			const next = state.provinceAdjList[link]
			if (settled.has(next) || state.desolate[next]) continue
			if (!state.stateless[next] && !holders.has(state.sovereignCurrent[next]))
				continue
			const byLand = state.provinceLandLink[link] === 1
			const waterBody =
				byLand || !afloat ? -1 : oceanOf({ state, link, from: province })
			if (!byLand && waterBody < 0) continue
			const km = STATE.provinceDistanceKm({ state, a: province, b: next })
			const step: Passage = byLand
				? { ...passage, landKm: passage.landKm + km }
				: {
						landKm: passage.landKm,
						seaKm: passage.seaKm + km,
						crossings: passage.crossings + 1,
						embark: province,
						landing: next,
						waterBody,
					}
			const cost = days({ passage: step, techLevel: 0 })
			if (cost >= (best.get(next) ?? Number.POSITIVE_INFINITY)) continue
			best.set(next, cost)
			heap.push(cost, { province: next, passage: step })
		}
	}
	return found
}

// Armies walk wherever they can; only what no land route reaches is crossed to.
function routes(params: RoutesParams): Map<number, Passage> {
	DERIVE.ensureHierarchyClean(params.state)
	const found = search({ ...params, afloat: false })
	const missing = params.targets.filter((target) => !found.has(target))
	if (missing.length === 0 || (params.nearest && found.size > 0)) return found
	for (const [target, passage] of search({
		...params,
		targets: missing,
		afloat: true,
	}))
		found.set(target, passage)
	return found
}

function warRoutes({
	state,
	war,
	from,
	targets,
}: WarRoutesParams): Map<number, Passage | null> {
	DERIVE.ensureHierarchyClean(state)
	let entry = cache.get(war)
	if (
		!entry ||
		entry.hierarchyVersion !== state.hierarchyVersion ||
		entry.participants !== war.participants
	) {
		entry = {
			hierarchyVersion: state.hierarchyVersion,
			participants: war.participants,
			routes: new Map(),
		}
		cache.set(war, entry)
	}
	let known = entry.routes.get(from)
	if (!known) {
		known = new Map()
		entry.routes.set(from, known)
	}
	const missing = targets.filter((target) => !known.has(target))
	if (missing.length > 0) {
		const found = routes({
			state,
			from,
			targets: missing,
			holders: new Set([
				war.attacker,
				war.defender,
				...Object.keys(war.participants).map(Number),
			]),
			nearest: false,
		})
		for (const target of missing) known.set(target, found.get(target) ?? null)
	}
	return known
}

function between({ state, nation, other }: BetweenParams): Passage | null {
	const [passage] = routes({
		state,
		from: nation,
		targets: STATE.getNationProvinces({ state, root: other }),
		holders: new Set([nation, other]),
		nearest: true,
	}).values()
	return passage ?? null
}

// The most soldiers a realm could bring against another from its capital.
function reach({ state, nation, other }: BetweenParams): number {
	const passage = between({ state, nation, other })
	if (passage === null) return 0
	return passage.embark < 0
		? Number.POSITIVE_INFINITY
		: nationLift({ state, nation, waterBody: passage.waterBody })
}

function fleet({ state, war, side, waterBody }: FleetParams): SideFleet {
	const members: CoalitionMember[] = []
	const fleets: number[] = []
	for (const nation of COALITION.sideMembers({ war, side })) {
		const ships = COMMITMENT.ships({ state, nation, war })
		if (ships <= 0 || !NAVY.reaches({ state, nation, waterBody })) continue
		const force =
			ships *
			NAVY.crew({ techLevel: ECONOMY.realmTechLevel({ state, p: nation }) })
		members.push({ nation, soldiers: force, force })
		fleets.push(ships)
	}
	return {
		members,
		fleets,
		ships: fleets.reduce((sum, ships) => sum + ships, 0),
	}
}

function lift(params: FleetParams): number {
	return (
		TROOPS_PER_CREW *
		fleet(params).members.reduce((sum, member) => sum + member.soldiers, 0)
	)
}

function nationLift({ state, nation, waterBody }: NationLiftParams): number {
	return NAVY.reaches({ state, nation, waterBody })
		? TROOPS_PER_CREW * NAVY.strength({ state, nation })
		: 0
}

function usable({ passage, ...params }: UsableParams): boolean {
	return (
		passage !== null &&
		(passage.embark < 0 ||
			lift({ ...params, waterBody: passage.waterBody }) > 0)
	)
}

// The most soldiers a side can field at a site: any number where its lead's
// capital reaches it by land, else what its fleet can carry and supply.
function carried({ state, war, side, site }: CarriedParams): number {
	if (site < 0) return Number.POSITIVE_INFINITY
	const home = side === "attacker" ? war.attacker : war.defender
	const passage =
		warRoutes({ state, war, from: home, targets: [site] }).get(site) ?? null
	if (passage === null) return 0
	return passage.embark < 0
		? Number.POSITIVE_INFINITY
		: lift({ state, war, side, waterBody: passage.waterBody })
}

function nearestPort({ state, nation }: NearestPortParams): number {
	let port = -1
	let best = Number.POSITIVE_INFINITY
	for (const p of STATE.getNationProvinces({ state, root: nation })) {
		if (state.provinceWaterBody[p] < 0) continue
		const distance = STATE.provinceDistanceSq({ state, a: nation, b: p })
		if (distance >= best) continue
		best = distance
		port = p
	}
	return port
}

function base({ state, war, side }: SideParams): NavalBase {
	let ships = 0
	let largest = 0
	let owner = -1
	for (const nation of COALITION.sideMembers({ war, side })) {
		const committed = COMMITMENT.ships({ state, nation, war })
		ships += committed
		if (committed <= largest) continue
		largest = committed
		owner = nation
	}
	return { ships, port: owner < 0 ? -1 : nearestPort({ state, nation: owner }) }
}

export const PASSAGE = {
	days,
	oceanOf,
	warRoutes,
	reach,
	fleet,
	nationLift,
	usable,
	carried,
	base,
}
