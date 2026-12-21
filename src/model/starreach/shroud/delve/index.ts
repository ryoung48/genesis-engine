import type { SharedRng } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext, PlanetContext } from "@/model/starreach/conditions/types"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { BODY_CONTEXT } from "@/model/starreach/generation/body-context"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OFFERS } from "@/model/starreach/research/offers"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import type { BodyOpParams, BodyRef, BranchParams, EligibleParams, EmpireRef, EventParams, OpParams, PickParams, RunParams } from "@/model/starreach/shroud/delve/types"
import { SHROUD_FLAGS } from "@/model/starreach/shroud/flags"
import { SHROUD_LEADERS } from "@/model/starreach/shroud/leaders"
import { SHROUD_ACCORDS } from "@/model/starreach/shroud/accords"
import { SHROUD_WORLD } from "@/model/starreach/shroud/world"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { Weight } from "@/model/starreach/tables/types"
import { WAR } from "@/model/starreach/war"

const TABLE = TABLES.shroud().delve
const EVENTS = new Map(TABLE.events.map((row) => [row.id, row]))
const NO_BODY = -1
const DELVES = "songs_delve_count"
const NON_COMPONENT_DELVES = "non_component_delve_count"

function context({ state, empire }: EmpireRef): EmpireContext {
	return OFFERS.context({ state, empire })
}

function weighed({ state, empire, weight }: EmpireRef & { weight: Weight }): number {
	return Math.max(0, CONDITIONS.weight({ weight, context: context({ state, empire }) }))
}

function pickBranch({ state, empire, branches, rng }: BranchParams): number {
	const weights = branches.map((branch) => weighed({ state, empire, weight: branch.weight }))
	return rng.weightedIndex({ length: weights.length, weightAt: (index) => weights[index]! })
}

function bodiesOf({ state, empire, scope }: EmpireRef & { scope: "border" | "owned" }): number[] {
	if (scope === "owned") return state.colonies.filter((colony) => colony.empire === empire).map((colony) => colony.body)
	const { systems } = state.worlds
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemOwner.length; system++) {
		if (state.galaxy.systemOwner[system] !== empire) continue
		for (let body = systems.firstBody[system]!; body < systems.firstBody[system]! + systems.bodyCount[system]!; body++) found.push(body)
	}
	return found
}

function bodyContext({ state, body }: BodyRef): PlanetContext {
	return { ...BODY_CONTEXT.of({ state, body, deposits: state.worlds.deposits.deposits[body] ?? [] }), features: state.worlds.features.features[body] ?? [] }
}

function bodyStep({ state, empire, body, op, rng }: BodyOpParams): void {
	const where = { system: state.worlds.bodies.system[body]!, body }
	if (op.op === "story") STORY_EFFECTS.apply({ state, empire, ops: [op.story], where, rng })
	else if (op.op === "finish-terraform") {
		for (const project of state.terraform.projects) if (project.empire === empire && project.body === body) project.remaining = 0
	} else if (op.op === "feature") {
		const held = (state.worlds.features.features[body] ??= [])
		if (!held.includes(op.feature)) held.push(op.feature)
		MODIFIERS.invalidate()
	} else if (op.op === "roll") {
		const context = bodyContext({ state, body })
		const weights = op.branches.map((branch) => Math.max(0, CONDITIONS.weight({ weight: branch.weight, context })))
		const index = rng.weightedIndex({ length: weights.length, weightAt: (at) => weights[at]! })
		if (index >= 0) for (const inner of op.branches[index]!.ops) bodyStep({ state, empire, body, op: inner, rng })
	}
}

