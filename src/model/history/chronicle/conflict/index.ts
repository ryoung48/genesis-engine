import type {
	ConflictParams,
	FrontParams,
	SideStrengthParams,
	SubjugateParams,
	TransferParams,
	WarParams,
} from "@/model/history/chronicle/conflict/types"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import { CHRONICLE_SUBJECTS } from "@/model/history/chronicle/subjects"
import { CHRONICLE_TERRITORY } from "@/model/history/chronicle/territory"
import type { WarOutcome } from "@/model/history/chronicle/types"
import { MATH } from "@/model/shared/math/core"

const WAR_YEARS = 100
const WAR_ATTITUDE_FACTOR = [2, 2, 1, 0.25, 0.25]
const ATTITUDE_DRIFT = 0.1
const ALLIANCE_DISSOLUTION = [1, 0.7, 0.35, 0.1, 0]
const PACT_CHANCE = 0.0075
const PACT_PERIOD_YEARS = 10
const ALLY_JOIN = 0.5
const ALLY_SHARE = 0.5
const ANNEX_RATIO = 0.25
const ANNEX_CHANCE = 0.5
const SUBJUGATE_CHANCE = 0.3
const TRANSFER_SHARE = 0.1
const RIVAL = 0
const TRUSTED = 4

function outcomeCode(outcome: WarOutcome): number {
	return CHRONICLE_LOG.outcomes.indexOf(outcome)
}

function strength({ ctx, realm, opponent }: SideStrengthParams): number {
	const { state, runtime } = ctx.chronicle
	const { realms } = state
	let total = realms.area[realm]
	for (const ally of CHRONICLE_REALMS.alliesOf({ state, realm }))
		if (ally !== opponent && realms.alive[ally] && runtime.random() < ALLY_JOIN)
			total += realms.area[ally] * ALLY_SHARE
	return total
}

function annex({ ctx, win, lose }: SubjugateParams): void {
	const { chronicle } = ctx
	const { state, graph } = chronicle
	const members = CHRONICLE_REALMS.members({ state, graph, realm: lose })
	CHRONICLE_LOG.atomic({
		chronicle,
		action: () => {
			CHRONICLE_SUBJECTS.release({ ctx, realm: lose })
			for (const province of members)
				CHRONICLE_LOG.record({
					chronicle,
					kind: "owner",
					a: province,
					b: lose,
					c: win,
				})
			CHRONICLE_LOG.record({ chronicle, kind: "death", a: lose, b: 0, c: 0 })
		},
	})
}

function front({ ctx, win, lose, members }: FrontParams): number[] {
	const { state, graph } = ctx.chronicle
	const seat = state.realms.seat[lose]
	const cap = Math.max(1, Math.round(TRANSFER_SHARE * members.length))
	const queue: number[] = []
	const queued = new Set<number>()
	for (const p of members) {
		if (p === seat) continue
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++)
			if (state.owner[graph.adjList[j]] === win) {
				queue.push(p)
				queued.add(p)
				break
			}
	}
	for (let head = 0; head < queue.length && queue.length < cap; head++) {
		const p = queue[head]
		for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
			const q = graph.adjList[j]
			if (
				state.owner[q] === lose &&
				q !== seat &&
				!queued.has(q) &&
				queue.length < cap
			) {
				queued.add(q)
				queue.push(q)
			}
		}
	}
	return queue.slice(0, cap)
}

function transfer({ ctx, win, lose, members }: TransferParams): boolean {
	const { chronicle, targets } = ctx
	const { state, graph, runtime } = chronicle
	const { realms } = state
	const taken = front({ ctx, win, lose, members })
	const moved = taken.reduce((sum, p) => sum + graph.units[p], 0)
	if (
		taken.length === 0 ||
		!STEERING.accept({
			delta: STEERING.delta({
				state,
				targets,
				changes: [
					{ before: realms.area[lose], after: realms.area[lose] - moved },
					{ before: realms.area[win], after: realms.area[win] + moved },
				],
				realmDelta: 0,
			}),
			random: runtime.random,
		})
	)
		return false
	CHRONICLE_LOG.atomic({
		chronicle,
		action: () => {
			for (const province of taken)
				CHRONICLE_LOG.record({
					chronicle,
					kind: "owner",
					a: province,
					b: lose,
					c: win,
				})
			CHRONICLE_TERRITORY.reattach({
				ctx,
				realm: lose,
				taker: win,
				original: members,
			})
		},
	})
	return true
}

