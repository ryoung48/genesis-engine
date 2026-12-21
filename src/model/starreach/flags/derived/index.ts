import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint" // M31
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLAGS } from "@/model/starreach/flags"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings" // M29
import type { EmpireRef } from "@/model/starreach/flags/types"
import type {
	ChainRef,
	ClassRef,
	ColoniesRef,
	CounterProvider,
	DistrictParams,
	FamilyRef,
	HomeRef,
	LeveledRef,
	LatchedProvider,
	PactParams,
	ResourceRef,
	RosterParams,
	SideRef,
	ThresholdRef,
} from "@/model/starreach/flags/derived/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { Starbase } from "@/model/starreach/starbases/types"
import { TABLES } from "@/model/starreach/tables"
import type { LeaderClassId } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import type { WarSide } from "@/model/starreach/war/types"

const TABLE = TABLES.focus()
const WEAPON_TECHS = new Set(TABLE.weaponTechs)
const LEADER_CLASSES: readonly LeaderClassId[] = ["scientist", "commander", "official"]
const SECOND_COLONY = 2
const SURVEYED_AFTER_HOME = 2
const LEVEL_FOUR = 4
const LEVEL_FIVE = 5
const STOCKPILE_GOAL = 1000
const RESEARCH_INCOME_GOAL = 1000
const OPINION_GOOD = 300
const OPINION_EXCELLENT = 200
const EXCELLENT_RELATIONS = 10
const FEDERATION_LEVEL_GOAL = 5
const STOCKPILES = ["energy", "minerals", "food", "consumer-goods", "alloys"]
const INCOMES = ["minerals", "consumer-goods"]
const RESEARCH_RESOURCES = ["physics", "society", "engineering"]

function coloniesOf({ state, empire }: EmpireRef): ColoniesRef {
	return { colonies: state.colonies.filter((colony) => colony.empire === empire) }
}

function districtBuilt({ colonies, district }: DistrictParams): boolean {
	return colonies.some((colony) => (colony.districts as Record<string, number>)[district]! > 0)
}

function kindIs({ state, empire, kind }: PactParams): boolean {
	return state.empireTypes[empire]?.kind === kind
}

function rosterHas({ state, empire, test }: RosterParams): boolean {
	return (state.leaders[empire]?.roster ?? []).some(test)
}

function hired({ state, empire, class: leaderClass }: ClassRef): boolean {
	return rosterHas({ state, empire, test: (leader) => !leader.isRuler && !leader.isHeir && leader.class === leaderClass })
}

function leveled({ state, empire, class: leaderClass, level }: LeveledRef): boolean {
	return rosterHas({ state, empire, test: (leader) => !leader.isRuler && !leader.isHeir && leader.class === leaderClass && leader.level >= level })
}

function governing({ state, empire, class: leaderClass }: ClassRef): boolean {
	return rosterHas({ state, empire, test: (leader) => leader.class === leaderClass && leader.assignment.kind === "sector" })
}

function countAtLevel({ state, empire, class: leaderClass }: ClassRef): number {
	return (state.leaders[empire]?.roster ?? []).filter((leader) => leader.class === leaderClass && leader.level >= LEVEL_FIVE).length
}

function finished({ state, empire, kind }: ChainRef): boolean {
	return state.events.records.some((record) => record.empire === empire && record.kind === kind && record.outcome === "completed")
}

function relationHeld({ state, empire, kind }: PactParams): boolean {
	return state.relations.relations.some((relation) => relation.kind === kind && (relation.from === empire || relation.to === empire))
}

function sideOf({ members, empire }: SideRef): WarSide | undefined {
	return members.find((member) => member.empire === empire)?.side
}

function wonWar({ state, empire }: EmpireRef): boolean {
	return state.wars.records.some((record) => (record.outcome === "attackers-won" && record.attacker === empire) || (record.outcome === "defenders-won" && record.defender === empire))
}

function wonBattle({ state, empire }: EmpireRef): boolean {
	const groups = [
		...state.wars.active.map((war) => ({ members: war.participants, battles: war.battles })),
		...state.wars.records.map((record) => ({ members: record.members, battles: record.battles })),
	]
	return groups.some(({ members, battles }) => {
		const side = sideOf({ members, empire })
		if (side === undefined) return false
		return battles.some((battle) => (side === "attackers" ? battle.attackersLost < battle.defendersLost : battle.defendersLost < battle.attackersLost))
	})
}

function conquered({ state, empire }: EmpireRef): number {
	let total = 0
	for (const record of state.wars.records) {
		if ((record.outcome === "attackers-won" && record.attacker === empire) || (record.outcome === "defenders-won" && record.defender === empire)) total += record.coloniesTransferred
	}
	return total
}