function planet({ state, empire, op, rng }: OpParams): void {
	if (op.op !== "planet") return
	const finishing = op.ops.some((inner) => inner.op === "finish-terraform")
	const candidates = bodiesOf({ state, empire, scope: op.scope }).filter((body) => {
		if (finishing && !state.terraform.projects.some((project) => project.empire === empire && project.body === body)) return false
		return CONDITIONS.evaluate({ predicate: op.limit, context: bodyContext({ state, body }) })
	})
	if (candidates.length === 0) return
	const body = rng.choice(candidates)
	for (const inner of op.ops) bodyStep({ state, empire, body, op: inner, rng })
}

function sacrifice({ state, empire, rng }: EmpireRef & { rng: SharedRng }): void {
	const groups = state.colonies.filter((colony) => colony.empire === empire).flatMap((colony) => colony.groups).filter((group) => group.count >= 1)
	if (groups.length === 0) return
	rng.choice(groups).count -= 1
}

function declareWar({ state, empire, op, rng }: OpParams): void {
	if (op.op !== "declare-war") return
	const targets = SHROUD_FLAGS.claimTargets({ state, empire })
	if (targets.length === 0) return
	const command = { kind: "declare-war", empire, target: rng.choice(targets), goal: op.goal } as const
	if (WAR.validate({ state, command }).accepted) WAR.apply({ state, command })
}

function boon({ state, empire, op, rng }: OpParams): void {
	if (op.op !== "boon") return
	const index = pickBranch({ state, empire, branches: [{ weight: op.good, ops: [] }, { weight: op.neutral, ops: [] }, { weight: op.bad, ops: [] }], rng })
	const pool = index === 0 ? TABLE.boons.good : index === 2 ? TABLE.boons.bad : []
	if (pool.length > 0) run({ state, empire, ops: rng.choice(pool), rng })
}

function attune({ state, empire, op }: OpParams): void {
	if (op.op !== "attune") return
	SHROUD_ATTUNEMENT.add({ state, empire, patron: op.patron, amount: op.amount })
	if (op.amount > 0) SHROUD_AURAS.onAttunementGained({ state, empire })
	MODIFIERS.invalidate()
	SHROUD_FLAGS.refresh({ state, empire })
}

function flagOps({ state, empire, op }: OpParams): void {
	const held = state.shroud[empire]!
	if (op.op === "timed-flag") {
		held.timed[op.flag] = state.day + op.days
		FLAGS.raise({ state, empire, flag: op.flag })
	} else if (op.op === "clear-flag") {
		delete held.timed[op.flag]
		delete FLAGS.of({ state, empire })[op.flag]
	}
}

function step(params: OpParams): void {
	const { state, empire, op, rng } = params
	if (op.op === "story") STORY_EFFECTS.apply({ state, empire, ops: [op.story], where: { system: state.galaxy.homes[empire]!, body: NO_BODY }, rng })
	else if (op.op === "attune") attune(params)
	else if (op.op === "if") run({ state, empire, ops: CONDITIONS.evaluate({ predicate: op.test, context: context({ state, empire }) }) ? op.then : op.else, rng })
	else if (op.op === "roll") {
		const index = pickBranch({ state, empire, branches: op.branches, rng })
		if (index >= 0) run({ state, empire, ops: op.branches[index]!.ops, rng })
	} else if (op.op === "boon") boon(params)
	else if (op.op === "planet") planet(params)
	else if (op.op === "sacrifice-pop") sacrifice({ state, empire, rng })
	else if (op.op === "declare-war") declareWar(params)
	else if (op.op === "reset-attunement") {
		const held = state.shroud[empire]!
		held.delta[op.patron] = -(held.base[op.patron] ?? 0)
	} else if (op.op === "aura") {
		if (SHROUD_ACCORDS.handles({ name: op.effect })) SHROUD_ACCORDS.apply({ state, empire, name: op.effect, rng })
		else SHROUD_AURAS.effect({ state, empire, name: op.effect })
	}
	else if (op.op === "global-flag") GALACTIC_FLAGS.set({ state, flag: op.flag, days: op.days })
	else if (op.op === "cooldown-cut") state.shroud[empire]!.cooldownCut += op.amount
	else if (op.op === "exile-leader") SHROUD_LEADERS.exile({ state, empire, name: op.name, rng })
	else if (op.op === "return-leader") SHROUD_LEADERS.restore({ state, empire, name: op.name, traits: op.traits })
	else if (op.op === "leader-trait") SHROUD_LEADERS.addTrait({ state, empire, anyOf: op.anyOf, trait: op.trait })
	else if (op.op === "spawn-world" || op.op === "create-arkship") SHROUD_WORLD.apply({ state, empire, op, rng })
	else if (op.op === "later") state.shroud[empire]!.later.push({ day: state.day + op.days + (op.spread > 0 ? rng.randint(0, op.spread) : 0), ops: op.ops })
	else flagOps(params)
}

