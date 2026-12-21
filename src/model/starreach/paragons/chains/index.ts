import { FLAGS } from "@/model/starreach/flags"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { Leader } from "@/model/starreach/leaders/types"
import { LEADERS } from "@/model/starreach/leaders"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ApplyParams, LegendLeaderParams, LegendOpParams } from "@/model/starreach/paragons/chains/types"
import { RECRUIT } from "@/model/starreach/paragons/recruit"
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { LeaderClassId } from "@/model/starreach/tables/types"

const TABLE = TABLES.paragons()
const LEGENDS = new Map(TABLE.legends.map((row) => [row.id, row]))
const TRAITS = new Map(TABLES.leaderTraits().traits.map((row) => [row.id, row]))
const RULER = "ruler"
const NO_TARGET = -1
const LEGENDARY = "legendary"

function leaderOf({ state, empire, legend }: LegendLeaderParams): Leader | undefined {
	const roster = state.leaders[empire]?.roster
	if (roster === undefined) return undefined
	if (legend === RULER) return roster.find((leader) => leader.isRuler)
	const held = state.paragons.legends.find((entry) => entry.empire === empire && entry.id === legend)
	return held === undefined ? undefined : roster.find((leader) => leader.id === held.leader)
}

function traitsOf({ state, empire, legend }: LegendLeaderParams): string[] {
	return leaderOf({ state, empire, legend })?.traits ?? []
}

function trait({ state, empire, op }: LegendOpParams<"legend-trait">): void {
	const leader = leaderOf({ state, empire, legend: op.legend })
	if (leader === undefined) return
	if (op.add) {
		if (TRAITS.has(op.trait) && !leader.traits.includes(op.trait)) leader.traits = [...leader.traits, op.trait]
	} else leader.traits = leader.traits.filter((entry) => entry !== op.trait)
	MODIFIERS.invalidate()
}

function clean({ state, empire, op }: LegendOpParams<"legend-clean">): void {
	const leader = leaderOf({ state, empire, legend: op.legend })
	if (leader === undefined) return
	leader.traits = leader.traits.filter((id) => TRAITS.get(id)?.tier !== "negative")
	MODIFIERS.invalidate()
}

function experience({ state, empire, op, rng }: LegendOpParams<"legend-xp">): void {
	const leader = leaderOf({ state, empire, legend: op.legend })
	if (leader === undefined) return
	PROGRESSION.award({ state, empire, leader, amount: op.amount, choices: PROGRESSION.choices({ state, empire }), rng })
	MODIFIERS.invalidate()
}

function hire({ state, empire, op }: LegendOpParams<"legend-hire">): void {
	const row = LEGENDS.get(op.legend)
	if (row === undefined || leaderOf({ state, empire, legend: op.legend }) !== undefined || state.leaders[empire] === undefined) return
	RECRUIT.hire({ state, empire, preset: { id: row.id, name: row.name, class: row.class, level: row.level, ethic: row.ethic, age: row.age, traits: row.traits, immortal: row.immortal, tier: LEGENDARY, pendingNegative: 0 } })
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function release({ state, empire, op }: LegendOpParams<"legend-release">): void {
	const leader = leaderOf({ state, empire, legend: op.legend })
	if (leader === undefined) return
	state.leaders[empire]!.roster = state.leaders[empire]!.roster.filter((entry) => entry.id !== leader.id)
	state.paragons.legends = state.paragons.legends.filter((entry) => !(entry.empire === empire && entry.leader === leader.id))
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function grant({ state, empire, op, rng }: LegendOpParams<"leader-grant">): void {
	if (state.leaders[empire] === undefined) return
	const candidate = POOL.draw({ state, empire, class: op.class as LeaderClassId, rng })
	candidate.traits = [...candidate.traits, ...op.traits.filter((id) => TRAITS.has(id) && !candidate.traits.includes(id))]
	const leader = POOL.enlist({ state, empire, candidate, isHeir: false })
	leader.level = Math.max(leader.level, op.level)
	leader.xp = Math.max(leader.xp, PROGRESSION.XP_THRESHOLDS[op.level - 2] ?? 0)
	LEADERS.refreshUpkeep({ state, empire })
	MODIFIERS.invalidate()
}

function upgrade({ state, empire, op }: LegendOpParams<"relic-upgrade">): void {
	const step = op.steps.find((entry) => RELIC_HOLDINGS.holds({ state, empire, relic: entry.from }))
	if (step === undefined) return
	RELIC_HOLDINGS.drop({ state, empire, relic: step.from })
	if (step.to !== "") RELIC_HOLDINGS.give({ state, empire, relic: step.to })
}

function apply({ state, empire, op, rng }: ApplyParams): boolean {
	switch (op.op) {
		case "legend-trait":
			trait({ state, empire, op, rng })
			return true
		case "legend-clean":
			clean({ state, empire, op, rng })
			return true
		case "legend-xp":
			experience({ state, empire, op, rng })
			return true
		case "legend-hire":
			hire({ state, empire, op, rng })
			return true
		case "legend-release":
			release({ state, empire, op, rng })
			return true
		case "leader-grant":
			grant({ state, empire, op, rng })
			return true
		case "leader-grant-traits":
			return true
		case "relic-drop":
			RELIC_HOLDINGS.drop({ state, empire, relic: op.relic })
			return true
		case "relic-upgrade":
			upgrade({ state, empire, op, rng })
			return true
		case "flag-add":
			FLAGS.add({ state, empire, flag: op.flag, amount: op.amount })
			return true
		case "situation":
			SITUATION.start({ state, type: op.type, empire, target: NO_TARGET })
			return true
		default:
			return false
	}
}

export const LEGEND_OPS = { apply, traitsOf }
