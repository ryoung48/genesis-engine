import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import type { GameState } from "@/model/starreach/state/types"

export type AiMeans = {
	leadersPerClass: Record<string, number>
	capPerClass: Record<string, number>
	idleLeadersPerEmpire: number
	fleetUpkeepShareMedian: number
	warshipsPerEmpire: number
	militaryFleetsPerEmpire: number
	commands: Record<string, number>
	rejected: Record<string, number>
}

const STEP_OF: Record<string, string> = {
	"recruit-leader": "2 society",
	"assign-leader": "2 society",
	"choose-leader-trait": "2 society",
	"build-outpost": "4 expansion",
	colonize: "4 expansion",
	"build-station": "4 expansion",
	"choose-research": "5 research",
	"merge-fleet": "6 military",
}
const CIVILIAN_SHIPS = ["survey", "construction", "colony"]

function stepOf(entry: GameState["log"][number]): string | undefined {
	if (entry.kind !== "build-ship") return STEP_OF[entry.kind]
	return CIVILIAN_SHIPS.includes(String(entry.command.ship)) ? "3 ships" : "6 military"
}

function tally(state: GameState, accepted: boolean): Record<string, number> {
	const counts: Record<string, number> = {}
	for (const entry of state.log) {
		const step = stepOf(entry)
		if (step !== undefined && entry.accepted === accepted) counts[step] = (counts[step] ?? 0) + 1
	}
	return counts
}

function upkeepShares(state: GameState): number[] {
	return state.stockpiles.map((stock) => {
		const upkeep = stock.shipUpkeep.energy * stock.navalUpkeepMult
		const income = stock.net.energy + upkeep
		return income > 0 ? upkeep / income : 0
	})
}

export function aiMeans(state: GameState): AiMeans {
	const empires = state.stockpiles.length
	const leadersPerClass: Record<string, number> = {}
	const capPerClass: Record<string, number> = {}
	let idle = 0
	for (let empire = 0; empire < empires; empire++) {
		for (const leaderClass of POOL.CLASSES) {
			leadersPerClass[leaderClass] = (leadersPerClass[leaderClass] ?? 0) + LEADERS.counted({ state, empire, class: leaderClass }) / empires
			capPerClass[leaderClass] = (capPerClass[leaderClass] ?? 0) + LEADERS.capOf({ state, empire, class: leaderClass }) / empires
		}
		idle += state.leaders[empire]!.roster.filter((leader) => !leader.isRuler && !leader.isHeir && leader.assignment.kind === "none").length
	}
	const shares = upkeepShares(state)
	const military = state.fleets.fleets.filter((fleet) => fleet.role === "military")
	return {
		leadersPerClass,
		capPerClass,
		idleLeadersPerEmpire: idle / empires,
		fleetUpkeepShareMedian: shares.sort((a, b) => a - b)[Math.floor(shares.length / 2)]!,
		warshipsPerEmpire: military.reduce((sum, fleet) => sum + fleet.ships.length, 0) / empires,
		militaryFleetsPerEmpire: military.length / empires,
		commands: tally(state, true),
		rejected: tally(state, false),
	}
}