function beatFallen({ state, empire }: EmpireRef): boolean {
	return state.wars.records.some((record) => {
		const won = (record.outcome === "attackers-won" && record.attacker === empire) || (record.outcome === "defenders-won" && record.defender === empire)
		if (!won) return false
		const kind = ACTOR_ROSTER.kindOf({ state, empire: record.attacker === empire ? record.defender : record.attacker })
		return kind === "fallen" || kind === "awakened"
	})
}

function contacted({ state, empire }: EmpireRef): boolean {
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== empire && RELATIONS.hasContact({ state, a: empire, b: other })) return true
	}
	return false
}

function opinionsAbove({ state, empire, threshold }: ThresholdRef): number {
	let count = 0
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === empire || ACTOR_ROSTER.isActor({ state, empire: other }) || !RELATIONS.hasContact({ state, a: empire, b: other })) continue
		if (OPINION.of({ state, holder: other, target: empire }) >= threshold) count += 1
	}
	return count
}

function surveyed({ state, empire }: EmpireRef): number {
	const count = state.galaxy.systemCount
	let total = 0
	for (let system = 0; system < count; system++) total += state.knowledge.surveyed[empire * count + system]!
	return total
}

const CONTINGENCY_RELIC = "contingency-core" // M29

function builtTwiceWithContingency({ state, empire, family, stage }: FamilyRef): boolean { // M29
	if (!RELIC_HOLDINGS.holds({ state, empire, relic: CONTINGENCY_RELIC })) return false
	return state.megastructures.sites.filter((site) => site.empire === empire && site.family === family && site.stage.startsWith(stage) && site.stage !== "").length >= 2
}

function built({ state, empire, family, stage }: FamilyRef): boolean {
	return state.megastructures.sites.some((site) => site.empire === empire && site.family === family && site.stage.startsWith(stage) && site.stage !== "")
}

function stock({ state, empire, resource }: ResourceRef): number {
	return state.stockpiles[empire]!.resources[resource as ResourceId]
}

function net({ state, empire, resource }: ResourceRef): number {
	return state.stockpiles[empire]!.net[resource as ResourceId]
}

function ownedBases({ state, empire }: EmpireRef): Starbase[] {
	return state.starbases.bases.filter((base) => base.empire === empire)
}

function atHome({ state, empire, system }: HomeRef): boolean {
	return state.galaxy.homes[empire] === system
}

function underscored(resource: string): string {
	return resource.replace("-", "_")
}

function leaderFlags(): Record<string, LatchedProvider> {
	const found: Record<string, LatchedProvider> = {}
	for (const leaderClass of LEADER_CLASSES) {
		found[`hired_${leaderClass}`] = ({ state, empire }) => hired({ state, empire, class: leaderClass })
		found[`${leaderClass}_level_up`] = ({ state, empire }) => leveled({ state, empire, class: leaderClass, level: 2 })
		found[`${leaderClass}_level_4`] = ({ state, empire }) => leveled({ state, empire, class: leaderClass, level: LEVEL_FOUR })
		found[`${leaderClass}_governor_assigned`] = ({ state, empire }) => governing({ state, empire, class: leaderClass })
	}
	return found
}

function stockpileFlags(): Record<string, LatchedProvider> {
	const found: Record<string, LatchedProvider> = {}
	for (const resource of STOCKPILES) found[`focus_goal_stockpile_${underscored(resource)}`] = ({ state, empire }) => stock({ state, empire, resource }) >= STOCKPILE_GOAL
	return found
}

const LEVIATHAN_TEMPLATES = new Set(["guardians-dragon", "guardians-stellarites", "guardians-horror", "guardians-hive", "guardians-wraith", "guardians-technosphere", "guardians-dreadnought"])
const CURATOR_OFFER = "curator-insight"

function metLeviathan({ state, empire }: EmpireRef): boolean {
	return ACTOR_ROSTER.ofKind({ state, kind: "guardian" }).some((record) => LEVIATHAN_TEMPLATES.has(record.type) && KNOWLEDGE.isSurveyed({ state, empire, system: state.galaxy.homes[record.empire]! }))
}

function conqueredFallenWorld({ state, empire }: EmpireRef): boolean {
	const homes = new Set(ACTOR_ROSTER.ofKind({ state, kind: "fallen" }).map((record) => state.galaxy.homes[record.empire]))
	return state.colonies.some((colony) => colony.empire === empire && homes.has(colony.system))
}

function curatorInsight({ state, empire }: EmpireRef): boolean {
	return state.actors.enclaves.deals.some((deal) => deal.empire === empire && deal.offer === CURATOR_OFFER)
}

