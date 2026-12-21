import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { ECONOMY } from "@/model/starreach/economy"
import type { ResourceId } from "@/model/starreach/economy/types"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { GRANTS } from "@/model/starreach/grants"
import { POPS } from "@/model/starreach/pops"
import { TABLES } from "@/model/starreach/tables"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { EmpireRef, StateRef } from "@/model/starreach/unplugged/types"
import type { AvailableRef, EthicRef, EventRef, KillRef, OptionRef } from "@/model/starreach/unplugged/aftermath/types"

const TABLE = TABLES.extremeFrontiers().unplugged
const AFTERMATH = TABLE.aftermath
const MODIFIERS = new Map(TABLE.modifiers.map((row) => [row.id, row.modifiers]))
const POPS_PER_POP = TABLES.economy().constants[0].popsPerJob
const ETHIC_RANDOM = 25 // unplugged_events.txt:4231 RANDOM = 25 on AMOUNT = 100
const POSITIVE_PREFIX = "unplugged-cybernetic-positives-"

function colonies({ state, empire }: EmpireRef) {
	return state.colonies.filter((colony) => colony.empire === empire)
}

function weightedGroup({ state, empire, rng, match }: KillRef & { match: (group: { speciesId: number; ethic: string; count: number }) => boolean }) {
	const groups = colonies({ state, empire }).flatMap((colony) => colony.groups.filter((group) => group.count > 0 && match(group)))
	return rng.weightedChoice(groups.map((group) => ({ v: group, w: group.count })))
}

function killPositive({ state, empire, rng }: KillRef): void {
	const group = weightedGroup({ state, empire, rng, match: (entry) => state.species[entry.speciesId]!.traits.some((trait) => trait.startsWith(POSITIVE_PREFIX)) })
	if (group !== undefined) group.count = Math.max(0, group.count - POPS_PER_POP)
}

function shiftEthic({ state, empire, step, rng }: EthicRef): void {
	for (let index = 0; index < step.pops; index++) {
		const group = weightedGroup({ state, empire, rng, match: (entry) => entry.speciesId === empire && entry.ethic !== step.ethic && (step.op === "add" || entry.ethic === step.from) })
		if (group === undefined) return
		const colony = colonies({ state, empire }).find((entry) => entry.groups.includes(group))!
		const moved = Math.min(group.count, POPS_PER_POP + rng.randint(-ETHIC_RANDOM, ETHIC_RANDOM))
		group.count -= moved
		POPS.addGroup({ state, colony: colony.id, speciesId: group.speciesId, ethic: step.ethic, count: moved })
	}
}

function available({ state, empire, option }: AvailableRef): boolean {
	if (option.stations && STATIONS.researchStations({ state, system: state.galaxy.homes[empire]! }).length === 0) return false
	return option.requires.every((need) => state.stockpiles[empire]!.resources[need.resource as ResourceId] >= need.amount)
}

function homeColony({ state, empire }: EmpireRef): number {
	const body = ECONOMY.homeBody({ state, empire })
	return state.colonies.find((colony) => colony.empire === empire && colony.body === body)!.id
}

function resolve({ state, empire, option, rng }: OptionRef): void {
	GRANTS.apply({ state, empire, income: [], flat: option.costs.map((cost) => ({ resource: cost.resource, amount: -cost.amount })) })
	if (option.country !== null) for (const entry of MODIFIERS.get(option.country.modifier)!) EVENT_MODIFIERS.add({ state, modifier: { empire, key: entry.key, value: entry.value, until: state.day + option.country.days, chain: -1 } })
	if (option.home !== null) PLANET_EFFECTS.addModifier({ state, body: ECONOMY.homeBody({ state, empire }), id: option.home.modifier, days: option.home.days })
	if (option.devastation > 0) DEVASTATION.add({ state, colony: homeColony({ state, empire }), amount: option.devastation })
	if (option.stations) STATIONS.destroyResearch({ state, system: state.galaxy.homes[empire]! })
	if (option.killPositive > 0 && (option.killChance >= 1 || rng.random() < option.killChance)) for (let index = 0; index < option.killPositive; index++) killPositive({ state, empire, rng })
	for (const step of option.ethics) shiftEthic({ state, empire, step, rng })
}

function fire({ state, empire, event }: EventRef): void {
	if (FLAGS.value({ state, empire, flag: event.flag }) > 0) return
	FLAGS.raise({ state, empire, flag: event.flag })
	const rng = EVENT_ROLLS.rng({ state, key: `unplugged:aftermath:${empire}:${event.id}:${state.day}` })
	for (const step of event.immediate) shiftEthic({ state, empire, step, rng })
	const options = event.options.filter((option) => available({ state, empire, option }))
	if (options.length > 0) resolve({ state, empire, event, option: rng.choice(options), rng })
}

function queue({ state, empire }: EmpireRef): void {
	const rng = EVENT_ROLLS.rng({ state, key: `unplugged:aftermath:queue:${empire}:${state.day}` })
	const events = AFTERMATH.events
	const pick = rng.weightedChoice([{ v: -1, w: AFTERMATH.queue.none }, ...events.map((_, index) => ({ v: index, w: AFTERMATH.queue.events }))])
	if (pick === undefined || pick < 0) return
	const day = state.day + AFTERMATH.queue.days + rng.randint(0, AFTERMATH.queue.random)
	state.unplugged.aftermath.push({ empire, event: events[pick]!.id, day })
}

function month({ state }: StateRef): void {
	const due = state.unplugged.aftermath.filter((entry) => entry.day <= state.day)
	state.unplugged.aftermath = state.unplugged.aftermath.filter((entry) => entry.day > state.day)
	for (const entry of due) fire({ state, empire: entry.empire, event: AFTERMATH.events.find((row) => row.id === entry.event)! })
}

export const UNPLUGGED_AFTERMATH = { queue, month }
