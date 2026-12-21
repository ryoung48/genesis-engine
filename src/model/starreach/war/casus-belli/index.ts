import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CLAIMS } from "@/model/starreach/claims"
import { CONDITIONS } from "@/model/starreach/conditions"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import type { CivicRef, EmpireRef, PredicateRef, TargetsRef, TotalWarRef, ValidateRef, Validity } from "@/model/starreach/war/casus-belli/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { FLAGS } from "@/model/starreach/flags"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { NOMAD_RAIDS } from "@/model/starreach/nomads/raids"
import { TABLES } from "@/model/starreach/tables"
import type { WarGoalKind } from "@/model/starreach/tables/types"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const CASUS = new Map(TABLES.war().casusBelli.map((row) => [row.id, row]))
const TOTAL_WAR_GOALS = TABLES.war().warGoals.filter((row) => WAR_GOALS.claimless({ goal: row.id })).map((row) => row.id)
const PAX_GALACTICA = "emperor-pax-galactica"
const EMPEROR_NONE = -1
const PEACEFUL_PACTS = ["nap", "defensive-pact"] as const
const SUBJUGATION_PRESETS = ["protectorate", "vassal", "subsidiary"] as const // M34 corporate overlords subjugate through the subsidiary preset

function claimTargets({ state, attacker, defender }: TargetsRef): number[] {
	return CLAIMS.held({ state, empire: attacker }).filter((claim) => claim.owner === defender).map((claim) => claim.system)
}

function subjugable({ state, attacker, defender }: TargetsRef): boolean {
	return SUBJUGATION_PRESETS.some((preset) => SUBJECT_PRESETS.eligible({ state, overlord: attacker, subject: defender, preset }))
}

function civicHeld({ state, attacker, goal }: CivicRef): boolean {
	const civics = CASUS.get(WAR_GOALS.row({ goal }).casusBelli)!.civics
	return state.governments[attacker]!.civics.some((civic) => civics.includes(civic))
}

function casusHeld({ state, attacker, goal }: CivicRef): boolean {
	return CONDITIONS.evaluate({ predicate: CASUS.get(WAR_GOALS.row({ goal }).casusBelli)!.potential, context: OFFERS.context({ state, empire: attacker }) })
}

function holds({ state, empire, predicate }: PredicateRef): boolean {
	return predicate.op === "const" ? predicate.value : CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire }) })
}

function casusFits({ state, attacker, defender, goal }: ValidateRef): boolean {
	const casus = CASUS.get(WAR_GOALS.row({ goal }).casusBelli)!
	return holds({ state, empire: attacker, predicate: casus.potential }) && holds({ state, empire: defender, predicate: casus.valid })
}

function crisisDeclared({ state, empire }: EmpireRef): boolean {
	return FLAGS.value({ state, empire, flag: "declared_crisis" }) > 0 || state.crisisPaths.records.some((record) => record.empire === empire && record.path === "hyperthermia" && record.declared) // M51b declared_crisis: the community's declare-crisis resolution (01_resolutions_nemesis.txt:60)
}

function claimedAll({ state, attacker, defender }: TargetsRef): boolean {
	return state.colonies.every((colony) => colony.empire !== defender || CLAIMS.has({ state, empire: attacker, system: colony.system })) // has_claimed_all_systems (03_nemesis_war_goals.txt:13-23)
}

function gated({ state, attacker, defender, goal }: ValidateRef): Validity {
	const row = WAR_GOALS.row({ goal })
	const { emperor, members } = state.community
	if (row.totalWarBlocked && totalWarGoal({ state, empire: attacker }) !== undefined) return "potential"
	if (!holds({ state, empire: attacker, predicate: row.potential }) || !holds({ state, empire: defender, predicate: row.target })) return "potential"
	if (row.againstCustodian && OFFICES.isCustodian({ state, empire: defender })) return "against-custodian"
	if (row.againstDeclared && crisisDeclared({ state, empire: defender })) return "against-declared-crisis"
	if (row.protectsMembers && emperor.empire !== EMPEROR_NONE && !members.includes(attacker) && members.includes(defender)) return "protected-member"
	if (row.claimsAll && !claimedAll({ state, attacker, defender })) return "claims-missing"
	return null
}

