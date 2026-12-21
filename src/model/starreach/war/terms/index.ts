import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { CLAIMS } from "@/model/starreach/claims"
import { COLONY } from "@/model/starreach/colonies"
import { SECTORS } from "@/model/starreach/sectors"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECT_TERMS } from "@/model/starreach/diplomacy/subjects/terms"
import { COUNCIL } from "@/model/starreach/diplomacy/community/council"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import { THREAT_CONQUEST } from "@/model/starreach/diplomacy/threat/conquest"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { NOMAD_RAIDS } from "@/model/starreach/nomads/raids"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { POLICIES } from "@/model/starreach/politics/policies"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { TRANSFER } from "@/model/starreach/territory/transfer"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import { WAR_OCCUPATION } from "@/model/starreach/war/occupation"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { WAR_RELEASE } from "@/model/starreach/war/terms/release"
import type { WarSide } from "@/model/starreach/war/types"
import type { AnnexRef, ClaimantRef, GoalThreatRef, MoveRef, RealmRef, ReleaseSeizedRef, Stake, StakesRef, Target, TargetsRef, TermsRef, TermsTally, WinnerRef } from "@/model/starreach/war/terms/types"

const CONSTANTS = TABLES.war().constants[0]
const STANCE_GROUP = "diplomatic-stance"
const SUPREMACIST = "diplo-stance-supremacist"
const BELLIGERENT = "diplo-stance-belligerent"
const HUMILIATION_AUTHORITY = -25 // wg_humiliation_imperium on_accept add_imperial_authority (04_imperium_war_goals.txt:312)

function claimant({ state, system, members, occupier, claimless }: ClaimantRef): number | null {
	if (members.includes(occupier) && CLAIMS.has({ state, empire: occupier, system })) return occupier
	return members.find((empire) => CLAIMS.has({ state, empire, system })) ?? (claimless ? occupier : null)
}

function seized({ state, war, winner }: TargetsRef): Map<number, number> {
	const members = WAR_RECORDS.members({ war, side: winner })
	const losers = WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(winner) })
	const found = new Map<number, number>()
	for (const entry of state.territory.occupied) {
		if (members.includes(entry.occupier) && losers.includes(entry.owner)) found.set(entry.system, entry.occupier)
	}
	for (const colony of state.colonies) {
		if (members.includes(colony.occupier) && losers.includes(colony.empire)) found.set(colony.system, colony.occupier)
	}
	return found
}

function conquered({ state, war, winner }: TargetsRef): Target[] {
	const members = WAR_RECORDS.members({ war, side: winner })
	const targets: Target[] = []
	for (const [system, occupier] of seized({ state, war, winner })) {
		const to = claimant({ state, system, members, occupier, claimless: WAR_GOALS.claimless({ goal: WAR_RECORDS.goalOf({ war, side: winner }) }) })
		if (to !== null) targets.push({ system, to })
	}
	return targets
}

function destroyGarrison({ state, system, to }: MoveRef): void {
	const colonies = state.colonies.filter((colony) => colony.system === system)
	for (const colony of colonies) {
		ARMIES.release({ state, colony: colony.id })
		ROSTER.destroy({ state, armies: ARMIES.at({ state, colony: colony.id }).filter((army) => army.empire !== to) })
	}
}

function move({ state, system, to }: MoveRef): number {
	destroyGarrison({ state, system, to })
	const colonies = state.colonies.filter((colony) => colony.system === system).length
	OCCUPATION.clear({ state, system })
	TRANSFER.system({ state, system, to })
	for (const colony of state.colonies) if (colony.system === system) colony.occupier = COLONY.NO_OCCUPIER
	return colonies
}

function returnAll({ state, war }: Pick<TermsRef, "state" | "war">): number {
	const members = war.participants.map((entry) => entry.empire)
	let returned = 0
	for (const entry of [...state.territory.occupied]) {
		if (!members.includes(entry.occupier) || !members.includes(entry.owner)) continue
		WAR_OCCUPATION.liberate({ state, system: entry.system, occupier: entry.occupier })
		returned += 1
	}
	for (const colony of state.colonies) {
		if (members.includes(colony.occupier) && members.includes(colony.empire)) ARMIES.release({ state, colony: colony.id })
	}
	return returned
}