const LATCHED: Record<string, LatchedProvider> = {
	...leaderFlags(),
	encountered_leviathan: metLeviathan, // M24
	conquered_fallen_empire_world: conqueredFallenWorld, // M24
	curator_insight_obtained: curatorInsight, // M24
	has_established_branch_office: ({ state, empire }) => BRANCH_OFFICE_FOOTPRINT.ofOwner({ state, empire }).length > 0, // M31
	...stockpileFlags(),
	planet_building_built: ({ state, empire }) => coloniesOf({ state, empire }).colonies.some((colony) => colony.buildings.length > 0),
	first_colony_finished: ({ state, empire }) => coloniesOf({ state, empire }).colonies.length >= SECOND_COLONY,
	built_city_district: ({ state, empire }) => districtBuilt({ ...coloniesOf({ state, empire }), district: "city" }),
	built_generator_district: ({ state, empire }) => districtBuilt({ ...coloniesOf({ state, empire }), district: "generator" }),
	built_mining_district: ({ state, empire }) => districtBuilt({ ...coloniesOf({ state, empire }), district: "mining" }),
	built_farming_district: ({ state, empire }) => districtBuilt({ ...coloniesOf({ state, empire }), district: "farming" }),
	built_hive_district: ({ state, empire }) => kindIs({ state, empire, kind: "hive" }) && districtBuilt({ ...coloniesOf({ state, empire }), district: "city" }),
	built_nexus_district: ({ state, empire }) => kindIs({ state, empire, kind: "machine" }) && districtBuilt({ ...coloniesOf({ state, empire }), district: "city" }),
	has_declared_war: ({ state, empire }) => state.wars.active.some((war) => war.attacker === empire) || state.wars.records.some((record) => record.attacker === empire),
	has_won_war: wonWar,
	has_won_space_battle: wonBattle,
	has_declared_rival: ({ state, empire }) => state.relations.relations.some((relation) => relation.kind === "rival" && relation.from === empire),
	has_non_aggression_pact: ({ state, empire }) => relationHeld({ state, empire, kind: "nap" }),
	has_defensive_pact: ({ state, empire }) => relationHeld({ state, empire, kind: "defensive-pact" }),
	has_research_pact: ({ state, empire }) => relationHeld({ state, empire, kind: "research" }),
	federation_formed: ({ state, empire }) => state.federations.list.some((federation) => federation.members.includes(empire)),
	federation_level_5: ({ state, empire }) => state.federations.list.some((federation) => federation.members.includes(empire) && FEDERATION_PERKS.level({ federation }) >= FEDERATION_LEVEL_GOAL),
	can_form_federation: contacted,
	joined_council: ({ state, empire }) => state.community.council.includes(empire),
	had_first_contact: contacted,
	first_system_survey_finished: ({ state, empire }) => surveyed({ state, empire }) >= SURVEYED_AFTER_HOME,
	first_anomaly_finished: ({ state, empire }) => finished({ state, empire, kind: "anomaly" }),
	first_special_project_finished: ({ state, empire }) => finished({ state, empire, kind: "project" }),
	first_archaeology_site_finished: ({ state, empire }) => finished({ state, empire, kind: "archaeology" }),
	research_option_added: ({ state, empire }) => (state.focus[empire]?.claimed.length ?? 0) > 0,
	has_activated_edict: ({ state, empire }) => (state.edicts[empire]?.active.length ?? 0) > 0,
	mining_station_built: ({ state, empire }) => state.territory.stations.some((station) => station.empire === empire),
	new_weapon_1: ({ state, empire }) => state.techs[empire]!.some((tech) => WEAPON_TECHS.has(tech)),
	has_promoted_faction: ({ state, empire }) => (state.factions[empire]?.promoted.length ?? 0) > 0,
	hired_mercenaries: ({ state, empire }) => state.actors.enclaves.contracts.some((contract) => contract.renter === empire),
	formed_mercenaries: ({ state, empire }) => state.actors.enclaves.founded.some((founded) => founded.founder === empire),
	defeated_fallen_empire: beatFallen,
	has_good_relationships: ({ state, empire }) => opinionsAbove({ state, empire, threshold: OPINION_GOOD }) > 0,
	has_excellent_relations: ({ state, empire }) => opinionsAbove({ state, empire, threshold: OPINION_EXCELLENT }) >= EXCELLENT_RELATIONS,
	research_income_1000: ({ state, empire }) => RESEARCH_RESOURCES.reduce((sum, resource) => sum + net({ state, empire, resource }), 0) >= RESEARCH_INCOME_GOAL,
	built_dyson_sphere: ({ state, empire }) => built({ state, empire, family: "solar-shell", stage: "solar-shell-sphere" }),
	built_dyson_sphere_swarm: ({ state, empire }) => built({ state, empire, family: "solar-shell", stage: "solar-shell-swarm" }),
	built_dyson_sphere_contingency: ({ state, empire }) => builtTwiceWithContingency({ state, empire, family: "solar-shell", stage: "solar-shell-sphere" }), // M29
	built_dyson_sphere_contingency_swarm: ({ state, empire }) => builtTwiceWithContingency({ state, empire, family: "solar-shell", stage: "solar-shell-swarm" }), // M29
	built_think_tank_contingency: ({ state, empire }) => builtTwiceWithContingency({ state, empire, family: "research-nexus", stage: "research-nexus" }), // M29
	has_ring_world: ({ state, empire }) => built({ state, empire, family: "ring-world", stage: "ring-world-3" }),
	built_think_tank: ({ state, empire }) => built({ state, empire, family: "research-nexus", stage: "research-nexus" }),
	has_assembly: ({ state, empire }) => built({ state, empire, family: "stellar-assembly", stage: "stellar-assembly" }),
	build_mega_shipyard: ({ state, empire }) => built({ state, empire, family: "orbital-dockyard", stage: "orbital-dockyard" }),
	starbase_module_built: ({ state, empire }) => ownedBases({ state, empire }).some((base) => base.modules.length > (atHome({ state, empire, system: base.system }) ? 2 : 0)),
	starbase_building_built: ({ state, empire }) => ownedBases({ state, empire }).some((base) => base.buildings.length > (atHome({ state, empire, system: base.system }) ? 1 : 0)),
	starbase_expanded: ({ state, empire }) => {
		const bases = ownedBases({ state, empire })
		return bases.some((base) => base.level >= 2) || bases.filter((base) => base.level >= 1).length >= 2
	},
}

