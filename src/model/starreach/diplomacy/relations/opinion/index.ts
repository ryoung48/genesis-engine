import { CLAIMS } from "@/model/starreach/claims"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import type { OpinionRecord } from "@/model/starreach/diplomacy/relations/types"
import type {
	ClaimCountRef,
	DerivedFact,
	DirectedFactRef,
	EthicsRef,
	EthicsSums,
	FrictionRef,
	OpinionModifierRef,
	OpinionRef,
	OpinionValueRef,
	PairDerivedRef,
	PushRef,
} from "@/model/starreach/diplomacy/relations/opinion/types"
import { TABLES } from "@/model/starreach/tables"
import type { OpinionModifierRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.diplomacy()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map<string, OpinionModifierRow>(TABLE.opinionModifiers.map((row) => [row.id, row]))
const XENO_PREFIX = "triggered-opinion-xeno"
const ENVOY_MODIFIER = "envoy"

function row(modifier: string): OpinionModifierRow {
	const found = ROWS.get(modifier)
	if (found === undefined) throw new Error(`no opinion modifier ${modifier}`)
	return found
}

function records({ state, holder, target }: OpinionRef): OpinionRecord[] {
	return state.relations.opinions[RELATIONS.index({ state, holder, target })]!
}

function of({ state, holder, target }: OpinionRef): number {
	let total = TRUST.of({ state, holder, target })
	for (const record of records({ state, holder, target })) total += record.value
	return Math.min(CONSTANTS.opinionMax, Math.max(CONSTANTS.opinionMin, total))
}

function setRecord({ state, holder, target, modifier, value }: OpinionValueRef): void {
	const list = records({ state, holder, target })
	const found = list.find((record) => record.modifier === modifier && record.origin === "event")
	if (value === 0) {
		if (found !== undefined) list.splice(list.indexOf(found), 1)
		return
	}
	if (found === undefined) list.push({ modifier, value, day: state.day, origin: "event" })
	else {
		found.value = value
		found.day = state.day
	}
}

function valueOf({ state, holder, target, modifier }: OpinionModifierRef): number {
	return records({ state, holder, target }).find((record) => record.modifier === modifier && record.origin === "event")?.value ?? 0
}

function add({ state, holder, target, modifier }: OpinionModifierRef): void {
	const definition = row(modifier)
	const stacked = definition.accumulative ? valueOf({ state, holder, target, modifier }) + definition.opinion : definition.opinion
	setRecord({ state, holder, target, modifier, value: Math.min(definition.max, Math.max(definition.min, stacked)) })
}

function decayRecords({ state }: StepParams): void {
	for (const list of state.relations.opinions) {
		for (let i = list.length - 1; i >= 0; i--) {
			const record = list[i]!
			const definition = ROWS.get(record.modifier)
			if (record.origin === "derived" || definition === undefined || definition.decay === 0) continue
			const step = Math.min(Math.abs(record.value), definition.decay)
			record.value -= Math.sign(record.value) * step
			if (record.value === 0) list.splice(i, 1)
		}
	}
}

function push({ records: list, modifier, value, day }: PushRef): void {
	if (value !== 0) list.push({ modifier, value, day, origin: "derived" })
}

function ethicsSums({ state, holder, target }: EthicsRef): EthicsSums {
	const ours = state.governments[holder]!.ethics
	const theirs = state.governments[target]!.ethics
	const sameClass = state.species[holder]!.appearance === state.species[target]!.appearance
	const sums: EthicsSums = { ethics: 0, xeno: 0 }
	for (const entry of TABLE.ethicOpinions) {
		if (entry.holder.length > 0 && !entry.holder.some((ethic) => ours.includes(ethic))) continue
		if (entry.holderNot.some((ethic) => ours.includes(ethic))) continue
		if (entry.target.length > 0 && !entry.target.some((ethic) => theirs.includes(ethic))) continue
		if (entry.relation === "same-class" && !sameClass) continue
		if (entry.relation === "different-class" && sameClass) continue
		sums[entry.id.startsWith(XENO_PREFIX) ? "xeno" : "ethics"] += entry.value
	}
	return sums
}

function mutualRival({ state, holder, target }: OpinionRef): boolean {
	const theirs = new Set(RELATIONS.rivalsOf({ state, empire: target }))
	return RELATIONS.rivalsOf({ state, empire: holder }).some((rival) => rival !== target && theirs.has(rival))
}

function sharedOverlord({ state, holder, target }: OpinionRef): boolean {
	const ours = RELATIONS.sources({ state, empire: holder, kind: "subject" })
	return RELATIONS.sources({ state, empire: target, kind: "subject" }).some((overlord) => ours.includes(overlord))
}

function directed({ kind, subject }: DirectedFactRef): (ref: OpinionRef) => boolean {
	return ({ state, holder, target }) => (subject === "holder" ? RELATIONS.holds({ state, kind, from: holder, to: target }) : RELATIONS.holds({ state, kind, from: target, to: holder }))
}

const FACTS: readonly DerivedFact[] = [
	{ modifier: "war", holds: ({ state, holder, target }) => RELATIONS.atWar({ state, a: holder, b: target }) },
	{ modifier: "defensive-pact", holds: directed({ kind: "defensive-pact", subject: "holder" }) },
	{ modifier: "federation", holds: directed({ kind: "federation", subject: "holder" }) },
	{ modifier: "guarantee", holds: directed({ kind: "guarantee", subject: "target" }) },
	{ modifier: "closed-borders", holds: directed({ kind: "closed-borders", subject: "target" }) },
	{ modifier: "overlord", holds: directed({ kind: "subject", subject: "target" }) },
	{ modifier: "fellow-subject", holds: sharedOverlord },
	{ modifier: "rivalry", holds: directed({ kind: "rival", subject: "holder" }) },
	{ modifier: "declared-rival", holds: directed({ kind: "rival", subject: "target" }) },
	{ modifier: "mutual-rival", holds: mutualRival },
	{ modifier: "genocidal-threat", holds: ({ state, holder, target }) => RELATIONS.genocidal({ state, empire: target }) && !RELATIONS.genocidal({ state, empire: holder }) },
]

function claimCount({ state, owner, claimant }: ClaimCountRef): number {
	return CLAIMS.against({ state, empire: owner }).filter((claim) => claim.claimant === claimant).length
}

function pairDerived({ state, borderSystems: systems, holder, target }: PairDerivedRef): OpinionRecord[] {
	const out: OpinionRecord[] = []
	const day = state.day
	const ref = { state, holder, target }
	for (const fact of FACTS) if (fact.holds(ref)) push({ records: out, modifier: fact.modifier, value: row(fact.modifier).opinion, day })
	push({ records: out, modifier: "claims-on-us", value: row("claims-on-us").opinion * claimCount({ state, owner: holder, claimant: target }), day })
	push({ records: out, modifier: "their-claims", value: row("their-claims").opinion * claimCount({ state, owner: target, claimant: holder }), day })
	push({ records: out, modifier: "threat", value: row("threat").opinion * THREAT.of({ state, holder, source: target }), day })
	push({ records: out, modifier: "mutual-threat", value: row("mutual-threat").opinion * CONSTANTS.sharedThreatMult * THREAT.shared({ state, a: holder, b: target }), day })
	push({ records: out, modifier: "friction", value: row("friction").opinion * friction({ state, holder, target, systems }), day })
	const sums = ethicsSums({ state, holder, target })
	push({ records: out, modifier: "ethics", value: sums.ethics, day })
	push({ records: out, modifier: "xeno", value: sums.xeno, day })
	return out
}

function borderSystems({ state }: StepParams): Int32Array {
	const { galaxy } = state
	const count = galaxy.homes.length
	const systems = new Int32Array(count * count)
	const seen = new Set<number>()
	const touch = (system: number, other: number): void => {
		const holder = galaxy.systemOwner[system]!
		const key = system * count + galaxy.systemOwner[other]!
		if (seen.has(key)) return
		seen.add(key)
		systems[holder * count + galaxy.systemOwner[other]!]! += 1
	}
	for (let lane = 0; lane < galaxy.laneCount; lane++) {
		const a = galaxy.lanes[2 * lane]!
		const b = galaxy.lanes[2 * lane + 1]!
		const ownerA = galaxy.systemOwner[a]!
		const ownerB = galaxy.systemOwner[b]!
		if (ownerA < 0 || ownerB < 0 || ownerA === ownerB) continue
		touch(a, b)
		touch(b, a)
	}
	return systems
}

function friction({ state, holder, target, systems }: FrictionRef): number {
	const bordering = systems[holder * state.galaxy.homes.length + target]!
	const base = Math.min(CONSTANTS.maxFriction, CONSTANTS.frictionFromBorderingSystem * bordering)
	const multiplier = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: target } })["border-friction"] ?? 0))
	return base * PERSONALITY.of({ state, empire: holder }).frictionModifier * multiplier
}

function refreshDerived({ state }: StepParams): void {
	const count = state.galaxy.homes.length
	const systems = borderSystems({ state })
	for (let holder = 0; holder < count; holder++) {
		for (let target = 0; target < count; target++) {
			if (holder === target) continue
			const list = records({ state, holder, target })
			const kept = list.filter((record) => record.origin === "event")
			const fresh = RELATIONS.hasContact({ state, a: holder, b: target }) ? pairDerived({ state, borderSystems: systems, holder, target }) : []
			list.length = 0
			list.push(...kept, ...fresh)
		}
	}
}

function introduce({ state }: StepParams): void {
	for (const [a, b] of RELATIONS.discover({ state })) {
		add({ state, holder: a, target: b, modifier: "new-contact" })
		add({ state, holder: b, target: a, modifier: "new-contact" })
	}
}

function month(params: StepParams): void {
	decayRecords(params)
	introduce(params)
	refreshDerived(params)
}

export const OPINION = { ENVOY_MODIFIER, of, records, add, setRecord, valueOf, month }
