import actors from "@/model/starreach/tables/generated/actors.json"
import aiBudget from "@/model/starreach/tables/generated/ai-budget.json"
import natives from "@/model/starreach/tables/generated/natives.json" // M23
import archaeology from "@/model/starreach/tables/generated/archaeology.json" // M29
import artifacts from "@/model/starreach/tables/generated/artifacts.json"
import fauna from "@/model/starreach/tables/generated/fauna.json"
import archive from "@/model/starreach/tables/generated/archive.json" // M39
import voidworms from "@/model/starreach/tables/generated/voidworms.json" // M39b
import bioShips from "@/model/starreach/tables/generated/bio-ships.json" // M35
import evopred from "@/model/starreach/tables/generated/evopred.json" // M36
import mutation from "@/model/starreach/tables/generated/mutation.json" // M36
import relics from "@/model/starreach/tables/generated/relics.json"
import score from "@/model/starreach/tables/generated/score.json"
import armies from "@/model/starreach/tables/generated/armies.json"
import automation from "@/model/starreach/tables/generated/automation.json"
import authorities from "@/model/starreach/tables/generated/authorities.json"
import blockers from "@/model/starreach/tables/generated/blockers.json"
import council from "@/model/starreach/tables/generated/council.json"
import shroud from "@/model/starreach/tables/generated/shroud.json"
import auras from "@/model/starreach/tables/generated/auras.json"
import civics from "@/model/starreach/tables/generated/civics.json"
import colonyNames from "@/model/starreach/tables/generated/colony-names.json"
import community from "@/model/starreach/tables/generated/community.json"
import decisions from "@/model/starreach/tables/generated/decisions.json"
import countryFocus from "@/model/starreach/tables/generated/country-focus.json"
import deposits from "@/model/starreach/tables/generated/deposits.json"
import diplomacy from "@/model/starreach/tables/generated/diplomacy.json"
import designations from "@/model/starreach/tables/generated/designations.json"
import economy from "@/model/starreach/tables/generated/economy.json"
import edicts from "@/model/starreach/tables/generated/edicts.json"
import espionage from "@/model/starreach/tables/generated/espionage.json"
import enclaves from "@/model/starreach/tables/generated/enclaves.json"
import branchOffices from "@/model/starreach/tables/generated/branch-offices.json" // M31
import caravaneers from "@/model/starreach/tables/generated/caravaneers.json" // M31
import apocalypse from "@/model/starreach/tables/generated/apocalypse.json" // M32
import discoveries from "@/model/starreach/tables/generated/discoveries.json"
import events from "@/model/starreach/tables/generated/events.json"
import projects from "@/model/starreach/tables/generated/projects.json"
import ethics from "@/model/starreach/tables/generated/ethics.json"
import factions from "@/model/starreach/tables/generated/factions.json"
import federations from "@/model/starreach/tables/generated/federations.json"
import galaxyShapes from "@/model/starreach/tables/generated/galaxy-shapes.json"
import galaxySize from "@/model/starreach/tables/generated/galaxy-size.json"
import gestalt from "@/model/starreach/tables/generated/gestalt.json"
import habitability from "@/model/starreach/tables/generated/habitability.json"
import leaderClasses from "@/model/starreach/tables/generated/leader-classes.json"
import leaderTraits from "@/model/starreach/tables/generated/leader-traits.json"
import market from "@/model/starreach/tables/generated/market.json"
import megastructures from "@/model/starreach/tables/generated/megastructures.json"
import origins from "@/model/starreach/tables/generated/origins.json"
import rights from "@/model/starreach/tables/generated/rights.json"
import sectorTypes from "@/model/starreach/tables/generated/sector-types.json"
import ships from "@/model/starreach/tables/generated/ships.json"
import rings from "@/model/starreach/tables/generated/rings.json" // M33
import nomads from "@/model/starreach/tables/generated/nomads.json" // M37
import starbases from "@/model/starreach/tables/generated/starbases.json"
import holdings from "@/model/starreach/tables/generated/holdings.json" // M34
import subjects from "@/model/starreach/tables/generated/subjects.json"
import planetClasses from "@/model/starreach/tables/generated/planet-classes.json"
import policies from "@/model/starreach/tables/generated/policies.json"
import speciesExt from "@/model/starreach/tables/generated/species-ext.json"
import speciesTraits from "@/model/starreach/tables/generated/species-traits.json"
import starClasses from "@/model/starreach/tables/generated/star-classes.json"
import specialSystems from "@/model/starreach/tables/generated/special-systems.json"
import distantStars from "@/model/starreach/tables/generated/distant-stars.json" // M25
import infernals from "@/model/starreach/tables/generated/infernals.json" // M43
import extremeFrontiers from "@/model/starreach/tables/generated/extreme-frontiers.json" // M45
import originChains from "@/model/starreach/tables/generated/origin-chains.json" // ORIGINS24
import paragons from "@/model/starreach/tables/generated/paragons.json" // M42
import crisisPaths from "@/model/starreach/tables/generated/crisis-paths.json" // M41
import systemTemplates from "@/model/starreach/tables/generated/system-templates.json"
import terraform from "@/model/starreach/tables/generated/terraform.json"
import technology from "@/model/starreach/tables/generated/technology.json"
import traditions from "@/model/starreach/tables/generated/traditions.json"
import shortages from "@/model/starreach/tables/generated/shortages.json"
import situations from "@/model/starreach/tables/generated/situations.json"
import crime from "@/model/starreach/tables/generated/crime.json"
import unrest from "@/model/starreach/tables/generated/unrest.json"
import war from "@/model/starreach/tables/generated/war.json"
import worlds from "@/model/starreach/tables/generated/worlds.json"
import eventPhrases from "@/model/starreach/tables/text/events.json"
import eventTemplates from "@/model/starreach/tables/text/event-templates.json"
import governmentNames from "@/model/starreach/tables/text/government-names.json"
import leaderText from "@/model/starreach/tables/text/leaders.json"
import speciesText from "@/model/starreach/tables/text/species.json"
import type {
	ActorsTable,
	NativesTable,
	ArchaeologyTable, // M29
	ApocalypseTable, // M32
	BranchOfficesTable, // M31
	CaravaneersTable, // M31
	ArtifactsTable,
	EnclavesTable,
	ProjectsTable,
	FaunaTable,
	ArchiveTable, // M39
	VoidwormsTable, // M39b
	BioShipsTable,
	EvopredTable,
	MutationTable, // M36
	RelicsTable,
	ScoreTable,
	ArmiesTable,
	FocusTable,
	AutomationTable,
	AuthoritiesTable,
	BlockersTable,
	CivicsTable,
	ColonyNamesTable,
	CommunityTable,
	CouncilTable,
	ShroudTable,
	AurasTable,
	DecisionsTable,
	DepositsTable,
	DiplomacyTable,
	DesignationsTable,
	EconomyTable,
	EdictsTable,
	EspionageTable,
	EventPhrasesTable,
	DiscoveryCategory,
	EventRulesTable,
	EventTemplatesTable,
	EthicsTable,
	FactionsTable,
	FederationsTable,
	GestaltTable,
	GalaxyShapesTable,
	GalaxySizeTable,
	GovernmentNamesTable,
	HabitabilityTable,
	LeaderClassesTable,
	LeaderTextTable,
	LeaderTraitsTable,
	MarketTable,
	MegastructuresTable,
	ModifierEntry,
	OriginsTable,
	PlanetClassesTable,
	PoliciesTable,
	RightsTable,
	SectorTypesTable,
	ShipsTable,
	RingsTable, // M33
	NomadsTable, // M37
	StarbasesTable,
	HoldingsTable, // M34
	SubjectsTable,
	SpeciesTextTable,
	SpeciesExtTable,
	SpeciesTraitsTable,
	StarClassesTable,
	SpecialSystemsTable,
	DistantStarsTable, // M25
	ExtremeFrontiersTable, // M45
	InfernalsTable, // M43
	OriginChainsTable, // ORIGINS24
	ParagonsTable, // M42
	CrisisPathsTable, // M41
	SystemTemplatesTable,
	TechnologyTable,
	TerraformTable,
	AiBudgetTable,
	TraditionsTable,
	ShortagesTable,
	SituationsTable,
	UnrestTable,
	CrimeTable,
	WarTable,
	WorldsTable,
} from "@/model/starreach/tables/types"

