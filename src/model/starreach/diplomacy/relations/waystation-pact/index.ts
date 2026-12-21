import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { FEDERATION_PACTS } from "@/model/starreach/diplomacy/federations/pacts"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import type { EmpireRef, NeighboringRef, OpinionRef, PactPairRef } from "@/model/starreach/diplomacy/relations/waystation-pact/types"
import type { DiplomacyRejection } from "@/model/starreach/diplomacy/relations/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.diplomacy().constants[0]
const BASE = -35 // common/diplomatic_actions/00_actions.txt:1972 BASE_RELUCTANCE
const NEUTRAL_BONUS = 15 // 00_actions.txt:1976 opinion neutral up to good
const GOOD_BONUS = 50 // 00_actions.txt:1986
const EXCELLENT_BONUS = 75 // 00_actions.txt:1996
const HIGH_TRUST = 25 // 00_actions.txt:2003 trust value >= 25
const HIGH_TRUST_BONUS = 25
const AGREEMENTS_BONUS = 20 // 00_actions.txt:2016
const COMMUNITY_BONUS = 25 // 00_actions.txt:2029
const NEIGHBORING_BONUS = 25 // 00_actions.txt:2036
const COMMON_THREAT_BONUS = 25 // 00_actions.txt:2054
const RIVAL_PENALTY = -1000 // 00_actions.txt:2063
const POOR_PENALTY = -50 // 00_actions.txt:2069
const VOID_REAVERS_PENALTY = -150 // 00_actions.txt:2080
const TRUST_REQUIRED = 20 // 00_actions.txt:1860 requires_20_trust_or_good
const FAMILIAR_FACE_TRUST = 10 // 00_actions.txt:1869
const PROPOSE_BASE = 5 // 00_actions.txt:1850 should_ai_propose weight
const NEIGHBOR_FACTOR = 3 // 00_actions.txt:1862-1920 three x3 neighbouring-waystation modifiers
const BREAK_RIVAL = 100 // 00_actions.txt:2096 break when rivals
const BREAK_NO_EMBASSY = 50 // 00_actions.txt:2102 break without an embassy
const EXISTING_PACTS = ["commercial", "research", "nap", "defensive-pact", "guarantee"] as const
const MACHINE_TERMINATOR = "machine-terminator" // 00_actions.txt:1779-1807 actor and recipient terminator rules
const POMPOUS_PURISTS = "pompous-purists" // 00_actions.txt:1851-1865
const PURGE_CIVICS = ["fanatic-purifiers", "hive-devouring-swarm"] // 00_actions.txt:1674-1696 actor and recipient not purifiers or devouring swarm

function nomadic({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]?.nomadic === true
}

function level({ state, holder, target }: OpinionRef): "poor" | "below-neutral" | "neutral" | "good" | "excellent" {
	const opinion = OPINION.of({ state, holder, target })
	if (opinion >= CONSTANTS.opinionExcellent) return "excellent"
	if (opinion >= CONSTANTS.opinionGood) return "good"
	if (opinion > CONSTANTS.opinionPoor) return "neutral"
	return "poor"
}

function stationsNear({ state, holder, neighbor }: NeighboringRef): boolean {
	const { waystations } = state.actors.nomads
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return waystations.some((station) => {
		if (station.empire !== holder) return false
		for (let index = laneAdjOffset[station.system]!; index < laneAdjOffset[station.system + 1]!; index++) {
			const system = laneAdjList[index]!
			if (waystations.some((other) => other.empire === neighbor && other.system === system)) return true
		}
		return false
	})
}

function bordersOwner({ state, holder, neighbor }: NeighboringRef): boolean {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return state.actors.nomads.waystations.some((station) => {
		if (station.empire !== holder) return false
		for (let index = laneAdjOffset[station.system]!; index < laneAdjOffset[station.system + 1]!; index++) if (state.galaxy.systemOwner[laneAdjList[index]!] === neighbor) return true
		return false
	})
}

function stationsAround({ state, holder, owner }: { state: PactPairRef["state"]; holder: number; owner: number }): boolean {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return state.galaxy.systemOwner.some((who, system) => {
		if (who !== owner) return false
		for (let index = laneAdjOffset[system]!; index < laneAdjOffset[system + 1]!; index++) if (state.actors.nomads.waystations.some((station) => station.empire === holder && station.system === laneAdjList[index]!)) return true
		return false
	})
}

function purged({ state, actor, recipient }: PactPairRef): boolean {
	const bad = (empire: number) => state.governments[empire]!.civics.some((civic) => PURGE_CIVICS.includes(civic))
	return (bad(actor) || bad(recipient)) && state.species[actor]!.name !== state.species[recipient]!.name
}

function terminated({ state, actor, recipient }: PactPairRef): boolean {
	const machine = (empire: number) => ["machine", "robot"].includes(state.species[empire]!.archetype)
	const bad = (empire: number, other: number) => state.governments[empire]!.civics.includes(MACHINE_TERMINATOR) && state.species[empire]!.name !== state.species[other]!.name && !machine(other)
	return bad(actor, recipient) || bad(recipient, actor)
}

function khan({ state, actor, recipient }: PactPairRef): boolean {
	const { khan } = state.actors
	return khan.status !== "none" && (khan.record.empire === actor || khan.record.empire === recipient)
}

function pompous({ state, recipient }: Pick<PactPairRef, "state" | "recipient">): boolean {
	return state.governments[recipient]!.civics.includes(POMPOUS_PURISTS)
}

function trusted({ state, actor, recipient }: PactPairRef): boolean {
	if (level({ state, holder: actor, target: recipient }) === "good" || level({ state, holder: actor, target: recipient }) === "excellent") return true
	const trust = TRUST.of({ state, holder: recipient, target: actor })
	return trust >= TRUST_REQUIRED || (state.governments[actor]!.civics.includes("hive-familiar-face") && trust >= FAMILIAR_FACE_TRUST)
}

