import { COLONY } from "@/model/starreach/colonies"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_TERMS } from "@/model/starreach/diplomacy/subjects/terms"
import { BREAKAWAY } from "@/model/starreach/revolts/breakaway"
import type { WarGoalKind } from "@/model/starreach/tables/types"
import type { ReleaseParams, SeatParams, SettleParams } from "@/model/starreach/war/terms/release/types"

const SUBJECT_GOALS: readonly WarGoalKind[] = ["subjugation", "bring-into-the-fold", "bring-into-the-fold-corporate"] // set_subject_of in on_status_quo: 00_war_goals.txt:871, 03_nemesis_war_goals.txt:127 and 319

function seatFirst({ state, victim, systems }: SeatParams): number[] {
	const seats = state.colonies
		.filter((colony) => colony.empire === victim && systems.includes(colony.system))
		.sort((a, b) => COLONY.totalPops({ groups: b.groups }) - COLONY.totalPops({ groups: a.groups }) || a.id - b.id)
	if (seats.length === 0) return []
	const seat = seats[0]!.system
	return [seat, ...systems.filter((system) => system !== seat)]
}

function settle({ state, lead, goal, empire }: SettleParams): void {
	if (SUBJECT_GOALS.includes(goal)) {
		const preset = SUBJECT_TERMS.warPreset({ state, overlord: lead, subject: empire })
		if (preset !== null) SUBJECTS.create({ state, overlord: lead, subject: empire, preset }).newly = SUBJECT_TERMS.newlyUntil({ day: state.day })
	}
	if (goal === "imperial-crusade" && state.community.formed) MEMBERSHIP.admit({ state, empire }) // 04_imperium_war_goals.txt:32 add_to_galactic_community
}

function release({ state, lead, goal, systems }: ReleaseParams): number[] {
	const victims = [...new Set(systems.map((system) => state.galaxy.systemOwner[system]!))].sort((a, b) => a - b)
	const made: number[] = []
	for (const victim of victims) {
		const held = seatFirst({ state, victim, systems: systems.filter((system) => state.galaxy.systemOwner[system] === victim).sort((a, b) => a - b) })
		if (held.length === 0) continue
		const founder = BREAKAWAY.majoritySpecies({ state, colonies: state.colonies.filter((colony) => held.includes(colony.system)) })
		const empire = BREAKAWAY.create({ state, from: victim, systems: held, founder, rule: "split" })
		RELATIONS.meet({ state, a: empire, b: lead })
		settle({ state, lead, goal, empire })
		made.push(empire)
	}
	return made
}

export const WAR_RELEASE = { release }