function sumModifiers(entries: readonly ModifierEntry[]): Record<string, number> {
	const total: Record<string, number> = {}
	for (const entry of entries) total[entry.key] = (total[entry.key] ?? 0) + entry.value
	return total
}

const colonizableClasses = new Set(planetClasses.classes.filter((row) => row.colonizable).map((row) => row.id))

const distantCategories = (distantStars as unknown as DistantStarsTable).categories
const distantById = new Map(distantCategories.map(row=>[row.id,row]))
for (const row of distantCategories) distantById.set(row.id.replace(/_CAT$/i,"").replaceAll("_","-"), row)

export const TABLES = {
 distantCategory:(id:string)=>distantById.get(id),
	colonizable: (id: string) => colonizableClasses.has(id),
	actors: () => actors as unknown as ActorsTable,
	aiBudget: () => aiBudget as unknown as AiBudgetTable,
	natives: () => natives as unknown as NativesTable, // M23
	artifacts: () => artifacts as unknown as ArtifactsTable,
	archaeology: () => archaeology as unknown as ArchaeologyTable, // M29
	enclaves: () => enclaves as unknown as EnclavesTable,
	branchOffices: () => branchOffices as unknown as BranchOfficesTable, // M31
	caravaneers: () => caravaneers as unknown as CaravaneersTable, // M31
	apocalypse: () => apocalypse as unknown as ApocalypseTable, // M32
	projects: () => projects as unknown as ProjectsTable,
	fauna: () => fauna as unknown as FaunaTable,
	bioShips: () => bioShips as unknown as BioShipsTable, // M35
	evopred: () => evopred as unknown as EvopredTable, // M36
	mutation: () => mutation as unknown as MutationTable, // M36
	archive: () => archive as unknown as ArchiveTable, // M39
	voidworms: () => voidworms as unknown as VoidwormsTable, // M39b
	relics: () => relics as unknown as RelicsTable,
	score: () => score as unknown as ScoreTable,
	sumModifiers,
	armies: () => armies as unknown as ArmiesTable,
	authorities: () => authorities as unknown as AuthoritiesTable,
	blockers: () => blockers as unknown as BlockersTable,
	automation: () => automation as unknown as AutomationTable,
	civics: () => civics as unknown as CivicsTable,
	colonyNames: () => colonyNames as unknown as ColonyNamesTable,
	community: () => community as unknown as CommunityTable,
	council: () => council as unknown as CouncilTable,
	shroud: () => shroud as unknown as ShroudTable,
	auras: () => auras as unknown as AurasTable,
	decisions: () => decisions as unknown as DecisionsTable,
	focus: () => countryFocus as unknown as FocusTable,
	deposits: () => deposits as unknown as DepositsTable,
	designations: () => designations as unknown as DesignationsTable,
	diplomacy: () => diplomacy as unknown as DiplomacyTable,
	gestalt: () => gestalt as unknown as GestaltTable,
	federations: () => federations as unknown as FederationsTable,
	economy: () => economy as unknown as EconomyTable,
	edicts: () => edicts as unknown as EdictsTable,
	espionage: () => espionage as unknown as EspionageTable,
	discoveries: () => discoveries.categories as unknown as DiscoveryCategory[],
	eventRules: () => events as unknown as EventRulesTable,
	events: () => eventTemplates as unknown as EventTemplatesTable,
	eventPhrases: () => eventPhrases as unknown as EventPhrasesTable,
	ethics: () => ethics as unknown as EthicsTable,
	factions: () => factions as unknown as FactionsTable,
	galaxyShapes: () => galaxyShapes as unknown as GalaxyShapesTable,
	galaxySize: () => galaxySize as unknown as GalaxySizeTable,
	habitability: () => habitability as unknown as HabitabilityTable,
	leaderClasses: () => leaderClasses as unknown as LeaderClassesTable,
	leaderTraits: () => leaderTraits as unknown as LeaderTraitsTable,
	market: () => market as unknown as MarketTable,
	megastructures: () => megastructures as unknown as MegastructuresTable,
	terraform: () => terraform as unknown as TerraformTable,
	origins: () => origins as unknown as OriginsTable,
	planetClasses: () => planetClasses as unknown as PlanetClassesTable,
	policies: () => policies as unknown as PoliciesTable,
	rights: () => rights as unknown as RightsTable,
	sectorTypes: () => sectorTypes as unknown as SectorTypesTable,
	ships: () => ships as unknown as ShipsTable,
	rings: () => rings as unknown as RingsTable, // M33
	nomads: () => nomads as unknown as NomadsTable, // M37
	starbases: () => starbases as unknown as StarbasesTable,
	subjects: () => subjects as unknown as SubjectsTable,
	holdings: () => holdings as unknown as HoldingsTable, // M34
	speciesExt: () => speciesExt as unknown as SpeciesExtTable,
	speciesTraits: () => speciesTraits as unknown as SpeciesTraitsTable,
	starClasses: () => starClasses as unknown as StarClassesTable,
	specialSystems: () => specialSystems as unknown as SpecialSystemsTable,
	distantStars: () => distantStars as unknown as DistantStarsTable, // M25
	extremeFrontiers: () => extremeFrontiers as unknown as ExtremeFrontiersTable, // M45
	infernals: () => infernals as unknown as InfernalsTable, // M43
	originChains: () => originChains as unknown as OriginChainsTable, // ORIGINS24
	paragons: () => paragons as unknown as ParagonsTable, // M42
	crisisPaths: () => crisisPaths as unknown as CrisisPathsTable, // M41
	systemTemplates: () => systemTemplates as unknown as SystemTemplatesTable,
	technology: () => technology as unknown as TechnologyTable,
	traditions: () => traditions as unknown as TraditionsTable,
	shortages: () => shortages as unknown as ShortagesTable,
	situations: () => situations as unknown as SituationsTable,
	unrest: () => unrest as unknown as UnrestTable,
	crime: () => crime as unknown as CrimeTable,
	war: () => war as unknown as WarTable,
	worlds: () => worlds as unknown as WorldsTable,
	governmentNames: () => governmentNames as GovernmentNamesTable,
	speciesText: () => speciesText as SpeciesTextTable,
	leaderText: () => leaderText as LeaderTextTable,
}
