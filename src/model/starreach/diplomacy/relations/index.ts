import { GRAPH } from "@/model/shared/graph"
import { MATRIX } from "@/model/shared/matrix"
import { BORDER_RANGE } from "@/model/starreach/diplomacy/relations/border-range"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import type {
	ClosedRuleRef,
	DirectedRef,
	EmpireRef,
	IndexRef,
	OpinionRecord,
	PactKind,
	PactNameRef,
	PairRef,
	PartnersRef,
	Relation,
	RelationKind,
	RelationRef,
	RivalRuleRef,
	StateRef,
	WarCallRef,
} from "@/model/starreach/diplomacy/relations/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const SYMMETRIC: ReadonlySet<RelationKind> = new Set<RelationKind>(["nap", "defensive-pact", "research", "commercial", "migration", "war", "federation", "waystation"])
const GENOCIDAL_CIVICS: readonly string[] = [...new Set(TABLES.war().casusBelli.flatMap((row) => row.civics))]
const PACT_NAMES: Record<PactKind, string> = {
	nap: "a non-aggression pact",
	"defensive-pact": "a defensive pact",
	research: "a research agreement",
	commercial: "a commercial pact",
	migration: "a migration treaty",
	embassy: "an embassy exchange",
	guarantee: "an independence guarantee",
	waystation: "a waystation pact", // M38
}
const NO_DISTANCE = -1
const UNBOUNDED_HOPS = Number.MAX_SAFE_INTEGER

function pactName({ kind }: PactNameRef): string {
	return PACT_NAMES[kind as PactKind] ?? kind
}

function empireCount({ state }: StateRef): number {
	return state.galaxy.homes.length
}

function init({ state }: StepParams): void {
	const count = empireCount({ state })
	state.relations = {
		contact: new Uint8Array(count * count),
		closed: new Uint8Array(count * count),
		distance: new Int16Array(count * count).fill(NO_DISTANCE),
		range: new Float64Array(count * count).fill(BORDER_RANGE.NO_RANGE),
		strength: new Float64Array(count),
		trust: new Float64Array(count * count),
		threat: new Float64Array(count * count),
		relations: [],
		opinions: Array.from({ length: count * count }, (): OpinionRecord[] => []),
		envoys: [],
		personalities: Array.from({ length: count }, () => ""),
		priority: new Uint8Array(count * count),
		priorityDay: new Int32Array(count * count),
	}
}

function grow({ state }: StateRef): void {
	const { relations } = state
	const size = relations.strength.length
	relations.contact = MATRIX.growSquare({ values: relations.contact, size, fill: 0 })
	relations.closed = MATRIX.growSquare({ values: relations.closed, size, fill: 0 })
	relations.distance = MATRIX.growSquare({ values: relations.distance, size, fill: NO_DISTANCE })
	relations.range = MATRIX.growSquare({ values: relations.range, size, fill: BORDER_RANGE.NO_RANGE })
	relations.trust = MATRIX.growSquare({ values: relations.trust, size, fill: 0 })
	relations.threat = MATRIX.growSquare({ values: relations.threat, size, fill: 0 })
	relations.strength = MATRIX.growRows({ values: relations.strength, width: 1 })
	relations.opinions = MATRIX.growSquareList({ values: relations.opinions, size, create: (): OpinionRecord[] => [] })
	relations.personalities.push("")
	relations.priority = MATRIX.growSquare({ values: relations.priority, size, fill: 0 })
	relations.priorityDay = MATRIX.growSquare({ values: relations.priorityDay, size, fill: 0 })
}

function index({ state, holder, target }: IndexRef): number {
	return holder * empireCount({ state }) + target
}

function hasContact({ state, a, b }: PairRef): boolean {
	return state.relations.contact[index({ state, holder: a, target: b })] === 1
}

function holdsDirected({ state, kind, from, to }: RelationRef): boolean {
	return state.relations.relations.some((relation) => relation.kind === kind && relation.from === from && relation.to === to)
}

function holds({ state, kind, from, to }: RelationRef): boolean {
	if (holdsDirected({ state, kind, from, to })) return true
	return SYMMETRIC.has(kind) && holdsDirected({ state, kind, from: to, to: from })
}

function recordOf({ state, kind, from, to }: RelationRef): Relation | undefined {
	return state.relations.relations.find(
		(relation) => relation.kind === kind && ((relation.from === from && relation.to === to) || (SYMMETRIC.has(kind) && relation.from === to && relation.to === from)),
	)
}

function syncClosed({ state, from, to }: DirectedRef): void {
	state.relations.closed[index({ state, holder: from, target: to })] = holdsDirected({ state, kind: "closed-borders", from, to }) ? 1 : 0
}

function add({ state, kind, from, to }: RelationRef): void {
	if (holds({ state, kind, from, to })) return
	state.relations.relations.push({ kind, from, to, day: state.day })
	if (kind === "closed-borders") syncClosed({ state, from, to })
}

function remove({ state, kind, from, to }: RelationRef): void {
	state.relations.relations = state.relations.relations.filter(
		(relation) => !(relation.kind === kind && ((relation.from === from && relation.to === to) || (SYMMETRIC.has(kind) && relation.from === to && relation.to === from))),
	)
	if (kind === "closed-borders") syncClosed({ state, from, to })
}

function partners({ state, empire, kind }: PartnersRef): number[] {
	const found = new Set<number>()
	for (const relation of state.relations.relations) {
		if (relation.kind !== kind) continue
		if (relation.from === empire) found.add(relation.to)
		else if (relation.to === empire && SYMMETRIC.has(kind)) found.add(relation.from)
	}
	return [...found].sort((a, b) => a - b)
}