function war({ ctx, a, b }: WarParams): void {
	const { chronicle, targets } = ctx
	const { state, runtime } = chronicle
	const { realms } = state
	CHRONICLE_LOG.record({ chronicle, kind: "war-start", a, b, c: 0 })
	if (CHRONICLE_REALMS.attitudeOf({ state, a, b }) !== RIVAL)
		CHRONICLE_LOG.record({ chronicle, kind: "attitude", a, b, c: RIVAL })
	const strengthA = strength({ ctx, realm: a, opponent: b })
	const strengthB = strength({ ctx, realm: b, opponent: a })
	const [win, lose] =
		runtime.random() * (strengthA + strengthB) < strengthA ? [a, b] : [b, a]
	let outcome: WarOutcome = "inconclusive"
	if (
		realms.area[lose] < ANNEX_RATIO * realms.area[win] &&
		runtime.random() < ANNEX_CHANCE
	) {
		if (
			realms.overlord[win] < 0 &&
			realms.overlord[lose] < 0 &&
			realms.subjects[lose] === 0 &&
			runtime.random() < SUBJUGATE_CHANCE
		) {
			CHRONICLE_LOG.record({
				chronicle,
				kind: "vassal-start",
				a: lose,
				b: win,
				c: 0,
			})
			outcome = "vassalized"
		} else if (
			STEERING.accept({
				delta: STEERING.delta({
					state,
					targets,
					changes: [
						{ before: realms.area[lose], after: 0 },
						{
							before: realms.area[win],
							after: realms.area[win] + realms.area[lose],
						},
					],
					realmDelta: -1,
				}),
				random: runtime.random,
			})
		) {
			annex({ ctx, win, lose })
			outcome = "annexed"
		}
	} else {
		const members = CHRONICLE_REALMS.members({
			state,
			graph: chronicle.graph,
			realm: lose,
		})
		if (transfer({ ctx, win, lose, members })) outcome = "transfer"
	}
	CHRONICLE_LOG.record({
		chronicle,
		kind: "war-end",
		a: win,
		b: lose,
		c: outcomeCode(outcome),
	})
}

function step({ ctx }: ConflictParams): void {
	const { chronicle, dt } = ctx
	const { state, runtime } = chronicle
	const { realms } = state
	const warChance = 1 - Math.exp(-dt / WAR_YEARS)
	for (const key of [...state.alliances])
		if (!state.pairEdges.has(key)) {
			const [a, b] = CHRONICLE_REALMS.pairMembers({ key })
			CHRONICLE_LOG.record({ chronicle, kind: "alliance-end", a, b, c: 0 })
		}
	for (const key of [...state.pairEdges.keys()]) {
		const [a, b] = CHRONICLE_REALMS.pairMembers({ key })
		if (!state.pairEdges.has(key) || !realms.alive[a] || !realms.alive[b])
			continue
		const before = CHRONICLE_REALMS.attitudeOf({ state, a, b })
		const roll = runtime.random()
		const after = MATH.clamp({
			value:
				before +
				(roll < ATTITUDE_DRIFT ? -1 : roll > 1 - ATTITUDE_DRIFT ? 1 : 0),
			lo: RIVAL,
			hi: TRUSTED,
		})
		if (after !== before)
			CHRONICLE_LOG.record({ chronicle, kind: "attitude", a, b, c: after })
		if (state.alliances.has(key)) {
			if (runtime.random() < ALLIANCE_DISSOLUTION[after])
				CHRONICLE_LOG.record({ chronicle, kind: "alliance-end", a, b, c: 0 })
			continue
		}
		if (realms.overlord[a] === b || realms.overlord[b] === a) continue
		if (
			after === TRUSTED &&
			runtime.random() < PACT_CHANCE * (dt / PACT_PERIOD_YEARS)
		) {
			CHRONICLE_LOG.record({ chronicle, kind: "alliance-start", a, b, c: 0 })
			continue
		}
		if (runtime.random() >= warChance * WAR_ATTITUDE_FACTOR[after]) continue
		war({ ctx, a, b })
	}
}

export const CHRONICLE_CONFLICT = { step }