const COUNTERS: Record<string, CounterProvider> = {
	level_5_scientist: ({ state, empire }) => countAtLevel({ state, empire, class: "scientist" }),
	level_5_commander: ({ state, empire }) => countAtLevel({ state, empire, class: "commander" }),
	level_5_official: ({ state, empire }) => countAtLevel({ state, empire, class: "official" }),
	pop_amount: ({ state, empire }) => coloniesOf({ state, empire }).colonies.reduce((sum, colony) => sum + colony.groups.reduce((inner, group) => inner + group.count, 0), 0),
	num_unique_species: ({ state, empire }) => new Set(coloniesOf({ state, empire }).colonies.flatMap((colony) => colony.groups.map((group) => group.speciesId))).size,
	num_tradition_categories: ({ state, empire }) => state.traditions[empire]?.trees.length ?? 0,
	num_repeatable_techs: ({ state, empire }) => Object.values(state.research[empire]?.repeatables ?? {}).filter((level) => level > 0).length,
	num_active_research_labs: ({ state, empire }) => coloniesOf({ state, empire }).colonies.reduce((sum, colony) => sum + colony.buildings.filter((building) => building.id.startsWith("research-lab")).length, 0),
	focus_built_platforms: ({ state, empire }) => ownedBases({ state, empire }).reduce((sum, base) => sum + base.platforms, 0),
	focus_built_armies: ({ state, empire }) => state.armies.ledger[empire]?.assaultPeak ?? 0,
	focus_activated_relics: ({ state, empire }) => state.relics.records.filter((record) => record.kind === "activated" && record.empire === empire).length,
	focus_conquered_worlds: conquered,
	conquest_subjects: ({ state, empire }) => state.subjects.filter((subject) => subject.overlord === empire).length,
	branch_offices_established: ({ state, empire }) => BRANCH_OFFICE_FOOTPRINT.ofOwner({ state, empire }).length, // M31
	contract_completed: ({ state, empire }) => state.actors.nomads.completed[empire] ?? 0, // M38 nomads_events_1.txt:11417 nomads.3002 increments the variable
	completed_contract_harvest_resource: ({ state, empire }) => ((state.actors.nomads.kindsDone[empire] ?? []).includes("harvest") ? 1 : 0), // M38 HarvestResource.txt on_success set_country_flag
	...Object.fromEntries(INCOMES.map((resource) => [`income_${underscored(resource)}`, ({ state, empire }: EmpireRef) => net({ state, empire, resource })])),
}

function month({ state }: StepParams): void {
	for (let empire = 0; empire < state.focus.length; empire++) {
		for (const [flag, provider] of Object.entries(LATCHED)) {
			if (FLAGS.value({ state, empire, flag }) >= 1) continue
			if (provider({ state, empire })) FLAGS.raise({ state, empire, flag })
		}
		for (const [flag, provider] of Object.entries(COUNTERS)) {
			const amount = provider({ state, empire })
			if (amount > 0) FLAGS.atLeast({ state, empire, flag, amount })
		}
	}
}

const NAMES = [...Object.keys(LATCHED), ...Object.keys(COUNTERS)]

export const FLAG_DERIVED = { month, NAMES }
