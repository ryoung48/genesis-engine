import { MODIFIERS } from "@/model/starreach/modifiers"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext, PowerLevels, Relation, SpeciesView } from "@/model/starreach/conditions/types"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { INTEL } from "@/model/starreach/espionage/intel"
import { OFFERS } from "@/model/starreach/research/offers"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { TABLES } from "@/model/starreach/tables"
import type { BuildRef, LevelRef, OwnRef, PairRef, PeerRef, PowerRef, RelationRef } from "@/model/starreach/diplomacy/community/scopes/types"

const CONSTANTS = TABLES.community().constants[0]
const NEIGHBOR_DISTANCE = 1
const SATRAPY = "satrapy"
const EQUIVALENT = 2
const COUNTRY_TYPES: Record<string, string> = {
	fallen: "fallen_empire",
	awakened: "awakened_fallen_empire",
	marauder: "dormant_marauders",
	horde: "awakened_marauders",
	guardian: "guardian",
	fauna: "fauna",
	enclave: "enclave",
	caravaneer: "caravaneer",
	nomad: "default",
}
const CRISIS_TYPES: Record<string, string> = {
	swarm: "swarm",
	machine: "ai_empire",
	dimensional: "extradimensional",
	"gray-goo": "gray_goo",
	"synth-queen": "synth_queen",
}

function countryTypeOf({ state, empire }: OwnRef): string {
	const record = ACTOR_ROSTER.recordOf({ state, empire })
	if (record === undefined) return "default"
	return record.kind === "crisis" ? (CRISIS_TYPES[record.type] ?? record.type) : (COUNTRY_TYPES[record.kind] ?? record.kind)
}

function levelOf({ mine, theirs }: LevelRef): number {
	if (theirs <= 0) return mine <= 0 ? EQUIVALENT : 4
	const ratio = mine / theirs
	if (ratio >= CONSTANTS.relativePowerOverwhelming) return 4
	if (ratio >= CONSTANTS.relativePowerSuperior) return 3
	if (ratio <= 1 / CONSTANTS.relativePowerOverwhelming) return 0
	return ratio <= 1 / CONSTANTS.relativePowerSuperior ? 1 : EQUIVALENT
}

function allPower({ state, empire }: PowerRef): number {
	return (
		CONSTANTS.relativePowerFleetMult * DIPLOMATIC_WEIGHT.fleet({ state, empire }) +
		CONSTANTS.relativePowerEconomyMult * DIPLOMATIC_WEIGHT.economic({ state, empire }) / CONSTANTS.econPowerCostDiv +
		CONSTANTS.relativePowerTechMult * DIPLOMATIC_WEIGHT.tech({ state, empire })
	)
}

function powerOf({ state, subject, other }: RelationRef): PowerLevels {
	return {
		fleet: levelOf({ mine: DIPLOMATIC_WEIGHT.fleet({ state, empire: subject }), theirs: DIPLOMATIC_WEIGHT.fleet({ state, empire: other }) }),
		all: levelOf({ mine: allPower({ state, empire: subject }), theirs: allPower({ state, empire: other }) }),
	}
}

function relation({ state, subject, other }: RelationRef): Relation {
	const known = subject !== other
	return {
		same: !known,
		rival: known && RELATIONS.rivalsOf({ state, empire: subject }).includes(other),
		contact: known && RELATIONS.hasContact({ state, a: subject, b: other }),
		atWar: known && RELATIONS.atWar({ state, a: subject, b: other }),
		power: powerOf({ state, subject, other }),
		intel: known ? INTEL.levelOf({ state, holder: subject, target: other }) : 0,
	}
}

function playable({ state, empire }: OwnRef): boolean {
	return countryTypeOf({ state, empire }) === "default"
}

function neighbors({ state, empire, other }: { state: OwnRef["state"]; empire: number; other: number }): boolean {
	return RELATIONS.borderDistance({ state, a: empire, b: other }) === NEIGHBOR_DISTANCE
}

function targetsOf({ state, empire }: OwnRef): string[] {
	const { warInHeaven } = state.actors
	const found: string[] = []
	if (warInHeaven.status !== "idle" && warInHeaven.first === empire) found.push("first-sleeper")
	if (warInHeaven.status !== "idle" && warInHeaven.rival === empire) found.push("second-sleeper")
	return found
}

function navalUsedOf({ state, empire }: OwnRef): number {
	const cap = NAVAL.cap({ state, empire })
	const used = NAVAL.used({ state, empire })
	return cap > 0 ? used / cap : used > 0 ? Number.POSITIVE_INFINITY : 0
}

