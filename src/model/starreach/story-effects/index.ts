import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { BODY_CONTEXT } from "@/model/starreach/generation/body-context" // M45
import type { ResourceId } from "@/model/starreach/economy/types"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { LEADERS } from "@/model/starreach/leaders"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { SPAWN } from "@/model/starreach/events/spawn"
import { FLAGS } from "@/model/starreach/flags"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { GRANTS } from "@/model/starreach/grants"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import { ARCHIVE_HOLDINGS } from "@/model/starreach/archive/holdings" // M39
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings"
import { RESEARCH } from "@/model/starreach/research"
import { WORLD_BODIES } from "@/model/starreach/world-change/bodies" // M43d
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records" // M43
import { FRONTIER_PLACEMENT } from "@/model/starreach/frontiers/placement" // M43
import { POPS } from "@/model/starreach/pops" // M43
import { SITUATION } from "@/model/starreach/situations" // M43
import { OFFERS } from "@/model/starreach/research/offers"
import type { LususParams, ApplyOpParams, ApplyOpsParams, HoldsParams, PlaceParams, StoryResult, TechParams } from "@/model/starreach/story-effects/types"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import { TABLES } from "@/model/starreach/tables"

const STOCK_CAP = TABLES.artifacts().constants[0].stockCap
const DEPOSIT_IDS = new Set(TABLES.deposits().deposits.map((row) => row.id))
const DAYS_PER_YEAR = TABLES.eventRules().constants[0].daysPerYear
const PERMANENT_YEARS = 100
const AREAS: readonly string[] = ["physics", "society", "engineering"]
const FALLBACK_INCOME_PER_PROGRESS = 72
const NO_BODY = -1
let lususRule: (params: LususParams) => void = () => undefined // M43d: installed by the infernals domain (the miners and their station need the fauna actors, which depend on this module)
const LOCATED_PROJECTS = new Set([...TABLES.archaeology().projects.filter((row) => row.shipRole !== "").map((row) => row.id), "inf-origin-red-giant-parlay"]) // M43d: a constructor or transport project is carried out where it was enabled; the parlay is enabled at the Lusus station (00_projects_infernals.txt:192-220, location = this)
const POPS_PER_UNIT = TABLES.economy().constants[0].popsPerJob
const RED_GIANT_SITUATION = "situation-red-giant-expansion" // M43: event_target:situation_red_giant_expansion@root (events/infernals_1_events.txt:4415)
const PLANET_OPS = new Set<string>(["planet-class", "climate", "planet-size", "num-moons", "num-features", "has-feature", "has-deposit", "has-station-deposit", "has-strategic-deposit", "deposit-count", "system-planets", "is-star", "asteroid", "is-moon", "has-moon", "colonizable", "primary-star", "in-nebula"]) // M45: leaves read from the body an effect lands on, not from the empire

function result({ kind, detail, amount }: StoryResult): StoryResult[] {
	return [{ kind, detail, amount }]
}

function artifacts({ state, empire, op, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "artifacts") return []
	const roll = op.rolls[rng.weightedIndex({ length: op.rolls.length, weightAt: (index) => op.rolls[index]!.weight })]!
	const stock = state.stockpiles[empire]!.resources
	stock["minor-artifacts"] = Math.min(STOCK_CAP, stock["minor-artifacts"] + roll.amount)
	return result({ kind: "artifacts", detail: "minor-artifacts", amount: roll.amount })
}

function income({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "income" || !(op.resource in state.stockpiles[empire]!.resources)) return []
	const net = state.stockpiles[empire]!.net[op.resource as ResourceId]
	const amount = GRANTS.incomeAmount({ net, grant: op })
	GRANTS.apply({ state, empire, income: [op], flat: [] })
	return result({ kind: "income", detail: op.resource, amount })
}

function flat({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "resource" || !(op.resource in state.stockpiles[empire]!.resources)) return []
	state.stockpiles[empire]!.resources[op.resource as ResourceId] += op.amount
	return result({ kind: "resource", detail: op.resource, amount: op.amount })
}

function modifier({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "modifier") return []
	const days = op.days < 0 ? PERMANENT_YEARS * DAYS_PER_YEAR : op.days
	for (const entry of op.modifiers) EVENT_MODIFIERS.add({ state, modifier: { empire, key: entry.key, value: entry.value, until: state.day + days, chain: -1 } })
	return result({ kind: "modifier", detail: op.modifiers.map((entry) => entry.key).join(","), amount: days })
}

