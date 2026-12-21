import { FAUNA_AI } from "@/model/starreach/actors/fauna/ai"
import { ACTOR_MONTH } from "@/model/starreach/actors/monthly"
import { BRANCH_OFFICES } from "@/model/starreach/branch-offices" // M31
import { AI_BRANCH_OFFICES } from "@/model/starreach/ai/branch-offices" // M31
import { APOCALYPSE } from "@/model/starreach/apocalypse" // M32
import { AI_APOCALYPSE } from "@/model/starreach/ai/apocalypse" // M32
import { AI_SHROUD } from "@/model/starreach/ai/shroud"
import { SHROUD } from "@/model/starreach/shroud"
import { AI_ARTIFACTS } from "@/model/starreach/ai/artifacts"
import { AI_RELICS } from "@/model/starreach/ai/relics"
import { ARTIFACT } from "@/model/starreach/artifacts"
import { RELIC } from "@/model/starreach/relics"
import { AI_MEGASTRUCTURES } from "@/model/starreach/ai/megastructures"
import { AI_TERRAFORM } from "@/model/starreach/ai/terraform"
import { AI_WORLDS } from "@/model/starreach/ai/worlds"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_RUINS } from "@/model/starreach/megastructures/ruins" // M24
import { LCLUSTER } from "@/model/starreach/lcluster" // M25
import { DISTANT_STARS } from "@/model/starreach/distant-stars" // M25
import { TOXIFY } from "@/model/starreach/frontiers/toxify" // M45
import { UNPLUGGED } from "@/model/starreach/unplugged" // M45
import { INFERNALS } from "@/model/starreach/infernals" // M43
import { EVENT_PROJECTS } from "@/model/starreach/events/projects" // M43
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains" // ORIGINS24
import { PARAGONS } from "@/model/starreach/paragons" // M42
import { AI_COMMUNITY } from "@/model/starreach/ai/community"
import { ARMIES } from "@/model/starreach/armies"
import { FOCUS } from "@/model/starreach/focus"
import { AI_COUNCIL } from "@/model/starreach/ai/council"
import { AI_FACTIONS } from "@/model/starreach/ai/factions"
import { AI_WAR } from "@/model/starreach/ai/war"
import { AI_EVENTS } from "@/model/starreach/ai/events"
import { EVENT_CHAINS } from "@/model/starreach/events"
import { AI_ESPIONAGE } from "@/model/starreach/ai/espionage"
import { AI_REVOLTS } from "@/model/starreach/ai/revolts"
import { WAR } from "@/model/starreach/war"
import { AI_FEDERATIONS } from "@/model/starreach/ai/federations"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_ECONOMY } from "@/model/starreach/ai/economy"
import { AI_MARKET } from "@/model/starreach/ai/market"
import { AI_DESIGNS } from "@/model/starreach/ai/designs"
import { AI_DIPLOMACY } from "@/model/starreach/ai/diplomacy"
import { AI_EDICTS } from "@/model/starreach/ai/edicts"
import { AI_POLICIES } from "@/model/starreach/ai/policies"
import { AI_EXPANSION } from "@/model/starreach/ai/expansion"
import { AI_LEADERS } from "@/model/starreach/ai/leaders"
import { AI_MILITARY } from "@/model/starreach/ai/military"
import { AI_RESEARCH } from "@/model/starreach/ai/research"
import { AI_RIGHTS } from "@/model/starreach/ai/rights"
import { AI_SHIPS } from "@/model/starreach/ai/ships"
import { AI_SECTORS } from "@/model/starreach/ai/sectors"
import { AI_STARBASES } from "@/model/starreach/ai/starbases"
import { AI_HOLDINGS } from "@/model/starreach/ai/holdings" // M34
import { AI_SUBJECTS } from "@/model/starreach/ai/subjects"
import { AI_SURVEY } from "@/model/starreach/ai/survey"
import { AI_ASCENSION } from "@/model/starreach/ai/ascension"
import { AI_TRADITIONS } from "@/model/starreach/ai/traditions"
import { CLAIMS } from "@/model/starreach/claims"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import { CRIME } from "@/model/starreach/crime"
import { COMBAT } from "@/model/starreach/combat"
import { COMPOSITION } from "@/model/starreach/composition"
import { BIO_SHIPS } from "@/model/starreach/bio-ships" // M35
import { BIO_SET } from "@/model/starreach/bio-ships/set"
import { DESIGNER } from "@/model/starreach/designs"
import { VIVARIUM } from "@/model/starreach/vivarium" // M35
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { MUTATION } from "@/model/starreach/mutation" // M36
import { ARCHIVE } from "@/model/starreach/archive" // M39
import { CREATURE } from "@/model/starreach/creatures" // M39
import { VOIDWORMS } from "@/model/starreach/voidworms" // M39b
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { REBELLION_OUTCOME } from "@/model/starreach/diplomacy/community/emperor/rebellion/outcome" // M51d
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PACTS } from "@/model/starreach/diplomacy/relations/pacts"
import { SHIP_PREFERENCES } from "@/model/starreach/designs/preferences"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { ECONOMY } from "@/model/starreach/economy"
import { ESPIONAGE } from "@/model/starreach/espionage"
import { REVOLTS } from "@/model/starreach/revolts"
import { SHORTAGES } from "@/model/starreach/shortages"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { SITUATION } from "@/model/starreach/situations" // M22
import { AI_SITUATIONS } from "@/model/starreach/ai/situations" // M22
import { SITUATION_STARTS } from "@/model/starreach/situations/starts" // M26
import { MACHINE_AGE } from "@/model/starreach/situations/machine-age" // M40
import { CRISIS_DECLARATION } from "@/model/starreach/crisis-declaration" // M51b
import { CRISIS_PATH } from "@/model/starreach/crisis-paths" // M41
import { AI_SHORTAGES } from "@/model/starreach/ai/shortages"
import { REFUGEES } from "@/model/starreach/pops/refugees"
import { ROBOTS } from "@/model/starreach/pops/robots"
import { GESTALT_ASSEMBLY } from "@/model/starreach/empire-types/gestalt/assembly"
import { GESTALT_RIGHTS } from "@/model/starreach/empire-types/gestalt/rights"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import { AI_ROBOTS } from "@/model/starreach/ai/robots"
import { AI_ASSEMBLY } from "@/model/starreach/ai/assembly" // M27
import { AI_SPECIES } from "@/model/starreach/ai/species"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { FTL } from "@/model/starreach/ftl"
import { HISTORY } from "@/model/starreach/history"
import { GOVERNMENT } from "@/model/starreach/government"
import { LEADERS } from "@/model/starreach/leaders"
import { MARKET } from "@/model/starreach/market"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { COUNCIL } from "@/model/starreach/politics/council"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { FACTIONS } from "@/model/starreach/politics/factions"
import { POLICIES } from "@/model/starreach/politics/policies"
import { ASCENSION } from "@/model/starreach/politics/ascension"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { POPS } from "@/model/starreach/pops"
import { RESEARCH } from "@/model/starreach/research"
import { SCORE } from "@/model/starreach/score"
import { SECTORS } from "@/model/starreach/sectors"
import { SPECIES } from "@/model/starreach/species"
import { STABILITY } from "@/model/starreach/stability"
import { STARBASES } from "@/model/starreach/starbases"
import { TERRITORY } from "@/model/starreach/territory"
import { TRADE } from "@/model/starreach/trade"
import { WORLDS } from "@/model/starreach/worlds"
import type {
	AiStep,
	MonthlyStep,
	DomainRegistration,
	GenerationStep,
	InstallParams,
} from "@/model/starreach/tick/registry/types"