function colossusHeld({ state, attacker }: Pick<TargetsRef, "state" | "attacker">): boolean { // M32
	return state.policies[attacker]!.flags.includes("unrestricted-wars") && state.fleets.fleets.some((fleet) => fleet.empire === attacker && fleet.ships.some((ship) => ship.kind === "colossus"))
}

function totalWarGoal({ state, empire }: TotalWarRef): WarGoalKind | undefined {
	return TOTAL_WAR_GOALS.find((goal) => civicHeld({ state, attacker: empire, goal }))
}

function goalFits({ state, attacker, defender, goal }: ValidateRef): boolean {
	switch (goal) {
		case "conquest":
			return claimTargets({ state, attacker, defender }).length > 0
		case "subjugation":
			return subjugable({ state, attacker, defender })
		case "humiliation":
			return RELATIONS.holds({ state, kind: "rival", from: attacker, to: defender }) && !(state.community.emperor.empire === attacker && state.community.members.includes(defender)) // wg_humiliation potential NAND(is_galactic_emperor, from member) (00_war_goals.txt:1558)
		case "ideology":
			return state.policies[attacker]!.flags.includes("liberation-wars")
		case "independence":
			return SUBJECT_RECORDS.overlordOf({ state, subject: attacker }) === defender && SUBJECTS.independenceReady({ state, subject: attacker })
		case "cleansing":
		case "absorption":
		case "assimilation":
			return civicHeld({ state, attacker, goal })
		case "fe-humiliation":
		case "fe-cleanse-border-worlds":
			return ACTOR_ROSTER.kindOf({ state, empire: attacker }) === "fallen"
		case "ae-domination":
		case "ae-total-war":
			return ACTOR_ROSTER.oneOf({ state, empire: attacker, kinds: ["awakened", "crisis", "horde"] }) // M52 the Great Khan's horde
		case "end-threat-ae":
		case "end-threat-vs-ae-subjugation":
			return ACTOR_ROSTER.oneOf({ state, empire: defender, kinds: ["awakened", "crisis", "horde"] }) // M52
		case "war-in-heaven": // M52
			return state.actors.warInHeaven.status === "rival-waking" && state.actors.warInHeaven.rival === attacker && state.actors.warInHeaven.first === defender
		case "plunder-raid":
			return ACTOR_ROSTER.oneOf({ state, empire: attacker, kinds: ["marauder", "horde"] })
		case "wipe-them-out":
			return casusHeld({ state, attacker, goal })
		case "colossus":
			return colossusHeld({ state, attacker })
		case "end-threat-crisis": // M41 the community resolution declare_crisis_effect (scripted_effects/galactic_community_effects.txt:40) targets a nemesis at level five
			return state.crisisPaths.records.some((record) => record.empire === defender && record.declared)
		case "civil-war-loyalists": // M51d wg_galactic_civil_war_loyalists (common/war_goals/02_event_war_goals.txt:285), declared by emperor.106
			return state.community.emperor.empire === attacker && FLAGS.value({ state, empire: defender, flag: "empire_rebel" }) > 0
		case "seize-council-seat": // M51e wg_seize_council_seat (04_imperium_war_goals.txt:63) through cb_trial_of_advancement (05_nemesis_casus_belli.txt:23)
			return casusFits({ state, attacker, defender, goal })
		case "imperial-rebuke": // M51e wg_imperial_rebuke (04_imperium_war_goals.txt:248) through cb_humiliation
			return RELATIONS.holds({ state, kind: "rival", from: attacker, to: defender })
		case "bring-into-the-fold": // M51e wg_bring_into_the_fold (03_nemesis_war_goals.txt:2); cb_imposed_inclusion also asks is_homicidal = no (05_nemesis_casus_belli.txt:87)
		case "bring-into-the-fold-corporate":
			return !MEMBERSHIP.homicidal({ state, empire: attacker })
		case "restore-the-community": // M51d cb_galactic_empire (common/casus_belli/05_nemesis_casus_belli.txt:56): an outsider that is not homicidal against the emperor
			return state.community.emperor.empire === defender && !state.community.members.includes(attacker) && ACTOR_ROSTER.kindOf({ state, empire: attacker }) === "regular" && !MEMBERSHIP.homicidal({ state, empire: attacker })
		case "imperial-crusade": // M51c wg_imperial_crusade (common/war_goals/04_imperium_war_goals.txt:1), declared by the emperor when the crusade resolution passes
			return state.community.emperor.empire === attacker
		case "declared-crisis": // M43c wg_declared_crisis (common/war_goals/02_event_war_goals.txt:413), declared by infernals.1041 against the hyperthermia empire
			return crisisDeclared({ state, empire: defender })
		case "nomad-raid": // M38f wg_nomad_raid through cb_nomad_raid (common/casus_belli/07_nomads_casus_belli.txt:1)
			return NOMAD_RAIDS.raidOpen({ state, attacker, defender })
		case "expel-nomads": // M38f wg_expel_nomads through cb_expel_nomads (07_nomads_casus_belli.txt:71): is_country_type = default
			return ACTOR_ROSTER.kindOf({ state, empire: attacker }) === "regular" && NOMAD_RAIDS.expelOpen({ state, attacker, defender })
		case "raid-contract": // M38f wg_raid_contract potential = { always = no }: only the raid contract declares it (07_nomad_war_goals.txt:473)
		case "civil-war-rebels":
		case "humiliation-imperium":
		case "end-threat":
		case "end-threat-colossus":
		case "end-threat-swarm":
		case "end-threat-assimilators":
		case "overlordship":
			return false
	}
}

