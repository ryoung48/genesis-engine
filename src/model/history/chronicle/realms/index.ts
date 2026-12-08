import type {
	AllianceParams,
	AlliesParams,
	BordersParams,
	BumpParams,
	CapacityParams,
	CreateStateParams,
	FamilyParams,
	GovernmentFamilySlot,
	MembersParams,
	PairKeyParams,
	PairParams,
	PairStateParams,
	RealmParams,
	ResizeParams,
	SetAttitudeParams,
	SetGovernmentParams,
	SetOwnerParams,
	SetTieParams,
	SpawnParams,
	StateParams,
} from "@/model/history/chronicle/realms/types"
import { STEERING } from "@/model/history/chronicle/steering"
import type { ChronicleState } from "@/model/history/chronicle/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const PAIR_BASE = 4194304
const NEUTRAL_ATTITUDE = 2
const VASSAL_TIE = 1
const COLONY_TIE = 2
const AREA_EPSILON = 1e-9
const FAMILY_SLOTS: GovernmentFamilySlot[] = [
	"tribal",
	"monarchy",
	"republic",
	"theocracy",
	"colonial",
]

function pairKey({ a, b }: PairParams): number {
	return a < b ? a * PAIR_BASE + b : b * PAIR_BASE + a
}

function pairMembers({ key }: PairKeyParams): [number, number] {
	return [Math.floor(key / PAIR_BASE), key % PAIR_BASE]
}

function familySlot({ government }: FamilyParams): number {
	const family = GOVERNMENT_CATALOG.familyOfIndex(government)
	const slot = FAMILY_SLOTS.indexOf(family as GovernmentFamilySlot)
	return slot < 0 ? 1 : slot
}

function create({ graph, year }: CreateStateParams): ChronicleState {
	return {
		year,
		owner: new Int32Array(graph.count).fill(-1),
		realms: {
			count: 0,
			alive: [],
			seat: [],
			area: [],
			provinces: [],
			overlord: [],
			tie: [],
			subjects: [],
			government: [],
		},
		living: 0,
		hist: new Float64Array(STEERING.binCount),
		ownedTotal: 0,
		familyCounts: FAMILY_SLOTS.map(() => 0),
		pairEdges: new Map(),
		attitudes: new Map(),
		alliances: new Set(),
	}
}

function copy({ state }: StateParams): ChronicleState {
	const { realms } = state
	return {
		year: state.year,
		owner: Int32Array.from(state.owner),
		realms: {
			count: realms.count,
			alive: realms.alive.slice(),
			seat: realms.seat.slice(),
			area: realms.area.slice(),
			provinces: realms.provinces.slice(),
			overlord: realms.overlord.slice(),
			tie: realms.tie.slice(),
			subjects: realms.subjects.slice(),
			government: realms.government.slice(),
		},
		living: state.living,
		hist: Float64Array.from(state.hist),
		ownedTotal: state.ownedTotal,
		familyCounts: state.familyCounts.slice(),
		pairEdges: new Map(state.pairEdges),
		attitudes: new Map(state.attitudes),
		alliances: new Set(state.alliances),
	}
}

function attitudeOf({ state, a, b }: PairStateParams): number {
	return state.attitudes.get(pairKey({ a, b })) ?? NEUTRAL_ATTITUDE
}

function setAttitude({ state, a, b, value }: SetAttitudeParams): void {
	const key = pairKey({ a, b })
	if (value === NEUTRAL_ATTITUDE) state.attitudes.delete(key)
	else state.attitudes.set(key, value)
}

function bump({ state, a, b, delta }: BumpParams): void {
	const key = pairKey({ a, b })
	const value = (state.pairEdges.get(key) ?? 0) + delta
	if (value > 0) state.pairEdges.set(key, value)
	else {
		state.pairEdges.delete(key)
		state.attitudes.delete(key)
	}
}

function resize({ state, realm, delta }: ResizeParams): void {
	const { realms, hist } = state
	const before = realms.area[realm]
	if (before > 0) hist[STEERING.binOf({ area: before })] -= before
	const after = before + delta
	realms.area[realm] = after > AREA_EPSILON ? after : 0
	if (realms.area[realm] > 0)
		hist[STEERING.binOf({ area: realms.area[realm] })] += realms.area[realm]
}