const EMPIRE_SOURCES: DomainRegistration = {
	modifierSources: [
		{ label: "Species", source: SPECIES.modifierSource },
		{ label: "Government", source: GOVERNMENT.modifierSource },
		{ label: "Empire type", source: EMPIRE_TYPES.modifierSource },
		{ label: "Planet features", source: COLONY_FEATURES.modifierSource },
		{ label: "Worlds", source: WORLDS.modifierSource },
	],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [],
}

const EXPLORATION: DomainRegistration = {
	modifierSources: [],
	aiSteps: [AI_SURVEY.step],
	monthlySteps: [],
	generationSteps: [],
}

const EMPIRE_GROWTH: DomainRegistration = {
	modifierSources: [],
	aiSteps: [AI_LEADERS.step, AI_SHIPS.step, AI_EXPANSION.step, AI_RESEARCH.step, AI_MILITARY.step],
	monthlySteps: [],
	generationSteps: [],
}

const COLONY_BUILDOUT: DomainRegistration = {
	modifierSources: [],
	aiSteps: [AI_BUDGET.step, AI_ECONOMY.step],
	monthlySteps: [],
	generationSteps: [],
}

const DIPLOMACY: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [RELATIONS.month, TRUST.month, ENVOYS.month, THREAT.month, OPINION.month, PACTS.month],
	generationSteps: [RELATIONS.init, PERSONALITY.roll],
}