function tech({ state, empire, tech: id, area, progress }: TechParams): StoryResult[] {
	if (RESEARCH.bank({ state, empire, tech: id, fraction: progress })) return result({ kind: "tech", detail: id, amount: progress })
	if (!AREAS.includes(area)) return []
	const fallback = { resource: area, mult: FALLBACK_INCOME_PER_PROGRESS * progress, min: 0, max: Number.POSITIVE_INFINITY }
	const net = state.stockpiles[empire]!.net[area as ResourceId]
	GRANTS.apply({ state, empire, income: [fallback], flat: [] })
	return result({ kind: "income", detail: area, amount: GRANTS.incomeAmount({ net, grant: fallback }) })
}

function randomTech({ state, empire, op, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "random-tech") return []
	const area = AREAS.includes(op.area) ? op.area : rng.choice(AREAS)
	const offers = state.research[empire]!.areas[area as "physics" | "society" | "engineering"].offers
	if (offers.length === 0) return []
	const id = rng.choice(offers)
	RESEARCH.bank({ state, empire, tech: id, fraction: op.progress })
	return result({ kind: "random-tech", detail: id, amount: op.progress })
}

function researchOption({ state, empire, op }: ApplyOpParams): StoryResult[] { // M45
	if (op.op !== "research-option") return []
	RESEARCH.addOption({ state, empire, tech: op.tech })
	return result({ kind: "tech", detail: op.tech, amount: 0 })
}

function grantTech({ state, empire, op }: ApplyOpParams): StoryResult[] { // M45
	if (op.op !== "grant-tech") return []
	RESEARCH.grant({ state, empire, tech: op.tech })
	return result({ kind: "tech", detail: op.tech, amount: 1 })
}

function relic({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "relic") return []
	return RELIC_HOLDINGS.give({ state, empire, relic: op.relic }) ? result({ kind: "relic", detail: op.relic, amount: 1 }) : []
}

function specimen({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "specimen") return []
	return ARCHIVE_HOLDINGS.give({ state, empire, specimen: op.specimen }) ? result({ kind: "specimen", detail: op.specimen, amount: 1 }) : []
} // M39

function placement({ state, op, where }: PlaceParams): { system: number; body: number } | undefined {
	if (op.op !== "site") return undefined
	if (op.place === "nearby") return ARCHAEOLOGY.nearby({ state, system: where.system })
	if (op.place === "here" && where.body !== NO_BODY) return { system: where.system, body: where.body }
	const body = ARCHAEOLOGY.hostBody({ state, system: where.system })
	return body === NO_BODY ? ARCHAEOLOGY.nearby({ state, system: where.system }) : { system: where.system, body }
}

function flagAdd({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "flag-add") return []
	FLAGS.add({ state, empire, flag: op.flag, amount: op.amount })
	return result({ kind: "flag-add", detail: op.flag, amount: op.amount })
} // M43d

function situationProgress({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "situation-progress") return []
	const situation = [...state.situations.active].reverse().find((entry) => entry.empire === empire)
	const step = situation === undefined ? undefined : op.steps.find((entry) => situation.progress < entry.below)
	if (situation === undefined || step === undefined) return []
	situation.progress += step.amount
	return result({ kind: "situation-progress", detail: situation.type, amount: step.amount })
} // M43d

function planetSize({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "planet-size") return []
	const capital = state.colonies[SECTOR_RECORDS.coreOf({ state, empire })?.capital ?? -1]
	if (capital === undefined) return []
	WORLD_BODIES.setSize({ state, body: capital.body, size: state.worlds.bodies.size[capital.body]! + op.amount })
	return result({ kind: "planet-size", detail: "", amount: op.amount })
} // M43d

function later({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "later") return []
	state.situations.later.push({ day: state.day + op.days, empire, situation: -1, event: op.event })
	return result({ kind: "later", detail: op.event, amount: op.days })
} // M43d

function lusus({ state, empire, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "lusus") return []
	lususRule({ state, empire, origin: where.system, op })
	return result({ kind: "lusus", detail: op.initializer, amount: 1 })
} // M43d

function lususHostility({ state, empire, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "lusus-hostility") return []
	lususRule({ state, empire, origin: where.system, op })
	return result({ kind: "lusus-hostility", detail: String(op.hostile), amount: 1 })
} // M43g

function evopredProgress({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "evopred-progress") return []
	if (op.share === "flat") EVOPRED.give({ state, empire, amount: op.amount })
	else EVOPRED.giveShare({ state, empire, share: op.share, dna: op.dna })
	return result({ kind: "evopred-progress", detail: op.share, amount: op.amount })
} // M36

