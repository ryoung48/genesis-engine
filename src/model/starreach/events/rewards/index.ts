import { TEXT } from "@/model/shared/text"
import { NAMES } from "@/model/starreach/names"
import { BODIES } from "@/model/starreach/generation/bodies"
import { BLOCKERS } from "@/model/starreach/colonies/blockers"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { AppliedReward, ApplyRewardParams, ResourceRewardParams, ScaleParams, ValueParams } from "@/model/starreach/events/rewards/types"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { LEADERS } from "@/model/starreach/leaders"
import { COST } from "@/model/starreach/research/cost"
import { RESEARCH } from "@/model/starreach/research"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { HullId, LeaderClassId } from "@/model/starreach/tables/types"

const CONSTANTS = TABLES.eventRules().constants[0]
const PHRASES = TABLES.eventPhrases()
const FALLBACK_RESOURCE = "minerals"
const MONTHS_PER_YEAR = 12
const CAP_PER_LEVEL_STEP = 3
const REWARD_DEPOSIT_CATEGORIES: readonly string[] = ["energy", "minerals", "food"]
const HULLS_BEST_FIRST: readonly HullId[] = ["battleship", "cruiser", "destroyer", "corvette"]
const LEADER_CLASSES: readonly LeaderClassId[] = ["commander", "official", "scientist"]
const DEPOSIT_ROWS = TABLES.deposits().deposits.filter((row) => row.kind === "district" && REWARD_DEPOSIT_CATEGORIES.includes(row.category))

function scaled({ level, min, max }: ScaleParams): number {
	return min + ((max - min) * (level - 1)) / (EVENT_TEMPLATES.MAX_LEVEL - 1)
}

function months(level: number): number {
	return Math.round(scaled({ level, min: CONSTANTS.rewardMonthsMin, max: CONSTANTS.rewardMonthsMax }))
}

function techShare(level: number): number {
	return scaled({ level, min: CONSTANTS.techShareMin, max: CONSTANTS.techShareMax })
}

function resources({ state, chain, resource, level }: ResourceRewardParams): AppliedReward {
	const stock = state.stockpiles[chain.empire]!
	const key = resource as keyof typeof stock.resources
	const amount = Math.round(months(level) * Math.max(CONSTANTS.incomeFloor, stock.net[key]))
	stock.resources[key] += amount
	return {
		result: { kind: "resources", detail: resource, amount },
		phrase: "resources",
		slots: { amount: String(amount), resource: PHRASES.resourceNames[resource]! },
	}
}

function fallback({ state, chain, level }: Pick<ApplyRewardParams, "state" | "chain" | "level">): AppliedReward {
	const applied = resources({ state, chain, resource: FALLBACK_RESOURCE, level })
	return { ...applied, phrase: "fallback" }
}

function tech({ state, chain, level, rng }: ApplyRewardParams): AppliedReward | null {
	const research = state.research[chain.empire]!
	const areas = RESEARCH.AREAS.filter((area) => research.areas[area].offers.length > 0)
	if (areas.length === 0) return null
	const area = rng.choice(areas)
	const id = rng.choice(research.areas[area].offers)
	const share = techShare(level)
	research.areas[area].progress += share * COST.of({ state, empire: chain.empire, id })
	const percent = Math.round(share * 100)
	return { result: { kind: "tech", detail: id, amount: percent }, phrase: "tech", slots: { percent: String(percent), tech: TEXT.words(id) } }
}

function modifier({ state, chain, spec, rng }: ApplyRewardParams): AppliedReward {
	if (spec.kind !== "modifier") throw new Error("not a modifier reward")
	const size = rng.uniform(CONSTANTS.modifierMin, CONSTANTS.modifierMax)
	const value = spec.sign * size
	EVENT_MODIFIERS.add({
		state,
		modifier: { empire: chain.empire, key: spec.key, value, until: state.day + CONSTANTS.modifierYears * CONSTANTS.daysPerYear, chain: chain.id },
	})
	return {
		result: { kind: "modifier", detail: spec.key, amount: value },
		phrase: spec.sign > 0 ? "modifier-up" : "modifier-down",
		slots: { modifier: PHRASES.modifierNames[spec.key]!, percent: String(Math.round(size * 100)), years: String(CONSTANTS.modifierYears) },
	}
}

function bodyName({ state, chain }: Pick<ApplyRewardParams, "state" | "chain">): string {
	return NAMES.planetClass(state.worlds.bodies.classId[chain.body]!)
}

