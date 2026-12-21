import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SPAWN } from "@/model/starreach/events/spawn"
import type { StartStoryParams } from "@/model/starreach/events/projects/types" // M25
import type { ChainRef, CostRateParams, SpeedParams } from "@/model/starreach/events/projects/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { ResourceId } from "@/model/starreach/economy/types"

const TABLE = TABLES.projects()
const CONSTANTS = TABLE.constants[0]
const EVENT_CONSTANTS = TABLES.eventRules().constants[0]
const ROWS = new Map([...TABLE.projects, ...TABLES.archaeology().projects].map((row) => [row.id, row])) // M29b
const DAYS_PER_MONTH = EVENT_CONSTANTS.daysPerYear / 12
const MIN_SPEED_MULT = 0.1
const NO_INDEX = -1
const FOLLOW_CHANCE = { anomaly: CONSTANTS.anomalyChance, archaeology: CONSTANTS.siteChance }

function speedOf({ state, empire, department }: SpeedParams): number { // M32 shared with the colossus project
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const bonus = (mods[`research-speed:${department}`] ?? 0) + (mods["research-speed:all"] ?? 0)
	return Math.max(MIN_SPEED_MULT, CONSTANTS.baseProgress + bonus) / CONSTANTS.baseProgress
}

function speedMult({ state, chain }: ChainRef): number {
	return speedOf({ state, empire: chain.empire, department: ROWS.get(chain.template)!.department })
}

function costRate({ state, empire, department, cost }: CostRateParams): number { // M32
	const net = state.stockpiles[empire]!.net[department as ResourceId]
	return (speedOf({ state, empire, department }) * Math.max(EVENT_CONSTANTS.incomeFloor, net)) / DAYS_PER_MONTH / cost
}

function rate({ state, chain }: ChainRef): number {
	const row = ROWS.get(chain.template)!
	const mult = speedMult({ state, chain })
	if (row.cost <= 0) return mult / row.days
	const cost = row.cost + row.costPerLevel * chain.clues // M25: repeatable story research
	return costRate({ state, empire: chain.empire, department: row.department, cost })
}

function follow({ state, chain }: ChainRef): void {
	if (chain.kind !== "anomaly" && chain.kind !== "archaeology") return
	const rng = EVENT_ROLLS.rng({ state, key: `project:${chain.id}:${chain.step}` })
	if (rng.random() >= FOLLOW_CHANCE[chain.kind]) return
	const started = SPAWN.blank({ state, kind: "project", empire: chain.empire, other: NO_INDEX, system: chain.system, body: chain.body, rng })
	started.level = chain.level
	state.events.chains.push(started)
}

function startStory({ state, empire, id, clues, system, body }: StartStoryParams): void { // M25
	if (!ROWS.has(id)) return
	if (state.events.chains.some((chain) => chain.empire === empire && chain.template === id && chain.kind === "project" && chain.system === system)) return
	const rng = EVENT_ROLLS.rng({ state, key: `story:${id}:${empire}:${state.day}` })
	const started = SPAWN.blank({ state, kind: "project", empire, other: NO_INDEX, system, body, rng })
	started.template = id
	started.clues = clues
	state.events.chains.push(started)
}

export const EVENT_PROJECTS = { rate, costRate, speedOf, follow, startStory, EXPERIENCE: CONSTANTS.experience }