function run({ state, empire, ops, rng }: RunParams): void {
	for (const op of ops) step({ state, empire, op, rng })
}

function chosen({ state, empire, row, rng }: EventParams): number {
	const ctx = context({ state, empire })
	const open = row.options.map((option) => CONDITIONS.evaluate({ predicate: option.when, context: ctx }) && CONDITIONS.evaluate({ predicate: option.allow, context: ctx }))
	const weights = row.options.map((option, index) => (open[index] ? weighed({ state, empire, weight: option.chance }) : 0))
	return rng.weightedIndex({ length: weights.length, weightAt: (index) => weights[index]! })
}

function fire({ state, empire, row, rng }: EventParams): void {
	run({ state, empire, ops: row.immediate, rng })
	const index = chosen({ state, empire, row, rng })
	if (index >= 0) run({ state, empire, ops: row.options[index]!.ops, rng })
}

function eligible({ state, empire, pool = TABLE.pool }: EligibleParams): { id: string; weight: number }[] {
	const ctx = context({ state, empire })
	const found: { id: string; weight: number }[] = []
	for (const entry of pool) {
		const row = EVENTS.get(entry.event)
		if (row === undefined || !CONDITIONS.evaluate({ predicate: row.trigger, context: ctx })) continue
		found.push({ id: row.id, weight: entry.weight * weighed({ state, empire, weight: row.weight }) })
	}
	return found
}

function failed({ state, empire, rng, pool }: PickParams): string {
	const open = eligible({ state, empire, pool })
	const index = rng.weightedIndex({ length: open.length, weightAt: (at) => open[at]!.weight })
	if (index < 0) return ""
	fire({ state, empire, row: EVENTS.get(open[index]!.id)!, rng })
	return open[index]!.id
}

function onDelve({ state, empire, rng }: EmpireRef & { rng: SharedRng }): string {
	return failed({ state, empire, rng, pool: TABLE.onDelve })
}

function pre({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	held.cooldownCut = 0
	const first = FLAGS.value({ state, empire, flag: DELVES }) === 0
	FLAGS.add({ state, empire, flag: DELVES, amount: 1 })
	if (!first) FLAGS.add({ state, empire, flag: NON_COMPONENT_DELVES, amount: 1 })
}

function rngOf({ state, empire }: EmpireRef): SharedRng {
	return EVENT_ROLLS.rng({ state, key: `shroud-delve:${empire}:${state.day}` })
}

function begin({ state, empire }: EmpireRef): void {
	FLAGS.raise({ state, empire, flag: "has_delved_in_shroud" })
	SHROUD_FLAGS.refresh({ state, empire })
}

function due({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	const ready = held.later.filter((entry) => entry.day <= state.day)
	if (ready.length === 0) return
	held.later = held.later.filter((entry) => entry.day > state.day)
	const rng = EVENT_ROLLS.rng({ state, key: `shroud-later:${empire}:${state.day}` })
	for (const entry of ready) run({ state, empire, ops: entry.ops, rng })
	MODIFIERS.invalidate()
}

export const SHROUD_DELVE = { begin, pre, onDelve, failed, rngOf, eligible, fire, run, due, EVENTS }