function free({ state, actor, recipient }: PactPairRef): boolean {
	return FEDERATION_PACTS.free({ state, a: actor, b: recipient, kind: "waystation" }) // has_free_waystation_pact_with (scripted_triggers/02_scripted_triggers_federations.txt:460)
}

function subjectBarred({ state, empire }: EmpireRef): boolean {
	if (!nomadic({ state, empire })) return false
	const record = SUBJECT_RECORDS.of({ state, subject: empire })
	return record !== undefined && SUBJECT_PRESETS.row({ preset: record.preset }).diplomacy === "none" // 00_actions.txt:1618-1646 subject_diplomacy = subject_can_not_do_diplomacy, whichever party is nomadic
}

function gate({ state, actor, recipient }: PactPairRef): DiplomacyRejection | null {
	if (!nomadic({ state, empire: actor }) && !nomadic({ state, empire: recipient })) return "not-nomadic"
	if (RELATIONS.atWar({ state, a: actor, b: recipient })) return "at-war"
	if (RELATIONS.holds({ state, kind: "waystation", from: actor, to: recipient }) || free({ state, actor, recipient })) return "already-held" // federation_automatic_waystation
	if (subjectBarred({ state, empire: actor }) || subjectBarred({ state, empire: recipient })) return "subject-no-diplomacy"
	if (nomadic({ state, empire: actor }) && nomadic({ state, empire: recipient }) && !stationsNear({ state, holder: actor, neighbor: recipient })) return "no-adjacent-waystations"
	if (purged({ state, actor, recipient }) || terminated({ state, actor, recipient }) || pompous({ state, recipient }) || khan({ state, actor, recipient })) return "civic-barred"
	if (state.governments[actor]!.civics.includes("inwards-perfection") || state.governments[recipient]!.civics.includes("inwards-perfection")) return "civic-barred"
	const embassy = RELATIONS.holds({ state, kind: "embassy", from: actor, to: recipient })
	if (!embassy && ENVOYS.modeOf({ state, empire: actor, target: recipient }) !== "improve") return "no-embassy"
	return trusted({ state, actor, recipient }) ? null : "opinion-too-low"
}

function score({ state, actor, recipient }: PactPairRef): number {
	let total = BASE
	const opinion = level({ state, holder: recipient, target: actor })
	if (opinion === "neutral") total += NEUTRAL_BONUS
	if (opinion === "good") total += GOOD_BONUS
	if (opinion === "excellent") total += EXCELLENT_BONUS
	if (opinion === "poor") total += POOR_PENALTY
	if (TRUST.of({ state, holder: actor, target: recipient }) >= HIGH_TRUST) total += HIGH_TRUST_BONUS
	if (EXISTING_PACTS.some((kind) => RELATIONS.holds({ state, kind, from: recipient, to: actor }))) total += AGREEMENTS_BONUS
	if (COMMUNITY.isMember({ state, empire: recipient }) && COMMUNITY.isMember({ state, empire: actor })) total += COMMUNITY_BONUS
	if (nomadic({ state, empire: actor }) && bordersOwner({ state, holder: actor, neighbor: recipient })) total += NEIGHBORING_BONUS
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== actor && other !== recipient && RELATIONS.atWar({ state, a: other, b: recipient }) && RELATIONS.atWar({ state, a: other, b: actor })) {
			total += COMMON_THREAT_BONUS
			break
		}
	}
	if (RELATIONS.holds({ state, kind: "rival", from: recipient, to: actor }) || RELATIONS.holds({ state, kind: "rival", from: actor, to: recipient })) total += RIVAL_PENALTY
	if (state.governments[recipient]!.civics.includes("void-reavers")) total += VOID_REAVERS_PENALTY
	return total
}

function breakWeight({ state, actor, partner }: { state: PactPairRef["state"]; actor: number; partner: number }): number {
	if (free({ state, actor, recipient: partner })) return 0 // a free federation pact cannot be broken bilaterally
	let total = 0
	if (RELATIONS.holds({ state, kind: "rival", from: actor, to: partner }) || RELATIONS.holds({ state, kind: "rival", from: partner, to: actor })) total += BREAK_RIVAL
	if (!RELATIONS.holds({ state, kind: "embassy", from: actor, to: partner })) total += BREAK_NO_EMBASSY
	return total
}

function proposeWeight({ state, actor, recipient }: PactPairRef): number {
	if (RELATIONS.holds({ state, kind: "rival", from: actor, to: recipient }) || RELATIONS.holds({ state, kind: "rival", from: recipient, to: actor }) || !RELATIONS.holds({ state, kind: "embassy", from: actor, to: recipient })) return 0
	let weight = PROPOSE_BASE
	const actorNomad = nomadic({ state, empire: actor })
	const recipientNomad = nomadic({ state, empire: recipient })
	if (recipientNomad && bordersOwner({ state, holder: recipient, neighbor: actor })) weight *= NEIGHBOR_FACTOR
	if (!actorNomad && recipientNomad && stationsAround({ state, holder: recipient, owner: actor })) weight *= NEIGHBOR_FACTOR
	if (actorNomad && recipientNomad && stationsNear({ state, holder: actor, neighbor: recipient })) weight *= NEIGHBOR_FACTOR
	const opinion = level({ state, holder: actor, target: recipient })
	if (opinion === "good" || opinion === "excellent") weight *= 2
	if (opinion === "poor") weight *= 0.1
	if (state.governments[actor]!.civics.includes("void-reavers")) weight *= 0.1
	return weight
}

export const WAYSTATION_PACT = { gate, score, proposeWeight, breakWeight }