const SOCIETY_AND_WAR: DomainRegistration = {
	modifierSources: [],
	aiSteps: [
		AI_TRADITIONS.step,
		AI_ASCENSION.step,
		AI_POLICIES.step,
		AI_EDICTS.step,
		AI_FACTIONS.step,
		AI_RIGHTS.step,
		AI_COUNCIL.step,
		AI_DIPLOMACY.step,
		AI_SUBJECTS.step,
		AI_HOLDINGS.step, // M34
		AI_FEDERATIONS.step,
		AI_COMMUNITY.step,
		AI_MARKET.step,
		AI_SECTORS.step,
		AI_WAR.step,
	],
	monthlySteps: [],
	generationSteps: [],
}

const GESTALT_RULES: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [GESTALT_RIGHTS.month, GESTALT_ASSEMBLY.month],
	generationSteps: [],
}

const REGISTRATIONS = {
	colonyBuildout: COLONY_BUILDOUT,
	empire: EMPIRE_SOURCES,
	stability: STABILITY.registration,
	crime: CRIME.registration,
	revolts: { ...REVOLTS.registration, aiSteps: [AI_REVOLTS.step] },
	espionage: { ...ESPIONAGE.registration, aiSteps: [AI_ESPIONAGE.step] },
	events: { ...EVENT_CHAINS.registration, aiSteps: [AI_EVENTS.step] },
	relics: { ...RELIC.registration, aiSteps: [AI_RELICS.step] },
	artifacts: { ...ARTIFACT.registration, aiSteps: [AI_ARTIFACTS.step] },
	shroud: { ...SHROUD.registration, aiSteps: [AI_SHROUD.step] },
	starbases: STARBASES.registration,
	trade: TRADE.registration,
	economy: { ...ECONOMY.registration, generationSteps: [BIO_SET.roll, ...ECONOMY.registration.generationSteps] }, // the starting grant reads the ship set flag
	shortages: { ...SHORTAGES.registration, aiSteps: [AI_SHORTAGES.step] },
	infernals: INFERNALS.registration, // M43
	situations: { ...SITUATION.registration, monthlySteps: [...SITUATION.registration.monthlySteps, ...SITUATION_STARTS.registration.monthlySteps, ...MACHINE_AGE.registration.monthlySteps], aiSteps: [AI_SITUATIONS.step] }, // M22, M26, M40
	pops: POPS.registration,
	refugees: REFUGEES.registration,
	modification: { ...SPECIES_MODIFICATION.registration, aiSteps: [AI_SPECIES.step] },
	robots: { ...ROBOTS.registration, aiSteps: [AI_ROBOTS.step, AI_ASSEMBLY.step] }, // M27 clone vats and machine plants
	gestalt: GESTALT_RULES,
	bioShips: BIO_SHIPS.registration, // M35
	vivarium: VIVARIUM.registration, // M35
	evopred: EVOPRED.registration, // M36
	mutation: MUTATION.registration, // M36
	archive: ARCHIVE.registration, // M39
	creatures: CREATURE.registration, // M39
	research: RESEARCH.registration,
	designs: { ...DESIGNER.registration, aiSteps: [AI_DESIGNS.step], generationSteps: [...DESIGNER.registration.generationSteps, SHIP_PREFERENCES.roll] },
	fleets: SHIPYARDS.registration,
	combat: COMBAT.registration,
	armies: ARMIES.registration,
	focus: FOCUS.registration,
	composition: COMPOSITION.registration,
	territory: { ...TERRITORY.registration, aiSteps: [AI_STARBASES.step], generationSteps: [...TERRITORY.registration.generationSteps, STARBASES.seed] },
	ruins: MEGASTRUCTURE_RUINS.registration, // M24
	lcluster: LCLUSTER.registration, // M25
	distantStars: DISTANT_STARS.registration, // M25
	toxify: TOXIFY.registration, // M45
	unplugged: UNPLUGGED.registration, // M45
	originChains: ORIGIN_CHAINS.registration, // ORIGINS24
	paragons: PARAGONS.registration, // M42
	megastructures: { ...MEGASTRUCTURES.registration, aiSteps: [AI_MEGASTRUCTURES.step, AI_WORLDS.step, AI_TERRAFORM.step] },
	sectors: SECTORS.registration,
	leaders: LEADERS.registration,
	traditions: TRADITIONS.registration,
	ascension: ASCENSION.registration,
	policies: POLICIES.registration,
	edicts: EDICTS.registration,
	factions: FACTIONS.registration,
	council: COUNCIL.registration,
	market: MARKET.registration,
	claims: CLAIMS.registration,
	diplomacy: DIPLOMACY,
	subjects: SUBJECTS.registration,
	federations: FEDERATIONS.registration,
	community: COMMUNITY.registration,
	rebellion: REBELLION_OUTCOME.registration, // M51d
	war: WAR.registration,
	empireGrowth: EMPIRE_GROWTH,
	exploration: EXPLORATION,
	societyAndWar: SOCIETY_AND_WAR,
	actors: ACTOR_MONTH.registration,
	voidworms: VOIDWORMS.registration, // M39b
	crisisPaths: CRISIS_PATH.registration, // M41
	crisisDeclaration: CRISIS_DECLARATION.registration, // M51b
	branchOffices: { ...BRANCH_OFFICES.registration, aiSteps: [AI_BRANCH_OFFICES.step] }, // M31
	apocalypse: { ...APOCALYPSE.registration, aiSteps: [AI_APOCALYPSE.step] }, // M32
	score: SCORE.registration,
	history: HISTORY.registration,
}