function deposit({ state, chain, level, rng }: ApplyRewardParams): AppliedReward | null {
	if (chain.body < 0 || BODIES.isStar({ state, body: chain.body })) return null
	const held = state.worlds.deposits.deposits[chain.body]!
	const cap = Math.ceil(level / CAP_PER_LEVEL_STEP)
	const eligible = DEPOSIT_ROWS.filter((row) => !held.includes(row.id) && Math.max(...Object.values(row.districtMax)) <= cap)
	if (eligible.length === 0) return null
	const row = rng.choice(eligible)
	DEPOSITS.add({ deposits: state.worlds.deposits, body: chain.body, id: row.id })
	return { result: { kind: "deposit", detail: row.id, amount: 1 }, phrase: "deposit", slots: { deposit: TEXT.words(row.id), body: bodyName({ state, chain }) } }
}

function blocker({ state, chain, rng }: ApplyRewardParams): AppliedReward | null {
	if (chain.body < 0 || BODIES.isStar({ state, body: chain.body })) return null
	const held = state.worlds.deposits.blockers[chain.body]!
	if (held.length === 0) return null
	const id = rng.choice(held)
	BLOCKERS.remove({ state, body: chain.body, blocker: id })
	return { result: { kind: "blocker", detail: id, amount: 1 }, phrase: "blocker", slots: { blocker: TEXT.words(id), body: bodyName({ state, chain }) } }
}

function ship({ state, chain }: ApplyRewardParams): AppliedReward | null {
	const empire = chain.empire
	const budget = CONSTANTS.shipAlloyMonths * Math.max(CONSTANTS.incomeFloor, state.stockpiles[empire]!.net.alloys)
	for (const kind of HULLS_BEST_FIRST) {
		const design = SHIPS.currentDesign({ state, empire, kind })
		if (design < 0 || (SHIPS.spec({ state, empire, kind, design }).cost.alloys ?? 0) > budget) continue
		FLEETS.spawn({ state, empire, system: state.galaxy.homes[empire]!, role: "military", ships: [SHIPS.create({ state, empire, kind, design })] })
		SHIPS.refreshUpkeep({ state, empire })
		return { result: { kind: "ship", detail: kind, amount: 1 }, phrase: "ship", slots: { hull: kind } }
	}
	return null
}

function leader({ state, chain, rng }: ApplyRewardParams): AppliedReward {
	const level = rng.randint(CONSTANTS.leaderLevelMin, CONSTANTS.leaderLevelMax)
	const leaderClass = rng.choice(LEADER_CLASSES)
	const recruit = LEADERS.recruitReward({ state, empire: chain.empire, rng, class: leaderClass, level })
	return { result: { kind: "leader", detail: leaderClass, amount: level }, phrase: "leader", slots: { name: recruit.name, level: String(level), class: leaderClass } }
}

function story({ state, chain, spec, rng }: ApplyRewardParams): AppliedReward {
	if (spec.kind !== "story") throw new Error("not a story reward")
	const found = STORY_EFFECTS.apply({ state, empire: chain.empire, ops: spec.ops, where: { system: chain.system, body: chain.body }, rng })
	const detail = found.length === 0 ? "" : found.map((entry) => `${entry.amount === 1 ? "" : `${Math.round(entry.amount * 100) / 100} `}${TEXT.words(entry.detail)}`).join(", ")
	return {
		result: { kind: "story", detail, amount: found.length },
		phrase: found.length === 0 ? "nothing" : "story",
		slots: { found: detail },
	}
}

function applyKind(params: ApplyRewardParams): AppliedReward | null {
	const { spec } = params
	switch (spec.kind) {
		case "resources":
			return resources({ state: params.state, chain: params.chain, resource: spec.resource, level: params.level })
		case "tech":
			return tech(params)
		case "modifier":
			return modifier(params)
		case "deposit":
			return deposit(params)
		case "blocker":
			return blocker(params)
		case "ship":
			return ship(params)
		case "leader":
			return leader(params)
		case "story":
			return story(params)
		case "nothing":
			return { result: { kind: "nothing", detail: "", amount: 0 }, phrase: "nothing", slots: {} }
	}
}

function apply(params: ApplyRewardParams): AppliedReward {
	return applyKind(params) ?? fallback(params)
}

function value({ spec, level }: ValueParams): number {
	switch (spec.kind) {
		case "resources":
			return months(level)
		case "tech":
			return CONSTANTS.valueTechMonths * techShare(level)
		case "modifier":
			return spec.sign * ((CONSTANTS.modifierMin + CONSTANTS.modifierMax) / 2) * CONSTANTS.modifierYears * MONTHS_PER_YEAR
		case "deposit":
			return CONSTANTS.valueDepositMonths
		case "blocker":
			return CONSTANTS.valueBlockerMonths
		case "ship":
			return CONSTANTS.valueShipMonths
		case "leader":
			return CONSTANTS.valueLeaderMonths
		case "story":
		case "nothing":
			return 0
	}
}

export const EVENT_REWARDS = { months, techShare, apply, value }