function setOwner({ state, graph, province, realm }: SetOwnerParams): void {
	const old = state.owner[province]
	if (old === realm) return
	for (
		let j = graph.adjOffset[province];
		j < graph.adjOffset[province + 1];
		j++
	) {
		const other = state.owner[graph.adjList[j]]
		if (other < 0) continue
		if (old >= 0 && other !== old) bump({ state, a: old, b: other, delta: -1 })
		if (realm >= 0 && other !== realm)
			bump({ state, a: realm, b: other, delta: 1 })
	}
	const units = graph.units[province]
	if (old >= 0) {
		resize({ state, realm: old, delta: -units })
		state.realms.provinces[old]--
		state.ownedTotal -= units
	}
	state.owner[province] = realm
	if (realm >= 0) {
		resize({ state, realm, delta: units })
		state.realms.provinces[realm]++
		state.ownedTotal += units
	}
}

function spawn({ state, seat, government }: SpawnParams): number {
	const { realms } = state
	const realm = realms.count++
	realms.alive.push(1)
	realms.seat.push(seat)
	realms.area.push(0)
	realms.provinces.push(0)
	realms.overlord.push(-1)
	realms.tie.push(0)
	realms.subjects.push(0)
	realms.government.push(government)
	state.living++
	state.familyCounts[familySlot({ government })]++
	return realm
}

function kill({ state, realm }: RealmParams): void {
	const { realms } = state
	realms.alive[realm] = 0
	state.living--
	state.familyCounts[familySlot({ government: realms.government[realm] })]--
}

function setGovernment({
	state,
	realm,
	government,
}: SetGovernmentParams): void {
	const { realms } = state
	state.familyCounts[familySlot({ government: realms.government[realm] })]--
	realms.government[realm] = government
	state.familyCounts[familySlot({ government })]++
}

function setTie({ state, subject, overlord, tie }: SetTieParams): void {
	const { realms } = state
	const previous = realms.overlord[subject]
	if (previous >= 0) realms.subjects[previous]--
	realms.overlord[subject] = overlord
	realms.tie[subject] = tie
	if (overlord >= 0) realms.subjects[overlord]++
}

function setAlliance({ state, a, b, allied }: AllianceParams): void {
	const key = pairKey({ a, b })
	if (allied) state.alliances.add(key)
	else state.alliances.delete(key)
}

function alliesOf({ state, realm }: AlliesParams): number[] {
	const allies: number[] = []
	for (const key of state.alliances) {
		const [a, b] = pairMembers({ key })
		if (a === realm) allies.push(b)
		else if (b === realm) allies.push(a)
	}
	return allies
}

function members({ state, graph, realm }: MembersParams): number[] {
	const list = [state.realms.seat[realm]]
	const seen = new Set(list)
	for (let head = 0; head < list.length; head++) {
		const p = list[head]
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
			const q = graph.adjList[j]
			if (state.owner[q] === realm && !seen.has(q)) {
				seen.add(q)
				list.push(q)
			}
		}
	}
	return list
}

function capacityOf({ state, graph, realm, capacity }: CapacityParams): number {
	let total = 0
	for (const province of members({ state, graph, realm }))
		total += capacity[province]
	return total
}

function bordersOf({ state, graph, provinces }: BordersParams): Set<number> {
	const borders = new Set<number>()
	for (const p of provinces)
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
			const owner = state.owner[graph.adjList[j]]
			if (owner >= 0) borders.add(owner)
		}
	return borders
}

export const CHRONICLE_REALMS = {
	neutralAttitude: NEUTRAL_ATTITUDE,
	vassalTie: VASSAL_TIE,
	colonyTie: COLONY_TIE,
	familySlots: FAMILY_SLOTS,
	pairKey,
	pairMembers,
	familySlot,
	create,
	copy,
	attitudeOf,
	setAttitude,
	setOwner,
	spawn,
	kill,
	setGovernment,
	setTie,
	setAlliance,
	alliesOf,
	members,
	capacityOf,
	bordersOf,
}