let installedAiSteps: AiStep[] = []
let installedMonthlySteps: MonthlyStep[] = []
let installedGenerationSteps: GenerationStep[] = []

function install({ domains }: InstallParams): void {
	MODIFIERS.setSources(domains.flatMap((domain) => domain.modifierSources))
	FLEETS.setTransit({ closed: [RELATIONS.closedRule], avoided: [FAUNA_AI.dangerous], stops: [FTL.inhibitorStop] })
	CLAIMS.setRivalRule({ rule: RELATIONS.rivalRule })
	SITUATION.setProjectRule({ rule: ({ state, empire, id }) => EVENT_PROJECTS.startStory({ state, empire, id, clues: 0, system: state.galaxy.homes[empire]!, body: -1 }) }) // M43
	SITUATION.setStoryRule({ rule: INFERNALS.storyEvent }) // M43
	SITUATION.setScriptedRule({ rule: (params) => INFERNALS.scriptedRule(params) || CRISIS_PATH.scriptedRule(params) || SHROUD.scriptedRule(params) }) // M43d, M43e
	STORY_EFFECTS.setLususRule({ rule: INFERNALS.lususRule }) // M43d
	CLAIMS.setOffensiveRule({ rule: WAR.offensiveRule })
	FEDERATIONS.setPowerRule({ rule: DIPLOMATIC_WEIGHT.byPower }) // M51f
	installedAiSteps = domains.flatMap((domain) => domain.aiSteps)
	installedMonthlySteps = domains.flatMap((domain) => domain.monthlySteps)
	installedGenerationSteps = domains.flatMap((domain) => domain.generationSteps)
}

