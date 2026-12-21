import { DERIVE } from "@/model/history/sim/engine/derive"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { VASSALAGE } from "@/model/history/sim/engine/events/diplomacy/vassalage"
import { JOURNAL } from "@/model/history/sim/engine/journal"
import type {
	CallParams,
	CandidateSideParams,
	EligibleParams,
	MembersParams,
	NationParams,
	ReadyParams,
	SideParams,
	WarParams,
	WarSide,
} from "@/model/history/sim/engine/military/coalition/types"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"

function available({ state, nation }: NationParams): number {
	return state.armyCurrent[nation]
}

function cashAfterUpkeep({ state, nation }: NationParams): number {
	const accrued = RECRUITMENT.accrued({ state, nation })
	return state.treasuryCurrent[nation] - accrued.army - accrued.naval
}

function exhausted({ state, nation }: NationParams): boolean {
	const target = RECRUITMENT.realmTargets({ state, nation })
	const strength = available({ state, nation })
	return (
		strength <= 0 ||
		target.army <= 0 ||
		strength < 0.15 * target.army ||
		cashAfterUpkeep({ state, nation }) <
			-0.5 * Math.max(0, ECONOMY.surplus({ state, p: nation }))
	)
}

function candidates({
	state,
	leader,
	target,
	side,
	war,
}: CandidateSideParams): number[] {
	const ordinary = STATE.getWarAllies({
		state,
		nation: leader,
		target,
		type: side === "attacker" ? "offensive" : "defensive",
	})
	const rebels = war ? STATE.warSides({ war }).rebels : -1
	return [
		...new Set([...ordinary, ...(war && leader === rebels ? war.backers : [])]),
	].sort((a, b) => a - b)
}

function answersCall({
	state,
	nation,
	leader,
	target,
	side,
	war,
}: CallParams): boolean {
	if (
		nation === leader ||
		nation === target ||
		!STATE.isSovereign({ state, p: nation })
	)
		return false
	if (
		war?.backers.includes(nation) &&
		leader !== STATE.warSides({ war }).rebels
	)
		return false
	if (!war?.backers.includes(nation)) {
		const tie = STATE.getRelation({ state, a: leader, b: nation })
		const disposition = STATE.getDisposition({ state, a: leader, b: nation })
		if (
			tie === STATE.rel.ALLY &&
			(disposition === STATE.disp.RIVAL ||
				disposition === STATE.disp.SUSPICIOUS)
		)
			return false
		if (
			tie === STATE.rel.VASSAL &&
			!VASSALAGE.answers({
				state,
				overlord: leader,
				vassal: nation,
				attacking: side === "attacker",
			})
		)
			return false
	}
	return true
}

function ready({ state, nation, war, exhaustion }: ReadyParams): boolean {
	let depleted = exhaustion.get(nation)
	if (depleted === undefined) {
		depleted = exhausted({ state, nation })
		exhaustion.set(nation, depleted)
	}
	if (depleted) return false
	return !!war?.participants[nation] || cashAfterUpkeep({ state, nation }) >= 0
}

function eligible(params: EligibleParams): boolean {
	return answersCall(params) && ready(params)
}

function previewSide(params: CandidateSideParams): number[] {
	const exhaustion = new Map<number, boolean>()
	return candidates(params).filter((nation) =>
		eligible({ ...params, nation, exhaustion }),
	)
}

function sideMembers({ war, side }: SideParams): number[] {
	const lead = side === "attacker" ? war.attacker : war.defender
	return Object.keys(war.participants)
		.map(Number)
		.filter((nation) => war.participants[nation] === side)
		.sort((a, b) => (a === lead ? -1 : b === lead ? 1 : a - b))
}

