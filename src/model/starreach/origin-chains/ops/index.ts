import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { FLAGS } from "@/model/starreach/flags"
import { BODIES } from "@/model/starreach/generation/bodies"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { LEGEND_OPS } from "@/model/starreach/paragons/chains" // M42b
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { LeaderClassId } from "@/model/starreach/tables/types"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { HoldingParams, OfferParams, SupportParams, TargetParams, TraitParams } from "@/model/starreach/origin-chains/ops/types"
import type { EmpireRef, OpParams, RunParams, ScheduleParams, TimedFlagParams } from "@/model/starreach/origin-chains/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { RESEARCH } from "@/model/starreach/research"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { ChainOp, StoryOp } from "@/model/starreach/tables/types"

const TABLE = TABLES.originChains()
const LADDERS = new Map(TABLE.ladders.map((row) => [`${row.flag}:${row.progress}`, row.ops]))
const LEADER_TRAITS = new Set(TABLES.leaderTraits().traits.map((row) => row.id))
const VERMIN_COUNTRY = "amoeba_garrison"
const VERMIN_DESIGN = "small-space-organism-teal"
const DEFICIT_SITUATION = /^situation-(.+)-deficit$/
const DEFICIT_RESOURCE: Record<string, string> = { mineral: "minerals" }
const SECOND_DEFICIT_STAGE = 1
const DECADE_DAYS = 3600
const POP_GROUP_SIZE = TABLES.natives().constants[0].popGroupSize
const NO_BODY = -1
const NO_OWNER = -1
const RUINED_GATE_STAGE = "gate-ruined"
const STAGES = new Map(TABLES.megastructures().megastructureStages.map((row) => [row.id, row]))

function holdingOf({ state, empire }: EmpireRef) {
	return state.originChains.holdings.find((holding) => holding.empire === empire)
}

function schedule({ state, empire, event, days }: ScheduleParams): void {
	state.originChains.timers.push({ empire, event, day: state.day + days })
}

function timedFlag({ state, empire, flag, days }: TimedFlagParams): void {
	FLAGS.raise({ state, empire, flag })
	const found = state.originChains.expiries.find((entry) => entry.empire === empire && entry.flag === flag)
	if (found) found.day = state.day + days
	else state.originChains.expiries.push({ empire, flag, day: state.day + days })
}

function cost({ state, empire, resource }: { state: OpParams["state"]; empire: number; resource: string }): number {
	return Math.ceil(Math.abs((state.stockpiles[empire]!.net as Record<string, number>)[resource] ?? 0))
}

function flaggedDeficits({ state, empire }: EmpireRef): string[] {
	return TABLE.deficits.filter((row) => FLAGS.value({ state, empire, flag: row.flag }) > 0).map((row) => row.resource)
}

function supportAffordable({ state, empire }: EmpireRef): boolean {
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	return flaggedDeficits({ state, empire }).every((resource) => (stock[resource] ?? 0) >= 3 * cost({ state, empire, resource }))
}

function deficitResources({ state, empire }: EmpireRef): string[] {
	return state.situations.active
		.filter((situation) => situation.empire === empire && situation.entered >= SECOND_DEFICIT_STAGE)
		.flatMap((situation) => {
			const found = DEFICIT_SITUATION.exec(situation.type)
			return found === null ? [] : [DEFICIT_RESOURCE[found[1]!] ?? found[1]!]
		})
}

function support({ state, empire, mult, resource }: SupportParams): void {
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	if (resource in stock) stock[resource] = Math.max(0, stock[resource]! + mult * cost({ state, empire, resource }))
}

function offer({ state, empire, holding, rng, leaderClass, level, traits }: OfferParams): void {
	const candidate = POOL.draw({ state, empire, class: leaderClass as LeaderClassId, rng })
	candidate.traits = [...candidate.traits, ...traits.filter((trait) => LEADER_TRAITS.has(trait) && !candidate.traits.includes(trait))]
	holding.offered = candidate
	holding.offerLevel = level
}

