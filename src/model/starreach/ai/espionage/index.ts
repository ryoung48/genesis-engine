import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireRef, TargetRef } from "@/model/starreach/ai/espionage/types"
import { REBELLION } from "@/model/starreach/diplomacy/community/emperor/rebellion"
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { COMMANDS } from "@/model/starreach/commands"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import { OPERATIONS } from "@/model/starreach/espionage/operations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { OperationRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const OPERATION_ROWS = TABLES.espionage().operations
const WAR_ONLY = new Set(["sabotage-starbase"])
const SPARK = "spark-rebellion"
const PROCURE = "procure-dna" // M36
const PLAYER_ONLY = new Set(["weaken-galactic-empire", "target-seditionists"]) // common/ai_espionage/operations/00_base_policies.txt and spynetworks/00_base_strategies.txt name no policy for them
const INFLUENCE_RESERVE_FACTOR = 2
const MIN_ROLL_CHANCE = 0.2

function targets({ state, empire }: EmpireRef): number[] {
	const found = new Set<number>(RELATIONS.rivalsOf({ state, empire }))
	for (let other = 0; other < state.galaxy.homes.length; other++) if (other !== empire && RELATIONS.atWar({ state, a: empire, b: other })) found.add(other)
	for (const network of state.espionage.networks) if (network.empire === empire) found.add(network.target)
	return [...found].filter((other) => !state.wars.eliminated.includes(other) && RELATIONS.hasContact({ state, a: empire, b: other })).sort((a, b) => a - b)
}

function options({ state, empire, target }: TargetRef): OperationRow[] {
	const network = SPY_NETWORKS.networkOf({ state, empire, target })!
	const stock = state.stockpiles[empire]!.resources
	const war = RELATIONS.atWar({ state, a: empire, b: target })
	return OPERATION_ROWS.filter(
		(row) => (war || !WAR_ONLY.has(row.id)) && !PLAYER_ONLY.has(row.id) && (row.id !== SPARK || REBELLION.sparkAllowed({ state, empire, target })) && (row.id !== PROCURE || EVOPRED.procureAllowed({ state, empire, target })) && network.level - network.reserved >= row.spyPower && stock.influence >= row.influence * INFLUENCE_RESERVE_FACTOR && stock.energy >= row.energy && AI_BUDGET.affords({ state, empire, category: "operations", cost: { influence: row.influence } }),
	)
}

function act({ state, empire, target }: TargetRef): void {
	if (SPY_NETWORKS.networkOf({ state, empire, target }) === undefined) {
		if (ENVOYS.free({ state, empire }) < 1) return
		COMMANDS.apply({ state, command: { kind: "build-spy-network", empire, target } })
		return
	}
	if (OPERATIONS.runningFor({ state, empire, target }) !== undefined) return
	if (SPY_NETWORKS.rollChance({ state, empire, target }) < MIN_ROLL_CHANCE) return
	const choices = options({ state, empire, target })
	if (choices.length === 0) return
	const row = STATE.rng({ state }).choice(choices)
	AI_BUDGET.apply({ state, category: "operations", command: { kind: "start-operation", empire, target, operation: row.id } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		if (state.wars.eliminated.includes(empire)) continue
		for (const target of targets({ state, empire })) act({ state, empire, target })
	}
}

export const AI_ESPIONAGE = { step }