function installAll(): void {
	install({
		domains: [
			REGISTRATIONS.colonyBuildout,
			REGISTRATIONS.empireGrowth,
			REGISTRATIONS.exploration,
			REGISTRATIONS.empire,
			REGISTRATIONS.stability,
			REGISTRATIONS.crime,
			REGISTRATIONS.revolts,
			REGISTRATIONS.starbases,
			REGISTRATIONS.megastructures,
			REGISTRATIONS.ruins, // M24
			REGISTRATIONS.lcluster, // M25
			REGISTRATIONS.distantStars, // M25
			REGISTRATIONS.toxify, // M45
			REGISTRATIONS.unplugged, // M45
			REGISTRATIONS.originChains, // ORIGINS24
			REGISTRATIONS.paragons, // M42
			REGISTRATIONS.trade,
			REGISTRATIONS.diplomacy,
			REGISTRATIONS.federations,
			REGISTRATIONS.community,
			REGISTRATIONS.rebellion, // M51d
			REGISTRATIONS.war,
			REGISTRATIONS.economy,
			REGISTRATIONS.shortages,
			REGISTRATIONS.infernals, // M43
			REGISTRATIONS.situations, // M22
			REGISTRATIONS.subjects,
			REGISTRATIONS.policies,
			REGISTRATIONS.edicts,
			REGISTRATIONS.sectors,
			REGISTRATIONS.pops,
			REGISTRATIONS.factions,
			REGISTRATIONS.council,
			REGISTRATIONS.market,
			REGISTRATIONS.bioShips, // M35 the ship set flag is rolled before research seeds its techs
			REGISTRATIONS.vivarium, // M35
			REGISTRATIONS.evopred, // M36
			REGISTRATIONS.mutation, // M36
			REGISTRATIONS.research,
			REGISTRATIONS.designs,
			REGISTRATIONS.fleets,
			REGISTRATIONS.combat,
			REGISTRATIONS.armies,
			REGISTRATIONS.focus,
			REGISTRATIONS.composition,
			REGISTRATIONS.territory,
			REGISTRATIONS.claims,
			REGISTRATIONS.traditions,
			REGISTRATIONS.ascension,
			REGISTRATIONS.leaders,
			REGISTRATIONS.refugees,
			REGISTRATIONS.modification,
			REGISTRATIONS.robots,
			REGISTRATIONS.gestalt,
			REGISTRATIONS.espionage,
			REGISTRATIONS.events,
			REGISTRATIONS.societyAndWar,
			REGISTRATIONS.relics,
			REGISTRATIONS.archive, // M39 seeded after every empire exists, like relics
			REGISTRATIONS.creatures, // M39
			REGISTRATIONS.artifacts,
			REGISTRATIONS.shroud,
			REGISTRATIONS.actors,
			REGISTRATIONS.crisisPaths, // M41 after the actors so the queen exists
			REGISTRATIONS.voidworms, // M39b after the actors so their placement and the fauna actor exist
			REGISTRATIONS.branchOffices, // M31
			REGISTRATIONS.apocalypse, // M32
			REGISTRATIONS.score,
			REGISTRATIONS.history,
		],
	})
}

function aiSteps(): readonly AiStep[] {
	return installedAiSteps
}

function monthlySteps(): readonly MonthlyStep[] {
	return installedMonthlySteps
}

function generationSteps(): readonly GenerationStep[] {
	return installedGenerationSteps
}

export const REGISTRY = {
	REGISTRATIONS,
	install,
	installAll,
	aiSteps,
	monthlySteps,
	generationSteps,
}