function createShip({ state, empire, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "create-ship") return []
	const system = state.galaxy.homes[empire]!
	if (op.ship === "grand-herald" || op.ship === "lesser-messenger") {
		const key = "salvage:" + op.ship
		if (state.events.claims[key]) return []
		state.events.claims[key] = true
		const ship = op.ship === "grand-herald" ? "fallen-battleship" : "marauder-cruiser"
		ACTOR_FLEETS.spawnCounts({state, empire, system:where.system, counts:[{ship,count:1}]})
		SHIPS.refreshUpkeep({state,empire})
 return result({kind:"create-ship",detail:ship,amount:1})
	}
	if (op.ship === "marauder-cruiser") ACTOR_FLEETS.spawnCounts({ state, empire, system, counts: [{ ship: op.ship, count: 1 }] })
	else FLEETS.spawn({ state, empire, system, role: "colony", ships: [SHIPS.create({ state, empire, kind: "colony", design: SHIPS.NO_DESIGN })] })
	SHIPS.refreshUpkeep({ state, empire })
	return result({ kind: "create-ship", detail: op.ship, amount: 1 })
} // M43g

function project({ state, empire, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "project") return []
	EVENT_PROJECTS.startStory({ state, empire, id: op.project, clues: 0, system: LOCATED_PROJECTS.has(op.project) ? where.system : state.galaxy.homes[empire]!, body: NO_BODY })
	return result({ kind: "project", detail: op.project, amount: 1 })
}

function startSituation({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "start-situation") return []
	SITUATION.start({ state, type: op.situation, empire, target: -1 })
	return result({ kind: "start-situation", detail: op.situation, amount: 1 })
} // M43

function situationApproach({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "situation-approach") return []
	const situation = [...state.situations.active].reverse().find((entry) => entry.empire === empire)
	if (situation === undefined || !SITUATION.available({ row: SITUATION.row({ type: situation.type }), context: SITUATION.scopeOf({ state, situation })() }).some((entry) => entry.id === op.approach)) return []
	situation.approach = op.approach
	return result({ kind: "situation-approach", detail: op.approach, amount: 1 })
} // M43

function colonyModifier({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "colony-modifier") return []
	const running = state.situations.active.some((entry) => entry.type === RED_GIANT_SITUATION && entry.empire === empire)
	const targets = running ? state.colonies.filter((colony) => colony.empire === empire && colony.system === state.galaxy.homes[empire]) : state.colonies.filter((colony) => colony.id === SECTOR_RECORDS.coreOf({ state, empire })?.capital)
	const id = running ? op.modifier : op.fallback
	for (const colony of targets) {
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
		if (record === undefined) continue
		record.modifiers = record.modifiers.filter((entry) => entry.id !== id)
		record.modifiers.push({ id, expires: -1 })
	}
	return result({ kind: "colony-modifier", detail: id, amount: targets.length })
} // M43

function placeAnomaly({ state, empire, op, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "place-anomaly") return []
	return FRONTIER_PLACEMENT.place({ state, empire, op, rng }) ? result({ kind: "place-anomaly", detail: op.category, amount: 1 }) : []
} // M43

function clearAnomalyFlags({ state, empire, op, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "clear-anomaly-flags") return []
	return result({ kind: "clear-anomaly-flags", detail: op.flag, amount: FRONTIER_PLACEMENT.clear({ state, empire, op, rng }) })
} // M43

function unflag({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "unflag") return []
	delete FLAGS.of({ state, empire })[op.flag]
	return result({ kind: "unflag", detail: op.flag, amount: 1 })
} // M43

function pops({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "pops") return []
	const capital = state.colonies[SECTOR_RECORDS.coreOf({ state, empire })?.capital ?? -1]
	if (capital === undefined || capital.groups.length === 0) return []
	POPS.addGroup({ state, colony: capital.id, speciesId: capital.groups[0]!.speciesId, ethic: capital.groups[0]!.ethic, count: op.amount * POPS_PER_UNIT })
	return result({ kind: "pops", detail: "", amount: op.amount })
} // M43

function experience({ state, empire, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "experience") return []
	const scientist = where.scientist!==undefined ? state.leaders[empire]?.roster.find(leader=>leader.id===where.scientist) : (state.leaders[empire]?.roster ?? []).filter((leader) => leader.class === "scientist").sort((a, b) => b.level - a.level || a.id - b.id)[0]
	if (scientist === undefined) return []
	LEADERS.award({ state, empire, leader: scientist, amount: op.amount })
	return result({ kind: "experience", detail: "scientist XP", amount: op.amount })
}

function site({ state, empire, op, where, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "site") return []
	const target = placement({ state, op, where }) // M29b
	if (target === undefined) return []
	return SPAWN.createSite({ state, empire, site: op.site, system: target.system, body: target.body, rng }) ? result({ kind: "site", detail: op.site, amount: 1 }) : []
}

function flag({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "flag") return []
	FLAGS.raise({ state, empire, flag: op.flag })
	return result({ kind: "flag", detail: op.flag, amount: 1 })
}