function subjugate({ state, war, winner }: WinnerRef): boolean {
	const overlord = WAR_RECORDS.leaderOf({ war, side: winner })
	const subject = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) })
	if (SUBJECT_RECORDS.of({ state, subject }) !== undefined) return false
	const preset = SUBJECT_TERMS.warPreset({ state, overlord, subject }) // M34
	if (preset === null) return false
	SUBJECTS.create({ state, overlord, subject, preset }).newly = SUBJECT_TERMS.newlyUntil({ day: state.day })
	return true
}

function humiliate({ state, war, winner }: WinnerRef): void {
	const stock = state.stockpiles[WAR_RECORDS.leaderOf({ war, side: winner })]!.resources
	stock.influence = Math.min(RESOURCE_STOCK.INFLUENCE_CAP, stock.influence + CONSTANTS.humiliationInfluence)
	const loser = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) })
	state.wars.humiliations = state.wars.humiliations.filter((entry) => entry.empire !== loser)
	state.wars.humiliations.push({ empire: loser, until: state.day + CONSTANTS.humiliatedDays })
	if (state.policies[loser]!.held[STANCE_GROUP] === SUPREMACIST) POLICIES.apply({ state, command: { kind: "set-policy", empire: loser, group: STANCE_GROUP, option: BELLIGERENT } }) // 00_war_goals.txt:1618-1625
}

function plunder({ state, war, winner }: WinnerRef): void {
	const raider = WAR_RECORDS.leaderOf({ war, side: winner })
	const victim = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) })
	const planets = state.colonies.filter((colony) => colony.empire === victim).length
	const constants = TABLES.actors().constants[0]
	const take = { energy: constants.plunderEnergy, minerals: constants.plunderMineralsPerPlanet * planets }
	for (const resource of ["energy", "minerals"] as const) {
		const paid = Math.min(take[resource], state.stockpiles[victim]!.resources[resource])
		state.stockpiles[victim]!.resources[resource] -= paid
		state.stockpiles[raider]!.resources[resource] += paid
	}
}

function release({ state, war, winner }: WinnerRef): boolean {
	if (winner === "defenders") return false
	SUBJECTS.release({ state, subject: war.attacker })
	return true
}

function reabsorb({ state, war, winner }: WinnerRef): number {
	const rebel = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) })
	const owner = WAR_RECORDS.leaderOf({ war, side: winner })
	if (SUBJECT_RECORDS.overlordOf({ state, subject: rebel }) !== SUBJECT_RECORDS.NO_OVERLORD) return 0
	let moved = 0
	state.galaxy.systemOwner.forEach((holder, system) => {
		if (holder === rebel) moved += move({ state, system, to: owner })
	})
	return moved
}

function restoreOutposts({ state, war }: Pick<TermsRef, "state" | "war">): void {
	const members = new Set(war.participants.map((entry) => entry.empire))
	for (const outpost of state.territory.outposts) {
		if (members.has(outpost.empire) && outpost.hp < WAR_OCCUPATION.RESTORED_HP) outpost.hp = WAR_OCCUPATION.RESTORED_HP
	}
}

function clearClaims({ state, war }: Pick<TermsRef, "state" | "war">): void {
	for (const attacker of WAR_RECORDS.members({ war, side: "attackers" })) {
		for (const defender of WAR_RECORDS.members({ war, side: "defenders" })) CLAIMS.clearBetween({ state, a: attacker, b: defender })
	}
}

function goalThreat({ state, war, winner }: GoalThreatRef): void {
	const sides = winner === null ? (["attackers", "defenders"] as const) : [winner]
	for (const side of sides) {
		const row = WAR_GOALS.row({ goal: WAR_RECORDS.goalOf({ war, side }) })
		const amount = winner === null ? row.threatOnStatusQuo : row.threatOnAccept
		if (amount > 0) THREAT.add({ state, holder: WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(side) }), source: WAR_RECORDS.leaderOf({ war, side }), amount })
	}
}

function stakesOf({ state, targets }: StakesRef): Stake[] {
	const groups = new Map<string, { victim: number; source: number; systems: number[] }>()
	for (const target of targets) {
		const victim = state.galaxy.systemOwner[target.system]!
		const key = `${victim}:${target.to}`
		const group = groups.get(key) ?? { victim, source: target.to, systems: [] }
		group.systems.push(target.system)
		groups.set(key, group)
	}
	return [...groups.values()].map(({ victim, source, systems }) => ({ victim, source, worth: THREAT_CONQUEST.worth({ state, victim, systems }) }))
}