function speciesViewsOf({ state, empire }: OwnRef): SpeciesView[] {
	return state.rights.filter((row) => row.empire === empire).map((row) => ({ living: row.livingStandard, citizenship: row.citizenship }))
}

function maxCrimeOf({ state, empire }: OwnRef): number {
	return state.colonies.reduce((best, colony) => (colony.empire === empire ? Math.max(best, colony.stability.crime) : best), 0)
}

function syndicateOfficeOn({ state, empire }: OwnRef): boolean {
	return state.colonies.some((colony) => colony.empire === empire && BRANCH_OFFICE_FOOTPRINT.ofHost({ state, colony: colony.id }).some((office) => BRANCH_OFFICE_FOOTPRINT.syndicate({ state, empire: office.owner })))
}

function peerOf({ state, subject, other }: RelationRef): EmpireContext {
	const owned = state.galaxy.systemOwner.reduce((count, owner) => count + (owner === other ? 1 : 0), 0)
	return CONDITIONS.empire({
		countryType: countryTypeOf({ state, empire: other }),
		flags: state.flags[other] ?? {},
		galaxyPercentage: owned / Math.max(1, state.galaxy.systemOwner.length),
		onCouncil: state.community.council.includes(other),
		inCommunity: state.community.members.includes(other),
		prev: relation({ state, subject: other, other: subject }),
		targets: targetsOf({ state, empire: other }),
		policyFlags: state.policies[other]?.flags ?? [],
		isSubject: SUBJECT_RECORDS.of({ state, subject: other }) !== undefined,
	})
}

function contactOf({ state, subject, other }: RelationRef): EmpireContext {
	return { ...own({ state, empire: other }), prev: relation({ state, subject: other, other: subject }) }
}

function peers({ state, empire, scope }: PeerRef): EmpireContext[] {
	const found: EmpireContext[] = []
	for (let other = 0; other < state.stockpiles.length; other++) {
		if (scope === "any-contact") {
			if (other !== empire && RELATIONS.hasContact({ state, a: empire, b: other })) found.push(contactOf({ state, subject: empire, other }))
			continue
		}
		if (scope === "any-playable" && !playable({ state, empire: other })) continue
		if (scope === "any-neighbor" && (other === empire || !neighbors({ state, empire, other }))) continue
		found.push(peerOf({ state, subject: empire, other }))
	}
	return found
}

function overlordOf({ state, empire }: OwnRef): EmpireContext | null {
	const overlord = SUBJECT_RECORDS.overlordOf({ state, subject: empire })
	return overlord < 0 ? null : peerOf({ state, subject: empire, other: overlord })
}

function build({ state, empire, naval }: BuildRef): EmpireContext {
	return MODIFIERS.memo({ key: `community-scope:${empire}:${naval}`, compute: () => assemble({ state, empire, naval }) })
}

function assemble({ state, empire, naval }: BuildRef): EmpireContext {
	const stock = state.stockpiles[empire]!
	return {
		...OFFERS.context({ state, empire }),
		countryType: countryTypeOf({ state, empire }),
		peers: (scope) => peers({ state, empire, scope }),
		overlord: overlordOf({ state, empire }),
		targets: targetsOf({ state, empire }),
		agreements: SUBJECT_RECORDS.ofOverlord({ state, overlord: empire }).map((entry) => entry.preset).filter((preset) => preset.includes(SATRAPY)),
		stockpile: stock.resources,
		deficits: (Object.keys(stock.deficits) as (keyof typeof stock.deficits)[]).filter((resource) => stock.deficits[resource]),
		navalUsed: naval ? navalUsedOf({ state, empire }) : 0,
		maxCrime: maxCrimeOf({ state, empire }),
		syndicateOffice: syndicateOfficeOn({ state, empire }),
		speciesViews: speciesViewsOf({ state, empire }),
	}
}

function own({ state, empire }: OwnRef): EmpireContext {
	return build({ state, empire, naval: true })
}

function light({ state, empire }: OwnRef): EmpireContext {
	return build({ state, empire, naval: false })
}

function pair({ state, empire, target }: PairRef): EmpireContext {
	const other = own({ state, empire: target })
	return { ...own({ state, empire }), from: { context: { ...other, prev: relation({ state, subject: target, other: empire }) }, toward: relation({ state, subject: empire, other: target }) } }
}

export const COMMUNITY_SCOPES = { own, light, pair, countryTypeOf, relation, playable }
