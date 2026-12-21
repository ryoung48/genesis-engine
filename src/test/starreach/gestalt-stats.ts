import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { WarGoalKind } from "@/model/starreach/tables/types"

export type KindMeans = {
	empires: number
	alive: number
	colonies: number
	pops: number
	stability: number
	warsDeclared: number
	totalWarsDeclared: number
}

export type GestaltMeans = Record<"hive" | "machine" | "totalWar" | "regular", KindMeans>

const TOTAL_WAR_GOALS: ReadonlySet<WarGoalKind> = new Set(TABLES.war().warGoals.filter((row) => row.totalWar).map((row) => row.id))

function groupOf({ state, empire }: { state: GameState; empire: number }): keyof GestaltMeans {
	if (RELATIONS.genocidal({ state, empire })) return "totalWar"
	const { kind } = state.empireTypes[empire]!
	return kind === "hive" || kind === "machine" ? kind : "regular"
}

export function gestaltMeans(state: GameState): GestaltMeans {
	const empty = (): KindMeans => ({ empires: 0, alive: 0, colonies: 0, pops: 0, stability: 0, warsDeclared: 0, totalWarsDeclared: 0 })
	const means: GestaltMeans = { hive: empty(), machine: empty(), totalWar: empty(), regular: empty() }
	const wars = [...state.wars.records, ...state.wars.active]
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const row = means[groupOf({ state, empire })]
		const colonies = state.colonies.filter((colony) => colony.empire === empire)
		row.empires += 1
		row.alive += colonies.length > 0 && !state.wars.eliminated.includes(empire) ? 1 : 0
		row.colonies += colonies.length
		row.pops += colonies.reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
		row.stability += colonies.reduce((sum, colony) => sum + colony.stability.value, 0)
		const declared = wars.filter((war) => war.attacker === empire)
		row.warsDeclared += declared.length
		row.totalWarsDeclared += declared.filter((war) => TOTAL_WAR_GOALS.has(war.attackerGoal)).length
	}
	for (const row of Object.values(means)) row.stability = row.colonies === 0 ? 0 : row.stability / row.colonies
	return means
}