function realmOf({ state, empire }: RealmRef): number[] {
	const systems: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) systems.push(system)
	})
	return systems
}

function gainingSides({ war, winner }: Pick<TermsRef, "war" | "winner">): WarSide[] {
	if (winner === null) return ["attackers", "defenders"] // WAROVERVIEW_STATUS_QUO_DESC: war goals are disregarded and both sides seize occupied claims
	const goal = WAR_RECORDS.goalOf({ war, side: winner })
	return goal === "conquest" || WAR_GOALS.claimless({ goal }) ? [winner] : []
}

function annex({ state, targets, multiplier, tally }: AnnexRef): void {
	const stakes = stakesOf({ state, targets })
	for (const target of targets) {
		const taken = move({ state, system: target.system, to: target.to })
		tally.coloniesTransferred += taken
		tally.systemsTransferred += 1
		SHROUD_OBJECTIVES.count({ state, empire: target.to, objective: "conquer-planet", amount: taken })
		SHROUD_OBJECTIVES.count({ state, empire: target.to, objective: "conquer-system", amount: 1 })
	}
	for (const stake of stakes) THREAT_CONQUEST.spread({ state, ...stake, multiplier })
}

function releaseSeized({ state, war, tally }: ReleaseSeizedRef): void {
	for (const side of ["attackers", "defenders"] as const) {
		const goal = WAR_RECORDS.goalOf({ war, side })
		if (!WAR_GOALS.row({ goal }).releaseOccupiedOnStatusQuo) continue
		const made = WAR_RELEASE.release({ state, lead: WAR_RECORDS.leaderOf({ war, side }), goal, systems: [...seized({ state, war, winner: side }).keys()] })
		tally.systemsTransferred += state.galaxy.systemOwner.filter((owner) => made.includes(owner)).length
		tally.coloniesTransferred += state.colonies.filter((colony) => made.includes(colony.empire)).length
	}
}

function apply({ state, war, winner }: TermsRef): TermsTally {
	const tally: TermsTally = { systemsTransferred: 0, systemsReturned: 0, coloniesTransferred: 0, subjugated: false, released: false }
	goalThreat({ state, war, winner })
	const gains = gainingSides({ war, winner }).map((side) => ({ targets: conquered({ state, war, winner: side }), multiplier: WAR_GOALS.row({ goal: WAR_RECORDS.goalOf({ war, side }) }).threatMultiplier }))
	for (const { targets, multiplier } of gains) annex({ state, targets, multiplier, tally })
	if (winner === null) releaseSeized({ state, war, tally })
	NOMAD_RAIDS.apply({ state, war, winner })
	if (winner !== null) {
		const goal = WAR_RECORDS.goalOf({ war, side: winner })
		const multiplier = WAR_GOALS.row({ goal }).threatMultiplier
		if (goal === "subjugation" || goal === "ae-domination" || goal === "bring-into-the-fold" || goal === "bring-into-the-fold-corporate") {
			const victim = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) })
			const source = WAR_RECORDS.leaderOf({ war, side: winner })
			const worth = THREAT_CONQUEST.worth({ state, victim, systems: realmOf({ state, empire: victim }) })
			tally.subjugated = subjugate({ state, war, winner })
			if (tally.subjugated && goal === "subjugation") THREAT_CONQUEST.spread({ state, victim, source, worth, multiplier })
		}
		if (goal === "humiliation" || goal === "imperial-rebuke" || goal === "humiliation-imperium" || goal === "fe-humiliation" || goal === "fe-cleanse-border-worlds") humiliate({ state, war, winner })
		if (goal === "humiliation-imperium") EMPEROR.addAuthority({ state, amount: HUMILIATION_AUTHORITY })
		if (goal === "seize-council-seat") COUNCIL.seize({ state, winner: WAR_RECORDS.leaderOf({ war, side: winner }), loser: WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(winner) }) })
		if (goal === "plunder-raid") plunder({ state, war, winner })
		if (goal === "independence") tally.released = release({ state, war, winner })
		if (goal === "overlordship" && war.attackerGoal === "independence") tally.coloniesTransferred += reabsorb({ state, war, winner })
	}
	if (tally.systemsTransferred > 0) SECTORS.rebuild({ state })
	tally.systemsReturned = returnAll({ state, war })
	restoreOutposts({ state, war })
	clearClaims({ state, war })
	return tally
}

export const WAR_TERMS = { apply }
