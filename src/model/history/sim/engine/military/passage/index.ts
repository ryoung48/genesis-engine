import { DERIVE } from "@/model/history/sim/engine/derive"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import type {
	BetweenParams,
	CarriedParams,
	DaysParams,
	Exploration,
	ExplorationsParams,
	FirstBySeaParams,
	FleetParams,
	LandLinks,
	LinkParams,
	NationLiftParams,
	NavalBase,
	NearestPortParams,
	OriginParams,
	PassableParams,
	Passage,
	PassageCache,
	ReachesParams,
	Regions,
	RegroupParams,
	RouteParams,
	SideFleet,
	SideParams,
	Stop,
	VesselsParams,
	WalkParams,
	WarOriginParams,
} from "@/model/history/sim/engine/military/passage/types"
import type { CoalitionMember } from "@/model/history/sim/engine/military/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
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

const cache = new WeakMap<HistoryState | War, PassageCache>()
const landLinkCache = new WeakMap<HistoryState, LandLinks>()
const regionCache = new WeakMap<HistoryState, Regions>()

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

// Neutral land can be reached but not crossed.
function passable({ state, holders, province }: PassableParams): boolean {
	return (
		state.stateless[province] === 1 ||
		holders.has(state.sovereignCurrent[province])
	)
}

function* walk({
	state,
	from,
	holders,
	afloat,
}: WalkParams): Generator<Stop, null> {
	const settled = new Set<number>()
	const best = new Map<number, number>([[from, 0]])
	const heap = new PriorityHeap<Stop>()
	heap.push(0, { province: from, passage: START })
	for (let top = heap.pop(); top; top = heap.pop()) {
		const { province, passage } = top.value
		if (settled.has(province)) continue
		settled.add(province)
		yield top.value
		if (province !== from && !passable({ state, holders, province })) continue
		for (
			let link = state.provinceAdjOffset[province];
			link < state.provinceAdjOffset[province + 1];
			link++
		) {
			const next = state.provinceAdjList[link]
			if (settled.has(next) || state.desolate[next]) continue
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
	return null
}

function landLinksOf(state: HistoryState): LandLinks {
	const known = landLinkCache.get(state)
	if (known) return known
	const offset = new Int32Array(state.P + 1)
	const list: number[] = []
	for (let p = 0; p < state.P; p++) {
		if (!state.desolate[p])
			for (const next of STATE.landNeighbors({ state, p }))
				if (!state.desolate[next]) list.push(next)
		offset[p + 1] = list.length
	}
	const links = { offset, list: Int32Array.from(list) }
	landLinkCache.set(state, links)
	return links
}

function regroup({ regions, links, pending }: RegroupParams): void {
	const { holderOf, of, holder, members, neighbors } = regions
	for (const p of pending) of[p] = -1
	for (const start of pending) {
		if (of[start] >= 0) continue
		const region = holder.length
		const own = holderOf[start]
		const group = [start]
		const beside = new Set<number>()
		holder.push(own)
		members.push(group)
		neighbors.push(beside)
		of[start] = region
		for (const p of group) {
			for (let link = links.offset[p]; link < links.offset[p + 1]; link++) {
				const next = links.list[link]
				const other = of[next]
				if (other === region) continue
				if (other >= 0) {
					beside.add(other)
					neighbors[other].add(region)
				} else if (holderOf[next] === own) {
					of[next] = region
					group.push(next)
				}
			}
		}
	}
}

// Few provinces change hands at a time, so only the regions they leave or
// join are grouped again.
function regionsOf(state: HistoryState): Regions {
	DERIVE.ensureHierarchyClean(state)
	const { P, stateless, sovereignCurrent, desolate, hierarchyVersion } = state
	const links = landLinksOf(state)
	let regions = regionCache.get(state)
	if (regions?.hierarchyVersion === hierarchyVersion) return regions
	const pending: number[] = []
	if (!regions) {
		regions = {
			hierarchyVersion,
			holderOf: new Int32Array(P),
			of: new Int32Array(P).fill(-1),
			holder: [],
			members: [],
			neighbors: [],
		}
		regionCache.set(state, regions)
		for (let p = 0; p < P; p++) {
			regions.holderOf[p] = stateless[p] ? -1 : sovereignCurrent[p]
			if (!desolate[p]) pending.push(p)
		}
	} else {
		const { holderOf, of, members, neighbors } = regions
		const changed: number[] = []
		for (let p = 0; p < P; p++) {
			const holder = stateless[p] ? -1 : sovereignCurrent[p]
			if (holder === holderOf[p]) continue
			holderOf[p] = holder
			if (!desolate[p]) changed.push(p)
		}
		const stale = new Set<number>()
		for (const p of changed) {
			stale.add(of[p])
			for (let link = links.offset[p]; link < links.offset[p + 1]; link++) {
				const next = links.list[link]
				if (holderOf[next] === holderOf[p]) stale.add(of[next])
			}
		}
		for (const region of stale) {
			for (const next of neighbors[region]) neighbors[next].delete(region)
			for (const p of members[region]) pending.push(p)
			neighbors[region].clear()
			members[region] = []
		}
		regions.hierarchyVersion = hierarchyVersion
	}
	regroup({ regions, links, pending })
	return regions
}

function onFoot({ state, from, holders }: OriginParams): Set<number> {
	const { of, holder, neighbors } = regionsOf(state)
	const reached = new Set<number>()
	if (passable({ state, holders, province: from })) reached.add(of[from])
	else
		for (const next of STATE.landNeighbors({ state, p: from }))
			if (!state.desolate[next]) reached.add(of[next])
	for (const region of reached)
		if (holder[region] < 0 || holders.has(holder[region]))
			for (const next of neighbors[region]) reached.add(next)
	return reached
}

function explore(origin: OriginParams): Exploration {
	return {
		...origin,
		land: onFoot(origin),
		sea: { settled: [], ahead: walk({ ...origin, afloat: true }) },
		routes: new Map(),
	}
}

// The first place reached, by land or sea, that is wanted.
function firstBySea({ exploration, wanted }: FirstBySeaParams): Passage | null {
	const { settled, ahead } = exploration.sea
	const known = settled.find(({ province }) => wanted(province))
	if (known) return known.passage
	for (let stop = ahead.next().value; stop; stop = ahead.next().value) {
		settled.push(stop)
		if (wanted(stop.province)) return stop.passage
	}
	return null
}

function explorations({
	state,
	owner,
	participants,
}: ExplorationsParams): Map<number, Exploration> {
	DERIVE.ensureHierarchyClean(state)
	let entry = cache.get(owner)
	if (
		!entry ||
		entry.hierarchyVersion !== state.hierarchyVersion ||
		entry.participants !== participants
	) {
		entry = {
			hierarchyVersion: state.hierarchyVersion,
			participants,
			byOrigin: new Map(),
		}
		cache.set(owner, entry)
	}
	return entry.byOrigin
}

function warExploration({ state, war, from }: WarOriginParams): Exploration {
	const known = explorations({
		state,
		owner: war,
		participants: war.participants,
	})
	let exploration = known.get(from)
	if (!exploration) {
		exploration = explore({
			state,
			from,
			holders: new Set([
				war.attacker,
				war.defender,
				...Object.keys(war.participants).map(Number),
			]),
		})
		known.set(from, exploration)
	}
	return exploration
}

// The ocean last crossed to a province: -1 on foot, null when out of reach.
// Armies walk wherever they can; only what no land route reaches is crossed to.
function access({ state, war, from, target }: RouteParams): number | null {
	if (target === from) return -1
	const exploration = warExploration({ state, war, from })
	if (!passable({ state, holders: exploration.holders, province: target }))
		return null
	if (exploration.land.has(regionsOf(state).of[target])) return -1
	const passage = firstBySea({ exploration, wanted: (p) => p === target })
	return passage && passage.waterBody
}

function route({ state, war, from, target }: RouteParams): Passage | null {
	const waterBody = access({ state, war, from, target })
	if (waterBody === null) return null
	const exploration = warExploration({ state, war, from })
	if (waterBody >= 0)
		return firstBySea({ exploration, wanted: (p) => p === target })
	const known = exploration.routes.get(target)
	if (known) return known
	for (const { province, passage } of walk({ ...exploration, afloat: false })) {
		if (province !== target) continue
		exploration.routes.set(target, passage)
		return passage
	}
	return null
}

// The most soldiers a realm could bring against another from its capital.
function reach({ state, nation, other }: BetweenParams): number {
	const known = explorations({ state, owner: state, participants: null })
	let exploration = known.get(nation)
	if (!exploration) {
		exploration = explore({ state, from: nation, holders: new Set([nation]) })
		known.set(nation, exploration)
	}
	const { holder } = regionsOf(state)
	for (const region of exploration.land)
		if (holder[region] === other) return Number.POSITIVE_INFINITY
	const passage = firstBySea({
		exploration,
		wanted: (p) => !state.stateless[p] && state.sovereignCurrent[p] === other,
	})
	return passage === null
		? 0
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

// Whether a side can get from one province to another, on foot or by fleet.
function reaches({ state, war, side, from, target }: ReachesParams): boolean {
	const waterBody = access({ state, war, from, target })
	return (
		waterBody !== null &&
		(waterBody < 0 || lift({ state, war, side, waterBody }) > 0)
	)
}

// The most soldiers a side can field at a site: any number where its lead's
// capital reaches it by land, else what its fleet can carry and supply.
function carried({ state, war, side, site }: CarriedParams): number {
	if (site < 0) return Number.POSITIVE_INFINITY
	const home = side === "attacker" ? war.attacker : war.defender
	const waterBody = access({ state, war, from: home, target: site })
	if (waterBody === null) return 0
	return waterBody < 0
		? Number.POSITIVE_INFINITY
		: lift({ state, war, side, waterBody })
}

function vessels({ state, nation, soldiers }: VesselsParams): number {
	const techLevel = ECONOMY.realmTechLevel({ state, p: nation })
	return Math.ceil(soldiers / (TROOPS_PER_CREW * NAVY.crew({ techLevel })))
}

function nearestPort({ state, nation }: NearestPortParams): number {
	let port = -1
	let best = Number.POSITIVE_INFINITY
	const provinces = STATE.getNationProvinces({ state, root: nation })
	for (const p of NAVY.ports({ state, provinces })) {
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
	route,
	reach,
	fleet,
	nationLift,
	vessels,
	reaches,
	carried,
	base,
}