function hire({ state, empire, holding, rng }: HoldingParams & { rng: OpParams["rng"] }): void {
	if (holding.offered === null || state.leaders[empire] === undefined) return
	const leader = POOL.enlist({ state, empire, candidate: holding.offered, isHeir: false })
	PROGRESSION.award({ state, empire, leader, amount: PROGRESSION.XP_THRESHOLDS[holding.offerLevel - 2]!, choices: PROGRESSION.choices({ state, empire }), rng })
	holding.hired = leader.id
	holding.offered = null
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function kill({ state, empire, holding, which }: HoldingParams & { which: "offered" | "hired" }): void {
	if (which === "offered") {
		holding.offered = null
		return
	}
	const leaders = state.leaders[empire]
	if (leaders === undefined || holding.hired < 0) return
	leaders.roster = leaders.roster.filter((leader) => leader.id !== holding.hired)
	holding.hired = -1
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function hiredTraits({ state, empire, holding }: HoldingParams): string[] {
	return state.leaders[empire]?.roster.find((leader) => leader.id === holding.hired)?.traits ?? []
}

function trait({ state, empire, holding, trait: id, add }: TraitParams): void {
	const leader = state.leaders[empire]?.roster.find((entry) => entry.id === holding.hired)
	if (leader === undefined) return
	leader.traits = add ? (LEADER_TRAITS.has(id) && !leader.traits.includes(id) ? [...leader.traits, id] : leader.traits) : leader.traits.filter((entry) => entry !== id)
	MODIFIERS.invalidate()
}

function target({ state, holding, rng }: TargetParams): void {
	const { bodies } = state.worlds
	const found = BODIES.ofSystem({ state, system: holding.system }).filter((body) => !BODIES.isStar({ state, body }) && bodies.homeEmpire[body]! < 0 && !bodies.classId[body]!.includes("asteroid") && bodies.classId[body] !== "removed")
	holding.crash = found.length === 0 ? NO_BODY : rng.choice(found)
}

function removeDistricts({ state, empire, district, count }: EmpireRef & { district: string; count: number }): void {
	const home = state.colonies.find((colony) => colony.empire === empire && colony.body === ECONOMY.homeBody({ state, empire }))
	if (home === undefined) return
	const held = home.districts as Record<string, number>
	held[district] = Math.max(0, (held[district] ?? 0) - count)
}

function devastate({ state, empire, amount }: EmpireRef & { amount: number }): void {
	const home = state.colonies.find((colony) => colony.empire === empire && colony.body === ECONOMY.homeBody({ state, empire }))
	if (home !== undefined) DEVASTATION.add({ state, colony: home.id, amount })
}

function gateway({ state, holding }: HoldingParams): void {
	const stage = STAGES.get(RUINED_GATE_STAGE)!
	const { megastructures } = state
	megastructures.sites.push({
		id: megastructures.nextSite++,
		empire: NO_OWNER,
		family: stage.family,
		stage: stage.id,
		target: "",
		system: holding.system,
		body: MEGASTRUCTURE_SITES.starOf({ state, system: holding.system }),
		ship: -1,
		remaining: 0,
	})
}

function branchOf({ state, empire, op, rng, fire }: OpParams & { op: Extract<ChainOp, { op: "chance" }> }): void {
	const context = OFFERS.context({ state, empire })
	const deficit = deficitResources({ state, empire }).length > 0
	const weights = op.branches.map((branch) => (branch.deficit && !deficit ? 0 : Math.max(0, CONDITIONS.weight({ weight: branch.weight, context }))))
	const index = rng.weightedIndex({ length: op.branches.length, weightAt: (at) => weights[at]! })
	if (index >= 0) run({ state, empire, ops: op.branches[index]!.ops, rng, fire })
}

function ladder({ state, empire, progress, rng }: EmpireRef & { progress: boolean; rng: OpParams["rng"] }): void {
	const holding = holdingOf({ state, empire })
	for (const row of TABLE.ladders) {
		if (row.progress !== progress || FLAGS.value({ state, empire, flag: row.flag }) <= 0) continue
		STORY_EFFECTS.apply({ state, empire, ops: LADDERS.get(`${row.flag}:${progress}`) as StoryOp[], where: { system: holding?.system ?? NO_BODY, body: NO_BODY }, rng })
	}
}

function costs({ state, empire, rng, fire }: Pick<OpParams, "state" | "empire" | "rng" | "fire">): void {
	for (const row of TABLE.costs) if (FLAGS.value({ state, empire, flag: row.flag }) > 0) run({ state, empire, ops: row.ops, rng, fire })
}

function story({ state, empire, op, rng }: OpParams): void {
	const holding = holdingOf({ state, empire })
	STORY_EFFECTS.apply({ state, empire, ops: [op as StoryOp], where: { system: holding?.system ?? 0, body: holding?.crash ?? NO_BODY }, rng })
}

function apply(params: OpParams): void {
	const { state, empire, op, rng, fire } = params
	const holding = holdingOf({ state, empire })
	switch (op.op) {
		case "schedule": {
			const days = op.days + (op.random > 0 ? rng.randint(0, op.random) : 0)
			if (days <= 0) fire({ state, empire, event: op.event })
			else schedule({ state, empire, event: op.event, days })
			return
		}
		case "timed-flag":
			timedFlag({ state, empire, flag: op.flag, days: op.days })
			return
		case "clear-flag":
			FLAGS.of({ state, empire })[op.flag] = 0
			return
		case "chance":
			branchOf({ ...params, op })
			return
		case "when":
			run({ state, empire, ops: CONDITIONS.evaluate({ predicate: op.test, context: OFFERS.context({ state, empire }) }) ? op.then : op.else, rng, fire })
			return
		case "leader-if":
			if (op.legend !== "" || holding !== undefined) {
				const traits = op.legend === "" ? hiredTraits({ state, empire, holding: holding! }) : LEGEND_OPS.traitsOf({ state, empire, legend: op.legend }) // M42b
				run({ state, empire, ops: op.has.every((id) => traits.includes(id)) && op.lacks.every((id) => !traits.includes(id)) ? op.then : op.else, rng, fire })
			}
			return
		case "vermin":
			if (holding !== undefined) FAUNA_SPAWN.mix({ state, system: holding.system, country: VERMIN_COUNTRY, mix: [{ design: VERMIN_DESIGN, count: op.count }], wanders: false })
			return
		case "remove-districts":
			removeDistricts({ state, empire, district: op.district, count: op.count })
			return
		case "pick-target":
			if (holding !== undefined) target({ state, empire, holding, rng })
			return
		case "leader-offer":
			if (holding !== undefined) offer({ state, empire, holding, rng, leaderClass: op.class, level: op.level, traits: op.traits })
			return
		case "leader-hire":
			if (holding !== undefined) hire({ state, empire, holding, rng })
			return
		case "leader-kill":
			if (holding !== undefined) kill({ state, empire, holding, which: op.which })
			return
		case "leader-trait":
			if (holding !== undefined) trait({ state, empire, holding, trait: op.trait, add: op.add })
			return
		case "kill-pop":
			if (holding !== undefined) holding.havenPops = Math.max(0, holding.havenPops - POP_GROUP_SIZE)
			return
		case "grant-tech":
			RESEARCH.grant({ state, empire, tech: op.tech })
			return
		case "support":
			for (const resource of op.source === "flag" ? flaggedDeficits({ state, empire }) : deficitResources({ state, empire }).slice(0, 1)) support({ state, empire, mult: op.mult, resource })
			return
		case "ladder":
			ladder({ state, empire, progress: op.progress, rng })
			return
		case "cost-ladder":
			costs({ state, empire, rng, fire })
			return
		case "decade-resource": {
			const stock = state.stockpiles[empire]!.resources as Record<string, number>
			const decades = Math.min(op.maxDecades, Math.max(op.minDecades, Math.floor(state.day / DECADE_DAYS)))
			if (op.resource in stock) stock[op.resource] = Math.max(0, stock[op.resource]! + op.amount * decades)
			return
		}
		case "gateway":
			if (holding !== undefined) gateway({ state, empire, holding })
			return
		case "devastate":
			devastate({ state, empire, amount: op.amount })
			return
		default:
			if (!LEGEND_OPS.apply({ state, empire, op, rng })) story(params) // M42b
	}
}

function run({ state, empire, ops, rng, fire }: RunParams): void {
	for (const op of ops) apply({ state, empire, op, rng, fire })
}

export const CHAIN_OPS = { run, schedule, supportAffordable }