function sources({ state, empire, kind }: PartnersRef): number[] {
	const found = new Set<number>()
	for (const relation of state.relations.relations) if (relation.kind === kind && relation.to === empire) found.add(relation.from)
	return [...found].sort((a, b) => a - b)
}

function atWar({ state, a, b }: PairRef): boolean {
	return holds({ state, kind: "war", from: a, to: b })
}

function callToArms({ state, attacker, defender }: WarCallRef): number[] {
	const called = new Set<number>([
		...partners({ state, empire: defender, kind: "defensive-pact" }),
		...sources({ state, empire: defender, kind: "guarantee" }),
		...partners({ state, empire: defender, kind: "federation" }),
	])
	called.delete(attacker)
	called.delete(defender)
	return [...called].sort((a, b) => a - b)
}

function closedAgainst({ state, empire, system }: ClosedRuleRef): boolean {
	const owner = state.galaxy.systemOwner[system]!
	if (owner < 0 || owner === empire) return false
	return state.relations.closed[index({ state, holder: owner, target: empire })] === 1 && !atWar({ state, a: owner, b: empire })
}

function meet({ state, a, b }: PairRef): boolean {
	if (hasContact({ state, a, b })) return false
	state.relations.contact[index({ state, holder: a, target: b })] = 1
	state.relations.contact[index({ state, holder: b, target: a })] = 1
	return true
}

function meetingsOf({ state }: StateRef): [number, number][] {
	const { galaxy, knowledge } = state
	const count = empireCount({ state })
	const found: [number, number][] = []
	for (let empire = 0; empire < count; empire++) {
		for (let system = 0; system < galaxy.systemCount; system++) {
			const owner = galaxy.systemOwner[system]!
			if (owner >= 0 && owner !== empire && knowledge.surveyed[empire * galaxy.systemCount + system] === 1) found.push([empire, owner])
		}
	}
	const present = new Map<number, Set<number>>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.travelLeft > 0) continue
		const here = present.get(fleet.system) ?? new Set<number>()
		here.add(fleet.empire)
		present.set(fleet.system, here)
	}
	for (const here of present.values()) {
		const members = [...here].sort((a, b) => a - b)
		for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) found.push([members[i]!, members[j]!])
	}
	return found
}

function discover({ state }: StateRef): [number, number][] {
	const created: [number, number][] = []
	for (const [a, b] of meetingsOf({ state })) if (meet({ state, a, b })) created.push([Math.min(a, b), Math.max(a, b)])
	return created
}

function refreshDistances({ state }: StateRef): void {
	const { galaxy, relations } = state
	const count = empireCount({ state })
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	for (let empire = 0; empire < count; empire++) {
		const owned: number[] = []
		galaxy.systemOwner.forEach((owner, system) => {
			if (owner === empire) owned.push(system)
		})
		const { dist } = GRAPH.bfs({ graph, sources: owned, maxHops: UNBOUNDED_HOPS })
		const nearest = new Array<number>(count).fill(NO_DISTANCE)
		galaxy.systemOwner.forEach((owner, system) => {
			if (owner < 0 || owner === empire || dist[system] === -1) return
			if (nearest[owner] === NO_DISTANCE || dist[system]! < nearest[owner]!) nearest[owner] = dist[system]!
		})
		for (let other = 0; other < count; other++) relations.distance[empire * count + other] = nearest[other]!
	}
}

function refreshStrength({ state }: StateRef): void {
	const strength = state.relations.strength
	strength.fill(0)
	for (const fleet of state.fleets.fleets) if (fleet.role === "military") strength[fleet.empire]! += FLEET_POWER.of({ state, fleet })
}

function explainStrength({ state, empire }: EmpireRef): ExplainLine[] {
	const lines: ExplainLine[] = []
	for (const fleet of state.fleets.fleets) {
		const value = fleet.empire === empire && fleet.role === "military" ? FLEET_POWER.of({ state, fleet }) : 0
		if (value !== 0) lines.push({ source: `Fleet ${fleet.id}`, kind: "term", value })
	}
	return MODIFIERS.catchUp({ lines, total: state.relations.strength[empire]! })
}

function month({ state }: StepParams): void {
	refreshDistances({ state })
	BORDER_RANGE.refresh({ state })
	refreshStrength({ state })
}

function genocidal({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]!.civics.some((civic) => GENOCIDAL_CIVICS.includes(civic))
}

function closedRule({ state, empire, system }: ClosedRuleRef): boolean {
	return closedAgainst({ state, empire, system })
}

function borderDistance({ state, a, b }: PairRef): number {
	return state.relations.distance[index({ state, holder: a, target: b })]!
}

function borderRange({ state, a, b }: PairRef): number {
	return state.relations.range[index({ state, holder: a, target: b })]!
}

function rivalsOf({ state, empire }: EmpireRef): number[] {
	return partners({ state, empire, kind: "rival" })
}

function rivalRule({ state, claimant, owner }: RivalRuleRef): boolean {
	return holdsDirected({ state, kind: "rival", from: claimant, to: owner })
}

export const RELATIONS = {
	explainStrength,
	pactName,
	GENOCIDAL_CIVICS,
	genocidal,
	init,
	grow,
	index,
	hasContact,
	holds,
	recordOf,
	add,
	remove,
	partners,
	sources,
	atWar,
	callToArms,
	meet,
	month,
	closedRule,
	borderDistance,
	borderRange,
	rivalsOf,
	rivalRule,
	discover,
}