function paxHolds({ state, attacker, defender }: TargetsRef): boolean {
	const { community } = state
	return community.active.some((entry) => entry.id === PAX_GALACTICA) && community.members.includes(attacker) && community.members.includes(defender)
}

function validate({ state, attacker, defender, goal }: ValidateRef): Validity {
	const count = state.galaxy.homes.length
	if (attacker < 0 || attacker >= count || defender < 0 || defender >= count) return "invalid-empire"
	if (attacker === defender) return "same-empire"
	if (state.wars.eliminated.includes(attacker) || state.wars.eliminated.includes(defender)) return "eliminated"
	if (!WAR_GOALS.has({ goal })) return "unknown-war-goal"
	if (!RELATIONS.hasContact({ state, a: attacker, b: defender })) return "no-contact"
	if (WAR_RECORDS.between({ state, a: attacker, b: defender }).length > 0) return "already-at-war"
	if (WAR_RECORDS.truceBetween({ state, a: attacker, b: defender })) return "truce"
	const independence = goal === "independence"
	if (!independence && !SUBJECTS.canDeclareWar({ state, empire: attacker })) return "is-subject"
	if (SUBJECT_RECORDS.overlordOf({ state, subject: defender }) === attacker) return "own-subject"
	if (!FEDERATIONS.canDeclareWar({ state, attacker, defender })) return "same-federation"
	if (PEACEFUL_PACTS.some((kind) => RELATIONS.holds({ state, kind, from: attacker, to: defender }))) return "pact"
	if (WAR_GOALS.row({ goal }).againstEmperor && state.community.emperor.empire === defender && state.community.members.includes(attacker)) return "against-emperor"
	if (WAR_GOALS.row({ goal }).paxGalactica && paxHolds({ state, attacker, defender })) return "pax-galactica"
	const blocked = gated({ state, attacker, defender, goal })
	if (blocked !== null) return blocked
	return goalFits({ state, attacker, defender, goal }) ? null : "no-casus-belli"
}

export const CASUS_BELLI = { validate, claimTargets, totalWarGoal }
