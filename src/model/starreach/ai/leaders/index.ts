import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import type { EmpireStepParams, PostParams, RecruitParams, SectorPopsParams } from "@/model/starreach/ai/leaders/types"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { Leader } from "@/model/starreach/leaders/types"
import { COUNCIL } from "@/model/starreach/politics/council"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const UPKEEP_PER_LEVEL = TABLES.leaderClasses().constants[0].leaderUpkeepPerLevel
const AI_LEVEL_LOOKAHEAD = 1
const GOVERNOR_CLASSES = ["official", "scientist", "commander"] as const

function pickTraits({ state, empire }: EmpireStepParams): void {
	for (const leader of state.leaders[empire]!.roster) {
		if (leader.offer.length === 0) continue
		COMMANDS.apply({ state, command: { kind: "choose-leader-trait", empire, leader: leader.id, trait: leader.offer[0]! } })
	}
}

function postTaken({ state, empire, target }: PostParams): boolean {
	const key = LEADERS.targetKey({ target })
	return state.leaders[empire]!.roster.some((leader) => LEADERS.targetKey({ target: leader.assignment }) === key)
}

function openPosts({ state, empire, class: leaderClass }: RecruitParams): number {
	if (leaderClass === "official") {
		return state.sectors.list.filter((sector) => sector.empire === empire && !postTaken({ state, empire, target: { kind: "sector", id: sector.id } })).length
	}
	const role = leaderClass === "scientist" ? "survey" : "military"
	return FLEETS.ofRole({ state, empire, role }).filter((fleet) => !postTaken({ state, empire, target: { kind: "fleet", id: fleet.id } })).length
}

function seatOpen({ state, empire, class: leaderClass }: RecruitParams): boolean {
	const spare = state.leaders[empire]!.roster.some((leader) => leader.class === leaderClass && !leader.isRuler && !leader.isHeir && leader.council === "")
	return !spare && COUNCIL.seats({ state, empire }).some((row) => row.classes.includes(leaderClass) && COUNCIL.holder({ state, empire, position: row.id }) === undefined)
}

function wanted({ state, empire, class: leaderClass }: RecruitParams): boolean {
	const ref = { state, empire, class: leaderClass }
	if (LEADERS.counted(ref) >= LEADERS.capOf(ref)) return false
	return idle(ref).length < openPosts(ref) || seatOpen(ref)
}

function recruit({ state, empire, class: leaderClass }: RecruitParams): void {
	const cost = { unity: PROGRESSION.cost({ level: 1 }) }
	const stock = state.stockpiles[empire]!
	const payers = state.leaders[empire]!.roster.filter((leader) => !leader.isHeir).length
	const perLeader = UPKEEP_PER_LEVEL * (1 + AI_LEVEL_LOOKAHEAD)
	let headroom = stock.net.unity - UPKEEP_PER_LEVEL * AI_LEVEL_LOOKAHEAD * payers
	while (
		AI_BUDGET.affords({ state, empire, category: "leaders", cost }) &&
		stock.resources.unity >= cost.unity &&
		headroom >= perLeader &&
		wanted({ state, empire, class: leaderClass })
	) {
		const result = AI_BUDGET.apply({ state, category: "leaders", command: { kind: "recruit-leader", empire, class: leaderClass, candidateIndex: 0 } })
		if (!result.accepted) return
		headroom -= perLeader
	}
}

function idle({ state, empire, class: leaderClass }: RecruitParams): Leader[] {
	return state.leaders[empire]!.roster.filter((leader) => leader.class === leaderClass && !leader.isRuler && !leader.isHeir && !leader.isNode && leader.assignment.kind === "none")
}

function assign({ state, empire }: EmpireStepParams): void {
	for(const fleet of FLEETS.ofRole({state,empire,role:"survey"})){
		if (postTaken({ state, empire, target: { kind: "fleet", id: fleet.id } })) continue
		let scientist=idle({state,empire,class:"scientist"})[0]
		if(!scientist && state.stockpiles[empire]!.net.unity>=UPKEEP_PER_LEVEL && wanted({ state, empire, class: "scientist" })){
			AI_BUDGET.apply({state,category:"leaders",command:{kind:"recruit-leader",empire,class:"scientist",candidateIndex:0}})
			scientist=idle({state,empire,class:"scientist"})[0]
		}
		if(scientist) COMMANDS.apply({state,command:{kind:"assign-leader",empire,leader:scientist.id,target:{kind:"fleet",id:fleet.id}}})
	}
	for (const leader of idle({ state, empire, class: "commander" })) {
		const fleets = FLEETS.ofRole({ state, empire, role: "military" })
			.filter((fleet) => !postTaken({ state, empire, target: { kind: "fleet", id: fleet.id } }))
			.sort((a, b) => FLEET_POWER.of({ state, fleet: b }) - FLEET_POWER.of({ state, fleet: a }) || a.id - b.id)
		if (fleets[0] !== undefined) COMMANDS.apply({ state, command: { kind: "assign-leader", empire, leader: leader.id, target: { kind: "fleet", id: fleets[0].id } } })
	}
	for (const leader of GOVERNOR_CLASSES.flatMap((leaderClass) => idle({ state, empire, class: leaderClass }))) {
		const sectors = state.sectors.list
			.filter((sector) => sector.empire === empire && !postTaken({ state, empire, target: { kind: "sector", id: sector.id } }))
			.map((sector) => ({ sector, pops: sectorPops({ state, sector }) }))
			.sort((a, b) => b.pops - a.pops || a.sector.id - b.sector.id)
		if (sectors[0] !== undefined) COMMANDS.apply({ state, command: { kind: "assign-leader", empire, leader: leader.id, target: { kind: "sector", id: sectors[0].sector.id } } })
	}
}

function sectorPops({ state, sector }: SectorPopsParams): number {
	let pops = 0
	for (const colony of state.colonies) {
		if (colony.empire === sector.empire && state.sectors.systemSector[colony.system] === sector.id) pops += COLONY.totalPops({ groups: colony.groups })
	}
	return pops
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.leaders.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		pickTraits({ state, empire })
		for (const leaderClass of POOL.CLASSES) recruit({ state, empire, class: leaderClass })
		assign({ state, empire })
	}
}

export const AI_LEADERS = { step }