function deposit({ state, op, where }: ApplyOpParams): StoryResult[] {
	if (op.op !== "deposit" || where.body === NO_BODY || !DEPOSIT_IDS.has(op.deposit)) return []
	const table = state.worlds.deposits
	if (op.add) DEPOSITS.add({ deposits: table, body: where.body, id: op.deposit })
	else table.deposits[where.body] = table.deposits[where.body]!.filter((id) => id !== op.deposit)
	return result({ kind: "deposit", detail: op.deposit, amount: op.add ? 1 : -1 })
}

function branch({ state, empire, op, where, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "random" && op.op !== "pick") return []
	const branches = op.op === "random" ? op.branches : op.options
	const chosen = branches[rng.weightedIndex({ length: branches.length, weightAt: (index) => branches[index]!.weight })]!
	return applyOps({ state, empire, ops: chosen.ops, where, rng })
}

function holds({ state, empire, predicate, where }: HoldsParams): boolean { // M45
	if (predicate.op === "and") return predicate.args.every((arg) => holds({ state, empire, predicate: arg, where }))
	if (predicate.op === "or") return predicate.args.some((arg) => holds({ state, empire, predicate: arg, where }))
	if (predicate.op === "not") return !holds({ state, empire, predicate: predicate.arg, where })
	if (!PLANET_OPS.has(predicate.op)) return CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire }) })
	if (where.body === NO_BODY) return false
	return CONDITIONS.evaluate({ predicate, context: BODY_CONTEXT.of({ state, body: where.body, deposits: state.worlds.deposits.deposits[where.body] ?? [] }) })
}

function condition({ state, empire, op, where, rng }: ApplyOpParams): StoryResult[] {
	if (op.op !== "if") return []
	return applyOps({ state, empire, ops: holds({ state, empire, predicate: op.test, where }) ? op.then : op.else, where, rng })
}

function clearDeposits({ state, op, where }: ApplyOpParams): StoryResult[] { // M45
	if (op.op !== "clear-deposits" || where.body === NO_BODY || !state.worlds.deposits.deposits[where.body]?.length) return []
	DEPOSITS.clear({ deposits: state.worlds.deposits, body: where.body })
	return result({ kind: "clear-deposits", detail: "", amount: 0 })
}

function identityShift({ state, empire, op }: ApplyOpParams): StoryResult[] {
	if (op.op !== "identity-shift") return []
	return UNPLUGGED_IDENTITY.shift({ state, empire, amount: op.amount }) ? result({ kind: "identity-shift", detail: "", amount: op.amount }) : []
}

function applyOp(params: ApplyOpParams): StoryResult[] {
	const { op } = params
	switch (op.op) {
		case "artifacts":
			return artifacts(params)
		case "resource":
			return flat(params)
		case "income":
			return income(params)
		case "modifier":
			return modifier(params)
		case "tech":
			return tech({ state: params.state, empire: params.empire, where: params.where, rng: params.rng, tech: op.tech, area: op.area, progress: op.progress })
		case "random-tech":
			return randomTech(params)
		case "identity-shift": // M45
			return identityShift(params)
		case "research-option": // M45
			return researchOption(params)
		case "grant-tech": // M45
			return grantTech(params)
		case "relic":
			return relic(params)
		case "specimen": // M39
			return specimen(params)
		case "site":
			return site(params)
		case "flag":
			return flag(params)
		case "deposit":
			return deposit(params)
		case "clear-deposits": // M45
			return clearDeposits(params)
		case "random":
		case "pick":
			return branch(params)
		case "if":
			return condition(params)
		case "project":
			return project(params)
		case "start-situation": // M43
			return startSituation(params)
		case "situation-approach": // M43
			return situationApproach(params)
		case "colony-modifier": // M43
			return colonyModifier(params)
		case "place-anomaly": // M43
			return placeAnomaly(params)
		case "clear-anomaly-flags": // M43
			return clearAnomalyFlags(params)
		case "unflag": // M43
			return unflag(params)
		case "pops": // M43
			return pops(params)
		case "experience":
			return experience(params)
		case "flag-add": // M43d
			return flagAdd(params)
		case "situation-progress": // M43d
			return situationProgress(params)
		case "planet-size": // M43d
			return planetSize(params)
		case "later": // M43d
			return later(params)
		case "lusus": // M43d
			return lusus(params)
		case "lusus-hostility": // M43g
			return lususHostility(params)
		case "evopred-progress": // M36
			return evopredProgress(params)
		case "create-ship": // M43g
			return createShip(params)
	}
}

function applyOps({ state, empire, ops, where, rng }: ApplyOpsParams): StoryResult[] {
	return ops.flatMap((op) => applyOp({ state, empire, op, where, rng }))
}

function setLususRule({ rule }: { rule: (params: LususParams) => void }): void {
	lususRule = rule
}

export const STORY_EFFECTS = { apply: applyOps, setLususRule }