function setMembers({ state, war, members }: MembersParams): void {
	const before = war.participants
	for (const nation of Object.keys(before).map(Number)) {
		if (members[nation]) continue
		const wars = (state.warsByMember.get(nation) ?? []).filter(
			(idx) => idx !== war.idx,
		)
		if (wars.length > 0) state.warsByMember.set(nation, wars)
		else {
			state.warsByMember.delete(nation)
			RECRUITMENT.leaveWar({ state, nation })
		}
		delete war.entry[nation]
	}
	for (const nation of Object.keys(members).map(Number)) {
		if (before[nation]) continue
		const wars = state.warsByMember.get(nation) ?? []
		if (wars.length === 0) RECRUITMENT.enterWar({ state, nation })
		state.warsByMember.set(
			nation,
			[...wars, war.idx].sort((a, b) => a - b),
		)
		war.entry[nation] = available({ state, nation })
	}
	war.participants = members
	war.allies = new Set(
		Object.keys(members)
			.map(Number)
			.filter((nation) => nation !== war.attacker && nation !== war.defender),
	)
}

function log({ state, war }: WarParams): void {
	JOURNAL.coalition({
		state,
		warId: war.idx,
		goal: war.goal,
		attackers: sideMembers({ war, side: "attacker" }),
		defenders: sideMembers({ war, side: "defender" }),
	})
}

function refresh({ state, war }: WarParams): void {
	if (war.endTime !== undefined) return
	DERIVE.ensureHierarchyClean(state)
	const exhaustion = new Map<number, boolean>()
	const current = Object.keys(war.participants).map(Number)
	const calls: Record<WarSide, number[]> = { attacker: [], defender: [] }
	const refusals: number[] = []
	for (const side of ["attacker", "defender"] as const) {
		const leader = side === "attacker" ? war.attacker : war.defender
		const target = side === "attacker" ? war.defender : war.attacker
		if (STATE.isSovereign({ state, p: leader })) calls[side].push(leader)
		for (const nation of candidates({ state, leader, target, side, war })) {
			if (
				answersCall({ state, nation, leader, target, side, war }) &&
				ready({ state, nation, war, exhaustion })
			)
				calls[side].push(nation)
			else if (!refusals.includes(nation)) refusals.push(nation)
		}
	}
	let membership = war.participants
	const called = [
		...calls.attacker,
		...calls.defender.filter((nation) => !calls.attacker.includes(nation)),
	]
	for (const nation of called) {
		let side: WarSide | undefined = war.participants[nation]
		if (nation === war.attacker) side = "attacker"
		else if (nation === war.defender) side = "defender"
		else if (war.backers.includes(nation))
			side =
				STATE.warSides({ war }).rebels === war.attacker
					? "attacker"
					: "defender"
		else if (
			!calls.attacker.includes(nation) ||
			!calls.defender.includes(nation)
		)
			side = calls.attacker.includes(nation) ? "attacker" : "defender"
		if (war.participants[nation] === side) continue
		if (membership === war.participants) membership = { ...war.participants }
		if (side) membership[nation] = side
		else delete membership[nation]
	}
	for (const nation of current) {
		if (calls.attacker.includes(nation) || calls.defender.includes(nation))
			continue
		if (membership === war.participants) membership = { ...war.participants }
		delete membership[nation]
	}
	const updated = membership !== war.participants
	if (updated) setMembers({ state, war, members: membership })
	let refusalsChanged = refusals.length !== war.refusedCalls.size
	for (const nation of refusals)
		if (!war.refusedCalls.has(nation)) {
			refusalsChanged = true
			state.events.push({
				tag: "call refused",
				time: state.time,
				data: { war: war.idx, nation, leader: war.attacker },
			})
		}
	if (refusalsChanged) war.refusedCalls = new Set(refusals)
	if (updated) log({ state, war })
}

function drop({ state, nation }: NationParams): void {
	for (const idx of state.warsByMember.get(nation) ?? []) {
		const war = state.wars[idx]
		const members = { ...war.participants }
		delete members[nation]
		setMembers({ state, war, members })
		log({ state, war })
	}
}

function close({ state, war }: WarParams): void {
	const allies = war.allies
	setMembers({ state, war, members: {} })
	war.allies = allies
}

export const COALITION = {
	available,
	exhausted,
	previewSide,
	sideMembers,
	refresh,
	drop,
	close,
}
