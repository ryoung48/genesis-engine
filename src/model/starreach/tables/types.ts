export type Comparator = "=" | "<" | ">" | "<=" | ">=" | "!="

export type Range = { min: number; max: number }

export type BooleanLeafOp =
	| "has-strategic-deposit" // M45
	| "home-system"
	| "home-cluster"
	| "is-star"
	| "asteroid"
	| "in-nebula"
	| "is-moon"
	| "has-moon"
	| "leader-ruler"
	| "leader-councilor"
	| "leader-heir"
	| "leader-pool"
	| "colonizable"
	| "primary-star"
	| "gestalt"
	| "machine-empire"
	| "hive-empire"
	| "megacorp"
	| "regular-empire"
	| "is-subject"
	| "at-war"
	| "has-federation"
	| "community-member"
	| "community-formed"
	| "on-council"
	| "is-capital"
	| "is-homeworld"
	| "ruler-in-empire"
	| "built-megastructure"
	| "nomadic" // M37
	| "valid-personality" // policies
	| "has-expansion-plan"
	| "multi-species"
	| "has-pre-sapients"
	| "has-slaves"
	| "poor-habitability-border" // M50
	| "poor-habitability-owned"
	| "constructing"
	| "is-custodian" // M51
	| "contact-fallen"
	| "khan-relic-satrapy"
	| "crusade-running"
	| "overlord-neutral"
	| "overlord-on-council"
	| "overlord-emperor"
	| "is-emperor"
	| "has-custodian"
	| "has-emperor"
	| "permanent-councillor"
	| "in-breach"
	| "denounced"
	| "custodian-extended"

export type NameLeafOp =
	| "planet-class"
	| "climate"
	| "has-feature"
	| "has-deposit"
	| "has-station-deposit" // M45
	| "has-ethic"
	| "has-authority"
	| "has-civic"
	| "has-valid-civic"
	| "has-origin"
	| "has-technology"
	| "has-tradition"
	| "has-ascension-perk"
	| "has-policy-flag"
	| "has-trait"
	| "species-archetype"
	| "species-class"
	| "ideal-class"
	| "district-set"
	| "has-zone"
	| "has-building"
	| "has-designation"
	| "has-holding"
	| "has-colony-modifier"
	| "owner-colony-modifier"
	| "ruler-ethic"
	| "council-ethic"
	| "resolution-flag"
	| "resolution-active"
	| "has-personality"
	| "prefers-weapon"
	| "ship-role"
	| "has-behaviour"
	| "has-open-job"
	| "system-resource"
	| "leader-trait"
	| "empire-leader-trait"
	| "leader-ethic"
	| "leader-class"
	| "leader-assigned"
	| "situation-flag" // M26 situation-state leaves
	| "situation-approach"
	| "situation-stage"
	| "has-situation"
	| "has-relic" // M29b
	| "has-flag"
	| "owns-building" // M40
	| "global-flag" // M51
	| "in-breach-of"
	| "country-type" // M51b

export type CompareLeafOp = "armor-ratio" | "shields-ratio" | "overlord-rank" | "years-since-community" | "community-rank" | "council-size" | "imperial-authority" | "situation-progress" | "leader-level" | "years-passed" | "owned-planets" | "galaxy-percentage" | "planet-size" | "num-moons" | "num-features" | "num-ascension-perks" | "num-tradition-trees" | "pop-amount" | "free-housing" | "free-amenities" | "planet-crime" | "planet-devastation" | "free-jobs" | "free-district-slots" | "free-building-slots" | "uncleared-blockers" | "deposit-count" | "system-planets" | "num-rivals" | "num-waystation-pacts" | "capital-tier"

export type PeerScope = "any-country" | "any-playable" | "any-neighbor" | "any-contact"

export type RelationWho = "from" | "prev"

export type RelationCheck = "same" | "rival" | "war" | "contact"

export type PowerCategory = "fleet" | "all"

export type Predicate =
	| { op: "const"; value: boolean }
	| { op: "and"; args: Predicate[] }
	| { op: "or"; args: Predicate[] }
	| { op: "not"; arg: Predicate }
	| { op: BooleanLeafOp; value: boolean }
	| { op: NameLeafOp; value: string }
	| { op: CompareLeafOp; cmp: Comparator; value: number }
	| { op: "flag-compare"; flag: string; cmp: Comparator; value: number } // M42b
	| { op: "free-districts"; district: string; cmp: Comparator; value: number }
	| { op: "num-districts"; district: string; cmp: Comparator; value: number }
	| { op: "building-count"; building: string; cmp: Comparator; value: number }
	| { op: "council-trait"; value: string }
	| { op: "focus-metric"; name: string; cmp: Comparator; value: number }
	| { op: "from"; arg: Predicate } // M51b
	| { op: "any-peer"; scope: PeerScope; arg: Predicate }
	| { op: "relation"; who: RelationWho; check: RelationCheck; value: boolean }
	| { op: "relative-power"; category: PowerCategory; level: number; cmp: Comparator }
	| { op: "intel-level"; category: string; cmp: Comparator; value: number }
	| { op: "overlord"; arg: Predicate }
	| { op: "is-target"; value: string }
	| { op: "has-agreement"; value: string }
	| { op: "max-crime"; cmp: Comparator; value: number }
	| { op: "syndicate-office"; value: boolean }
	| { op: "has-resource" | "income"; resource: string; cmp: Comparator; value: number }
	| { op: "has-deficit"; value: string }
	| { op: "has-edict"; value: string } // M57b
	| { op: "naval-used"; cmp: Comparator; value: number }
	| { op: "owned-species"; field: "living" | "citizenship"; values: string[] }

export type DistrictNameRule = { when: Predicate; name: string }

export type DistrictNameVariant = { when: Predicate; rules: DistrictNameRule[] }

export type DistrictNamesRow = { id: string; name: string; variants: DistrictNameVariant[] }

export type ColonyNamesTable = {
	districts: DistrictNamesRow[]
	zones: Record<string, string>
	buildings: Record<string, string>
}

export type WeightModifier = {
	// [JUSTIFICATION] Only a moon-dependent survey category multiplies by moon count.
	moons?: boolean
	// [JUSTIFICATION] a modifier either multiplies (factor) or adds (add); the table has one or the other per entry
	factor?: number
	// [JUSTIFICATION] see factor
	add?: number
	// [JUSTIFICATION] a modifier whose factor is a script value (the Great Khan's satrapy count) names it here instead of carrying a number
	factorVar?: "khan-satrapies"
	// [JUSTIFICATION] a modifier whose add is a script value scaled by a counter (shroud non_component_delve_roll, 07_script_values_shroud.txt:1154) names the counter flag and the factor
	addFlag?: { flag: string; per: number }
	when: Predicate
}

export type Weight = { base: number; modifiers: WeightModifier[] }

export type ModifierEntry = { key: string; value: number }

export type GalaxyShape = {
	id: string
	coreRadiusPerc: number
	numStarsCorePerc: number
	starsMinDist: number
	numArms: number
	countries: { idealSqDistBetween: number; minSqDistBetween: number }
	fallenEmpires: { idealSqDistBetween: number; minSqDistBetween: number }
	arms: { tightnessWinding: number; width: number; fuzz: number; separation: number }
}

export type GalaxyShapesTable = { shapes: GalaxyShape[] }

export type PartitionRule = {
	maxSystems: number
	minSystems: number
	minBridges: number
	maxBridges: number
	method: string
}

export type GalaxyScenario = {
	numStars: number
	radius: number
	numEmpires: Range
	numEmpireDefault: number
	fallenEmpireDefault: number
	fallenEmpireMax: number
	marauderEmpireDefault: number
	marauderEmpireMax: number
	nomadEmpireDefault: number
	nomadEmpireMax: number
	advancedEmpireDefault: number
	colonizablePlanetOdds: number
	primitiveOdds: number
	crisisStrength: number
	extraCrisisStrength: [number, number]
	maxHyperlaneDistance: number
	homeSystemPartitions: PartitionRule
	openSpacePartitions: PartitionRule
	numNebulas: number
	nebulaSize: number
	nebulaMinDist: number
	numWormholePairs: Range
	numWormholePairsDefault: number
	numGateways: Range
	numGatewaysDefault: number
	numHyperlanes: Range
	numHyperlanesDefault: number
}

export type GalaxySizeConstants = {
	hyperlaneGenRemovePerc: number
	hyperlaneGenRemovedMaxDist: number
	hyperlaneGenRemoveTooManyEdges: number
	galaxyGenerationDefaultShape: string
	galaxyGenerationRelaxIterations: number
	galaxyGenerationCenterDummyPoints: number
	guaranteedColoniesDefault: number
	guaranteedColoniesMin: number
	guaranteedColoniesMax: number
}

export type GalaxySizeTable = {
	scenario: [GalaxyScenario]
	constants: [GalaxySizeConstants]
	supportedShapes: string[]
}

export type StarClass = {
	id: string
	bodies: string[]
	spawnOdds: number
	numPlanets: Range
	planetOdds: Record<string, number>
	environmentalHazard: boolean
	modifiers: ModifierEntry[]
}

export type StarRandomizer = { id: string; stars: string[] }

export type StarClassesTable = { classes: StarClass[]; randomizers: StarRandomizer[] }

export type PlanetClass = {
	id: string
	spawnOdds: number
	extraOrbitSize: number
	extraPlanetCount: number
	chanceOfRing: number
	planetSize: Range
	colonizable: boolean
	climate: string | null
	canBeMoon: boolean
	isStar: boolean
	isAsteroid: boolean
	ideal: boolean
	districtSet: string
	modifiers: ModifierEntry[]
}

export type DistrictSetRow = { id: string; districts: string[]; city: string }

export type PlanetClassesTable = { classes: PlanetClass[]; districtSets: DistrictSetRow[] }

export type TemplateBodyFields = {
	count: Range
	class: string
	classList: string[]
	orbitDistance: Range
	orbitAngle: Range
	// [JUSTIFICATION] stars and templated bodies omit size when the class range applies
	size?: Range
	// [JUSTIFICATION] only bodies that fix a ring set it
	hasRing?: boolean
	// [JUSTIFICATION] only the home planet entry sets it
	homePlanet?: boolean
	// [JUSTIFICATION] only entries that suppress blockers set it
	depositBlockers?: string
	// [JUSTIFICATION] only entries that suppress features set it
	features?: string
	// [JUSTIFICATION] M24: only special-system entries carry init_effect results
	ops?: SpecialBodyOps
}

export type TemplateMoon = TemplateBodyFields & { kind: "moon" }

export type TemplatePlanet = TemplateBodyFields & {
	kind: "planet"
	satelliteOffset: number
	satellites: TemplateSatellite[]
}

export type TemplateSatellite = TemplateMoon | TemplatePlanet

export type TemplateChangeOrbit = { kind: "change-orbit"; value: number }

export type TemplateNeighbor = {
	kind: "neighbor"
	template: string
	jumps: Range
	requiresGuaranteedColonies: number
}

export type TemplateEntry = TemplatePlanet | TemplateChangeOrbit | TemplateNeighbor

export type TemplateMonster = { design: string; count: number }

export type SystemTemplate = {
	id: string
	group: string
	// [JUSTIFICATION] special-star, hostile and guardian templates name a fixed star instead of a randomizer
	randomizer?: string
	// [JUSTIFICATION] fixed-star templates name the star directly
	star?: string
	// [JUSTIFICATION] home and neighbor templates are placed by rule, not by usage odds
	usageOdds?: Weight
	// [JUSTIFICATION] only templates limited in number carry a cap
	maxInstances?: number
	belts: { type: string; radius: number }[]
	sequence: TemplateEntry[]
	// [JUSTIFICATION] only hostile and guardian templates carry monsters
	monsters?: TemplateMonster[]
}

export type HomeResourceRow = { id: string; weight: number; onHosts: string[] }

export type HomeResourceStep = {
	count: number
	hosts: string[]
	mode: "random" | "first-match"
	deposits: HomeResourceRow[]
}

export type SystemTemplatesTable = { templates: SystemTemplate[]; homeResources: HomeResourceStep[] }

export type Deposit = {
	id: string
	kind: string
	category: string
	colonizable: boolean
	station: string | null
	produces: Record<string, number>
	prerequisites: string[]
	districtMax: Record<string, number>
	weight: Weight
	potential: Predicate
}

export type DistrictCap = { id: string; min: number; max: number }

export type DepositConstants = {
	minBlockedDeposits: number
	minUnblockedDeposits: number
	depositUsedCategoryWeight: number
	colonyDepositsFixedBase: number
	colonyDepositsRandomBase: number
	colonyDepositsFixedFromSize: number
	colonyDepositsRandomFromSize: number
	nonColonyDepositsFixedBase: number
	nonColonyDepositsRandomBase: number
	nonColonyDepositsFixedFromSize: number
	nonColonyDepositsRandomFromSize: number
	resourceAbundanceDefault: number
	depositChanceHigh: number
	depositChanceMed: number
	depositChanceLow: number
	depositChanceHighRare: number
	depositChanceMedRare: number
	depositChanceLowRare: number
	depositChanceGaiaBonus: number
	depositChancePlanetTypeBonus: number
}

export type DepositsTable = {
	deposits: Deposit[]
	districtCaps: DistrictCap[]
	constants: [DepositConstants]
}

export type Blocker = {
	id: string
	potential: Predicate
	weight: Weight
	districtCapAdd: number
	clearCost: Record<string, number>
	clearDays: number
	prerequisites: string[]
	createsPops: boolean
	weightedSwap: boolean
	swapAll: boolean
	swapTypes: string[]
	clearable: boolean
	clearBlockedByBuildings: string[]
}

export type BlockerConstants = {
	popBulkUnitSize: number
	popBlockerWeight: number
	minBlockedDeposits: number
	minUnblockedDeposits: number
	blockerHigh: number
	blockerLow: number
}

export type BlockersTable = { blockers: Blocker[]; constants: [BlockerConstants] }

export type HabitabilityPreference = {
	id: string
	idealClass: string
	archetypes: string[]
	values: Record<string, number>
}

export type HabitabilityConstants = {
	habitabilityIdealPlanet: number
	homeworldHabitability: number
	habitabilityFloor: number
	habitabilityCeil: number
	aiMinHabitabilityToColonize: number
	minHabitability: number
	primary: number
	secondary: number
	tertiary: number
	machinePrimary: number
	machineSecondary: number
	machineTertiary: number
}

export type HabitabilityTable = {
	preferences: HabitabilityPreference[]
	classPreferences: HabitabilityPreference[]
	originPreferences: HabitabilityPreference[] // ORIGINS24
	constants: [HabitabilityConstants]
}

export type SpeciesArchetype = "biological" | "lithoid" | "machine" | "robot"

export type SpeciesTrait = {
	id: string
	cost: number
	category: string
	archetypes: SpeciesArchetype[]
	opposites: string[]
	initial: boolean
	randomized: boolean
	possible: Predicate
	origins: string[]
	civics: string[]
	forbidden: Predicate
	weight: Weight
	add: Predicate
	remove: Predicate
	modifiers: ModifierEntry[]
	leading: LeadingModifiers[] // M36 modifiers by leading faction
	tags: string[] // M36 trait tags (organic, positive, pop_growth ...)
}

export type LeadingModifiers = { faction: string; modifiers: ModifierEntry[] }

export type SpeciesClassRow = {
	id: string
	archetype: SpeciesArchetype
	weight: number
	removedClasses: string[]
	addedClasses: string[]
	addedHabitability: Record<string, number>
}

export type ArchetypeRule = {
	id: SpeciesArchetype
	traitPoints: number
	maxTraits: number
	robotic: boolean
}

export type SpeciesTraitsTable = { traits: SpeciesTrait[]; archetypes: ArchetypeRule[]; classes: SpeciesClassRow[] }

export type ModdingRule = {
	id: "gene" | "robot"
	archetypes: SpeciesArchetype[]
	prerequisites: string[]
}

export type RobotStageRow = {
	id: "workers" | "droids" | "synthetics" | "leaders"
	prerequisites: string[]
	stratum: "servitude-worker" | "servitude-specialist" | "servitude-any"
	jobCategories: JobCategory[]
}

export type ConversionForm = "cyborg" | "synthetic"

export type IntegrationRow = {
	id: "no-integration" | "integrate-into-default"
	integration: boolean
	aiWeight: number
}

export type ModificationCost = { base: number; perPoint: number; perPop: number }

export type SpeciesExtConstants = {
	modifySpeciesCost: ModificationCost
	modifyRobotCost: ModificationCost
	modifySpeciesShare: number
	aiModifyYears: number
	aiModifyMaxMonths: number
	crossbreedMinPops: number
	crossbreedRate: number
	refugeeRange: number
	refugeeLogCap: number
	cyborgTraitPoints: number
	crueltyPerPurge: number
	crueltyOutlaw: number
	integrationDivisor: number
	uprisingPulseYears: number
	uprisingGateYearsBeforeMid: number
	uprisingDecadeChance: number
	uprisingGroupsMin: number
	uprisingShareMin: number
	uprisingWarnWeight: number
	uprisingNowWeight: number
	uprisingFalseAlarmWeight: number
	uprisingConfirmWeight: number
	uprisingWarningDelayDays: number
	uprisingMinValue: number
	uprisingCrueltyThreshold: number
	uprisingCrueltyAdd: number
	uprisingFullRightsAdd: number
	uprisingEvadedAdd: number
	uprisingMinPlanets: number
	uprisingFullRightsMinValue: number
	strengthSpecialist: number
	strengthOther: number
	strengthOutlawedMult: number
	headcountDivide: number
	headcountMax: number
	proportionMultiply: number
	proportionMax: number
	subspeciesIntegrationBase: number
}

export type DefaultRights = {
	citizenship: string
	livingStandard: string
}

export type SpeciesExtTable = {
	moddingRules: ModdingRule[]
	robotStages: RobotStageRow[]
	integration: IntegrationRow[]
	defaultRights: DefaultRights
	constants: [SpeciesExtConstants]
}

export type Ethic = {
	id: string
	cost: number
	axis: string
	fanatic: boolean
	weight: Weight
	modifiers: ModifierEntry[]
}

export type EthicsTable = { ethics: Ethic[]; constants: [{ minEthicPoints: number }] }

export type AuthorityKind = "regular" | "megacorp" | "hive" | "machine"

export type Authority = {
	id: string
	kind: AuthorityKind
	hasHeir: boolean
	reElectionAllowed: boolean
	electionType: string
	maxElectionCandidates: number
	possible: Predicate
	weight: Weight
	modifiers: ModifierEntry[]
	// [JUSTIFICATION] authorities without elections omit the term
	electionTermYears?: number
}

export type AuthoritiesTable = { authorities: Authority[] }

export type ConditionalModifiers = { when: Predicate; modifiers: ModifierEntry[] }

export type Civic = {
	id: string
	cost: number
	possible: Predicate
	weight: Weight
	modifiers: ModifierEntry[]
	conditional: ConditionalModifiers[]
}

export type CivicConstants = {
	governmentCivicPointsBase: number
	civicDefaultRandomWeight: number
	civicUncommonRandomWeight: number
	civicRareRandomWeight: number
}

export type CivicsTable = { civics: Civic[]; constants: [CivicConstants] }

export type OriginDistrict = "city" | "generator" | "mining" | "farming"

export type OriginStartOp =
	| { kind: "home-class"; when: Predicate; class: string; preference: boolean }
	| { kind: "home-size"; when: Predicate; size: number }
	| { kind: "home-template"; when: Predicate; template: string }
	| { kind: "founder-trait"; when: Predicate; trait: string; soft: boolean }
	| { kind: "pops"; when: Predicate; delta: number }
	| { kind: "secondary-species"; when: Predicate; archetype: "robot" | "same"; name: string; pops: number; stratum: string; traits: string[] }
	| { kind: "districts"; when: Predicate; district: OriginDistrict; delta: number }
	| { kind: "building"; when: Predicate; id: string; slot: string; onlyIfAbsent: boolean }
	| { kind: "deposit"; when: Predicate; id: string }
	| { kind: "tech"; when: Predicate; id: string }
	| { kind: "flag"; when: Predicate; id: string }
	| { kind: "capital-modifier"; when: Predicate; id: string; days: number }
	| { kind: "stockpile"; when: Predicate; resource: string; amount: number }
	| { kind: "devastation"; when: Predicate; amount: number }

export type Origin = {
	id: string
	possible: Predicate
	weight: Weight
	maxOnce: boolean
	blocksMachine: boolean
	modifiers: ModifierEntry[]
	start: OriginStartOp[]
}

export type OriginsTable = { origins: Origin[] }

export type WorldFeature = {
	id: string
	isNull: boolean
	weight: Weight
	modifiers: ModifierEntry[]
}

export type CandidateRow = { modifier: string; feature: string } // M50

export type WorldsTable = { features: WorldFeature[]; constants: [{ featureMax: number; candidates: CandidateRow[] }] }

export type GovernmentNamesTable = {
	origins: Record<string, string>
	ethics: Record<string, string>
	authorities: Record<string, string>
	civics: Record<string, string>
	resources: Record<string, string>
	rules: { name: string; possible: Predicate; weight: Weight }[]
}

export type SpeciesTextTable = {
	appearances: string[]
	prefixes: string[]
	suffixes: string[]
}

export type JobCategory = "ruler" | "specialist" | "worker"

export type TriggeredJobAmounts = {
	when: Predicate
	produces: Record<string, number>
	upkeep: Record<string, number>
	amenities: number
}

export type JobSwap = {
	id: string
	weight: number
	when: Predicate
}

export type JobFund = {
	civic: string
	value: number
}

export type EconomyJob = {
	id: string
	category: JobCategory
	produces: Record<string, number>
	upkeep: Record<string, number>
	amenities: number
	modifiers: ModifierEntry[]
	triggered: TriggeredJobAmounts[]
	fund: JobFund[] // M57b
	swaps: JobSwap[]
	weight: number
}

export type DistrictTechHousing = {
	tech: string
	housing: number
}

export type EconomyDistrict = {
	id: string
	cost: Record<string, number>
	buildDays: number
	housing: number
	techHousing: DistrictTechHousing[]
	upkeep: Record<string, number>
	jobs: Record<string, number>
	zoneSlots: string[]
	prerequisites: string[]
}

export type EconomyZoneSlot = {
	id: string
	district: string
	zoneSets: string[]
	needsUpgradedCapital: boolean
	prerequisites: string[]
}

export type EconomyZone = {
	id: string
	zoneSets: string[]
	jobs: Record<string, number>
	housing: number
	buildingSets: string[]
	maxBuildings: number
	cost: Record<string, number>
	buildDays: number
}

export type BuildingConditionalUpkeep = { when: Predicate; upkeep: Record<string, number> }

export type BuildingGrowth = { when: Predicate; amount: number }

export type EconomyBuilding = {
	id: string
	sets: string[]
	cost: Record<string, number>
	upkeep: Record<string, number>
	produces: Record<string, number> // M27 flat output per building
	gate: string[] // M27 produces only while none of these stockpiles is empty
	growth: BuildingGrowth[] // M27 bonus_pop_growth points
	conditionalUpkeep: BuildingConditionalUpkeep[] // M27 upkeep blocks gated by an empire condition
	buildDays: number
	housing: number
	amenities: number
	jobs: Record<string, number>
	districtCapAdd: Record<string, number>
	modifiers: ModifierEntry[]
	planetLimit: number
	empireLimit: number
	aiWeight: number
	aiGuard: Predicate
	prerequisites: string[]
	upgrades: string[]
}

export type CapitalTier = {
	tier: number
	id: string
	promotionPops: number
	cost: Record<string, number>
	buildDays: number
	upkeep: Record<string, number>
	housing: number
	amenities: number
	defenseArmies: number
	jobs: Record<string, number>
	prerequisites: string[]
}

export type CapitalVariant = {
	id: string
	modifier: string
	tier: number
	housing: number
	amenities: number
	stability: number
	upkeep: Record<string, number>
	jobs: Record<string, number>
}

export type StartingBuilding = { slot: string; id: string }

export type ConditionalStartBuilding = StartingBuilding & {
	onlyIfAbsent: boolean
	condition: Predicate
}

export type StartingCapital = {
	pops: number
	capitalTier: number
	districts: Record<string, number>
	zones: Record<string, string>
	buildings: StartingBuilding[]
	conditionalBuildings: ConditionalStartBuilding[]
	stockpile: Record<string, number>
	grants: StartingGrant[]
}

export type StartingGrant = {
	resource: string
	amount: number
	when: Predicate
}

export type CountryBaseRow = {
	when: Predicate
	amounts: Record<string, number>
}

export type HedonistJob = {
	when: Predicate
	unity: number
	consumerGoods: number
}

export type CivilianJob = {
	trade: number
	amenities: number
	amenitiesWhen: Predicate
	hedonist: HedonistJob
}

export type PopUpkeepRow = {
	archetype: SpeciesArchetype
	resource: string
	amount: number
}

export type LowHabitability = {
	growth: number
	workforce: number
	amenitiesUse: number
	upkeep: number
}

export type EconomyConstants = {
	growthFloor: number
	overcrowdingNoGrowth: number
	overcrowdingNoGrowthAbsolute: number
	amenityAiLimit: number
	automatedWorkforceMax: number // M27
	automationUpkeep: Record<string, number> // M27 energy per 100 automated workforce by pop category
	aiPlanetAmenityTarget: number
	aiPlanetHousingTargetBufferFactor: number
	aiFreeJobsDistrictBuildCap: number
	aiFreeJobsBuildingBuildCap: number
	lowHabitability: LowHabitability
	districtsBase: number
	districtsPerPlanetSize: number
	zoneBuildingSlots: number
	growthRate: number
	growthMinPops: number
	colonyPopsRequired: number
	colonyMonthlyGrowth: number
	colonyBombardmentDamage: number
	unemployedNoGrowthShare: number
	stockpileCaps: Record<string, number>
	civilianJob: CivilianJob
	popUpkeep: PopUpkeepRow[]
	popsPerJob: number
	outpostUpkeepEnergy: number
	queueDaysPerMonth: number
	countryBase: CountryBaseRow[]
	jobPriority: string[]
	startingCapital: StartingCapital
}

export type CapitalProductivity = { tech: string; minTier: number; workforce: number }

export type EconomyTable = {
	jobs: EconomyJob[]
	districts: EconomyDistrict[]
	zoneSlots: EconomyZoneSlot[]
	zones: EconomyZone[]
	buildings: EconomyBuilding[]
	capitalTiers: CapitalTier[]
	capitalVariants: CapitalVariant[]
	capitalProductivity: CapitalProductivity[]
	constants: [EconomyConstants]
}

export type CitizenshipRow = {
	id: string
	jobCategories: JobCategory[]
	modifiers: ModifierEntry[]
}

export type RightsModifierRow = { id: string; modifiers: ModifierEntry[] }

export type PurgeRow = RightsModifierRow & { declineRate: number; escapeChance: number }

export type LivingStandardRow = {
	id: string
	possible: Predicate
	forbids: string[]
	aiFactor: number
	modifiers: ModifierEntry[]
}

export type RightsConstants = {
	resettleUnemployedBaseRate: number
	autoMigrationMinHabitability: number
	decadentGrowth: { floor: number; proportion: number }
}

export type RightsTable = {
	citizenship: CitizenshipRow[]
	livingStandards: LivingStandardRow[]
	purges: PurgeRow[]
	constants: [RightsConstants]
}

export type TechArea = "physics" | "society" | "engineering"

export type TechUnlockKind =
	| "district"
	| "zone-slot"
	| "zone"
	| "building"
	| "capital-tier"
	| "blocker"
	| "hull"
	| "section"
	| "weapon"
	| "utility"
	| "starbase-level"
	| "starbase-module"
	| "starbase-building"
	| "craft"
	| "aura"
	| "army"
	| "modding"
	| "robot-stage"
	| "megastructure"
	| "terraform"
	| "computer"
	| "platform"

export type TechUnlock = { kind: TechUnlockKind; id: string }

export type Tech = {
	id: string
	name: string
	area: TechArea
	tier: number
	category: string
	cost: number
	prerequisites: string[]
	weight: Weight
	aiWeight: Weight
	potential: Predicate
	startTech: boolean
	rare: boolean
	dangerous: boolean
	modifiers: ModifierEntry[]
	unlocks: TechUnlock[]
	foundation: boolean
}

export type Repeatable = {
	id: string
	name: string
	area: TechArea
	tier: number
	category: string
	cost: number
	costPerLevel: number
	levels: number
	prerequisites: string[]
	weight: Weight
	aiWeight: Weight
	potential: Predicate
	modifiers: ModifierEntry[]
}

export type TierWeightBoost = {
	source: "none" | "tier" | "repeatables"
	tier: number
	mult: number
}

export type TierRow = {
	tier: number
	previouslyUnlocked: number
	weightBase: number
	boost: TierWeightBoost
}

export type TechnologyConstants = {
	numTechAlternatives: number
	empireSizeTechCostPenalty: number
	empireSizeBase: number
	techWeightPreviousOption: number
	techResearchNoLeaderPenalty: number
	aiTechnologyRareWeightMult: number
	aiTechnologyInfinitelyRepeatableWeightMult: number
	empireSizeFromSystems: number
	empireSizeFromColonies: number
	empireSizeFromDistricts: number
	empireSizeFromPops: number
}

export type TechnologyTable = {
	techs: Tech[]
	repeatables: Repeatable[]
	tiers: TierRow[]
	constants: [TechnologyConstants]
}

export type BioHullId = "mauler-1" | "mauler-2" | "mauler-3" | "weaver-1" | "weaver-2" | "weaver-3" | "harbinger-1" | "harbinger-2" | "harbinger-3" | "stinger-1" | "stinger-2" | "stinger-3" | "bio-titan" // M35

export type HullId = "corvette" | "frigate" | "destroyer" | "cruiser" | "battleship" | "titan" | "colossus" | "juggernaut" | "ember-cruiser" | "ember-battleship" | BioHullId

export type SectionPosition = "bow" | "mid" | "stern" | "ship" | "core"

export type WeaponLine = "mass-driver" | "laser" | "autocannon" | "plasma" | "missile" | "torpedo" | "energy-torpedo" | "kinetic-artillery" | "point-defense" | "flak" | "lance" | "arc-emitter" | "mass-accelerator" | "titan-beam" | "psionic-lightning" | "psionic-disruptor" | "zro-launcher" | "disruptor" | "titan-laser" | "archaeo-titan" | "mandible"

export type WeaponSlotSize = "small" | "medium" | "large" | "launcher" | "point-defense" | "extra-large" | "titanic" | "planet-killer"

export type SlotKind = WeaponSlotSize | "hangar"

export type UtilityKind =
	| "armor"
	| "shield"
	| "reactor"
	| "thruster"
	| "sensor"
	| "reactor-booster"
	| "jump-drive"
	| "afterburner"
	| "shield-booster"
	| "auto-repair"
	| "fire-control"
	| "shield-hardener"
	| "armor-hardener"
	| "cloak"
	| "growth" // M35
	| "special" // M36 the mauler, weaver, harbinger and stinger parts of 00_biogenesis_special_utilities.txt

export type ShipRole = "gunship" | "brawler" | "screen" | "artillery" | "carrier" | "explosive" | "energy-torpedoes" | "buffer-role" | "debuffer-role"

export type DoctrineId = "spearhead" | "battleline" | "barrage" | "strike-wing" | "ambush" | "phalanx"

export type HullRoleRow = {
	role: ShipRole
	prerequisites: string[]
}

export type UtilitySlot = "small" | "medium" | "large" | "aux" | "fixed"

export type UtilitySlotCounts = { small: number; medium: number; large: number; aux: number }

export type HullRow = {
	id: HullId
	hp: number
	evasion: number
	speed: number
	navalSize: number
	disengage: number
	buildDays: number
	upkeepEnergy: number
	upkeepAlloys: number
	shipyardCapacity: number
	cost: Record<string, number>
	prerequisites: string[]
	roles: HullRoleRow[]
	family: "standard" | "bio" | "ember" // M35, M43g
	reactorClass: HullId // M35 the standard hull whose reactor, thruster, sensor and jump drive ladders a bio hull uses
	upkeepFood: number // M35
	reactorMult: number // M35
	growthRequired: number // M35 progress to the next stage, 0 when the hull does not grow
	grownInto: HullId | "" // M35
	upgradeAlloys: number // M35
	aiFraction: Weight
	upkeepEntropy: number // M43g
	componentsAddToCost: boolean // M43g `components_add_to_cost = no` on the ember hulls (28_infernals_ships.txt:26, :143)
	potential: Predicate // M43g `potential_country` of the ember hulls, a crisis level flag
}

export type SectionRow = {
	id: string
	hull: HullId
	position: SectionPosition
	weapons: SlotKind[]
	utility: UtilitySlotCounts
	cost: Record<string, number>
	prerequisites: string[]
	roles: ShipRole[]
}

export type WeaponDamageType = "kinetic" | "energy" | "explosive" | "point-defense"

export type WeaponRow = {
	id: string
	line: WeaponLine
	size: WeaponSlotSize
	damageType: WeaponDamageType
	tier: number
	prerequisites: string[]
	cost: Record<string, number>
	power: number
	minDamage: number
	maxDamage: number
	hullDamage: number
	shieldDamage: number
	shieldPenetration: number
	armorDamage: number
	armorPenetration: number
	cooldown: number
	accuracy: number
	tracking: number
	projectileHealth: number
	range: number
	roles: ShipRole[]
}

export type CraftRow = {
	id: string
	tier: number
	prerequisites: string[]
	cost: Record<string, number>
	power: number
	count: number
	launchTime: number
	health: number
	regen: number
	minDamage: number
	maxDamage: number
	cooldown: number
	accuracy: number
	tracking: number
	armorDamage: number
	shieldPenetration: number
	range: number
	roles: ShipRole[]
}

export type AuraRow = {
	id: string
	prerequisites: string[]
}

export type UtilityRow = {
	id: string
	kind: UtilityKind
	slot: UtilitySlot
	hull: HullId | "any"
	tier: number
	prerequisites: string[]
	cost: Record<string, number>
	power: number
	value: number
	regen: number
	evasion: number
	aiWeight: number
	speed: number
	evasionMult: number
	accuracy: number
	hardening: number
	hullRegen: number
	armorRegen: number
	shieldMult: number
	growth: number // M35 bioship_growth_progress_add
	upkeepFood: number // M35
	jumpRange: number // M46g ship_ftl_jumpdrive_range_mult
	hullAdd: number // M36 ship_hull_add of a bio armor
	armorRegenFlat: number // M36 ship_armor_regen_add_static below the bio armor regen threshold
	fireRate: number // M36 the bio special parts only: ship_fire_rate_mult
	rangeMult: number // M36 ship_weapon_range_mult
	engagementMult: number // M36 ship_engagement_range_mult
	tracking: number // M36 ship_tracking_add / 100
	mandibleDamage: number // M36 weapon_type_mandible_weapon_damage_mult
	armorDamage: number // M36 ship_armor_damage_mult
	craftCooldown: number // M36 strike_craft_cooldown_mult
	growthAura: number // M36 friendly_aura bioship_growth_progress_add
	path: string // M36 upgrade_path of a special part, empty on other rows
	roles: ShipRole[] // M36 ai_tags
}

export type ComputerRole = "default" | "swarm" | "picket" | "line" | "artillery" | "carrier" | "torpedo" | "buffer" | "debuffer"

export type RangeRule = "min" | "median" | "max" | "fixed"

export type ComputerRow = {
	id: string
	role: ComputerRole
	tier: number
	hulls: HullId[]
	prerequisites: string[]
	cost: Record<string, number>
	power: number
	aiWeight: number
	roles: ShipRole[]
	range: RangeRule
	rangeValue: number
	craftRange: boolean
	kites: boolean
	fireRate: number
	evasionMult: number
	tracking: number
	accuracy: number
	speed: number
	rangeMult: number
	engagementMult: number
	explosiveDamage: number
	starbaseDamage: number
}

export type DoctrineShare = {
	role: ShipRole
	share: number
}

export type DoctrineHullRow = {
	hull: HullId
	shares: DoctrineShare[]
}

export type WeaponPreference = "energy" | "kinetic" | "explosive" | "strike-craft" | ""

export type WeaponPreferenceRow = {
	id: WeaponPreference
	weight: Weight
}

export type DefensePreferenceRow = {
	id: "shields-preference" | "balanced-defenses" | "armor-preference"
	armorRatio: number
	shieldsRatio: number
	weight: Weight
}

export type DoctrineRow = {
	id: DoctrineId
	weight: Weight
	roles: DoctrineHullRow[]
}

export type ShipCombatConstants = {
	disengageBaseChance: number
	disengageMaxChance: number
	disengageHealthThreshold: number
	disengageFriendlyMult: number
}

export type MilitaryPowerConstants = {
	healthWeight: number
	armorWeight: number
	shieldWeight: number
	damageWeight: number
	scale: number
	exponent: number
	armorPenetrationWeight: number
	shieldPenetrationWeight: number
	hullDamageWeight: number
	armorDamageWeight: number
	shieldDamageWeight: number
	trackingWeight: number
	rangeDiv: number
	missileMult: number
	pdMult: number
	maxEvasion: number
}

export type CivilianCostRow = {
	resource: string
	amount: number
	mult: number
	when: Predicate
}

export type CivilianRow = {
	id: "survey" | "construction" | "colony" | "transport"
	speed: number
	buildDays: number
	upkeepEnergy: number
	upkeepAlloys: number
	costs: CivilianCostRow[]
}

export type DriveRow = {
	id: string
	prerequisites: string[]
	windup: number
}

export type MovementConstants = {
	speedScale: number
	hyperlaneWindupDays: number
	hyperlaneWinddownDays: number
	laneUnitsPerDay: number
	jumpWindupDays: number
	surveyBaseTime: number
	surveySpeedMult: number
	bypassWindupDays: Record<"gateway" | "wormhole" | "lgate" | "relay" | "catapult" | "tunnel" | "entropy", number>
	starbaseOrbitDistance: number
}

export type ShipsTable = {
	civilians: CivilianRow[]
	drives: DriveRow[]
	movement: [MovementConstants]
	doctrines: DoctrineRow[]
	weaponPreferences: WeaponPreferenceRow[]
	defensePreferences: DefensePreferenceRow[]
	computers: ComputerRow[]
	hulls: HullRow[]
	sections: SectionRow[]
	weapons: WeaponRow[]
	craft: CraftRow[]
	utilities: UtilityRow[]
	auras: AuraRow[]
	constants: [ShipCombatConstants]
	militaryPower: [MilitaryPowerConstants]
}

export type StarbaseLevelId = "outpost" | "starport" | "starhold" | "star-fortress" | "citadel"

export type StarbaseLevelRow = {
	id: StarbaseLevelId
	rank: number
	hp: number
	armor: number
	cost: Record<string, number>
	buildDays: number
	upkeepEnergy: number
	moduleSlots: number
	buildingSlots: number
	aiWeight: number
	platformCapacity: number
	prerequisites: string[]
}

export type StarbaseSite = "nebula" | "own-colony" | "ice-source" | "multiple-star-or-black-hole"

export type StarbaseConditionalProduce = {
	when: Predicate
	produces: Record<string, number>
}

export type StarbaseStationBonus = {
	when: Predicate
	needsModule: string
	perArrays: number
	detection: number
	sensorRange: number
	hyperlaneRange: number
	weaponRange: number
}

export type StarbaseConditionalModifiers = {
	when: Predicate
	needsBuilding: string
	modifiers: ModifierEntry[]
}

export type StarbaseAura = {
	side: "none" | "hostile" | "friendly"
	modifiers: ModifierEntry[]
}

export type StarbaseStarOutput = {
	stars: string[]
	when: Predicate
	amount: number
	produces: Record<string, number>
}

export type StarbaseModuleRow = {
	id: string
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	produces: Record<string, number>
	conditionalProduces: StarbaseConditionalProduce[]
	navalCap: number
	hullMult: number
	armorMult: number
	weaponLine: WeaponLine | ""
	weaponSize: WeaponSlotSize | ""
	weaponCount: number
	hangars: number
	station: StarbaseStationBonus[]
	systemModifiers: ModifierEntry[]
	conditionalSystemModifiers: StarbaseConditionalModifiers[]
	excludes: string[]
	shipyardCapacity: number
	initial: boolean
	potential: Predicate
	prerequisites: string[]
}

export type StarbaseBoost = {
	module: string
	produces: Record<string, number>
	navalCap: number
}

export type StarbaseBuildingRow = {
	id: string
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	produces: Record<string, number>
	conditionalProduces: StarbaseConditionalProduce[]
	starOutputs: StarbaseStarOutput[]
	platformCapacity: number
	orbitUpkeepMult: number
	startingExperience: number
	shipyardCapacity: number
	station: StarbaseStationBonus[]
	countryModifiers: ModifierEntry[]
	conditionalCountryModifiers: StarbaseConditionalModifiers[]
	systemModifiers: ModifierEntry[]
	conditionalSystemModifiers: StarbaseConditionalModifiers[]
	aura: StarbaseAura
	requiresModules: string[]
	requiresLevel: StarbaseLevelId
	requiresSites: StarbaseSite[]
	excludes: string[]
	empireLimit: number
	initial: boolean
	aiMinModules: Record<string, number>
	aiEmpireMax: number
	boosts: StarbaseBoost[]
	potential: Predicate
	prerequisites: string[]
}

export type StarbaseTypeId = "shipyard" | "anchorage" | "trading-hub" | "gestalt-trading-hub" | "fortress" | "detection-array" | "mining-hub"

export type StarbaseCondition =
	| { op: "const"; value: boolean }
	| { op: "and"; args: StarbaseCondition[] }
	| { op: "or"; args: StarbaseCondition[] }
	| { op: "not"; arg: StarbaseCondition }
	| { op: "owner"; predicate: Predicate }
	| { op: "sector-capital" }
	| { op: "capital-system" }
	| { op: "inside-nebula" }
	| { op: "bottleneck" }
	| { op: "foreign-near"; steps: number }
	| { op: "hostile-near"; steps: number }
	| { op: "foreign-neighbor" }
	| { op: "system-bypass"; kind: string }
	| { op: "sector-has-capital-system" }
	| { op: "sector-base-not-types"; types: StarbaseTypeId[] }
	| { op: "empire-base-not-types"; types: StarbaseTypeId[] }
	| { op: "empire-module-bases"; module: string; cmp: Comparator; value: number }
	| { op: "has-module"; module: string }
	| { op: "module-count"; module: string; cmp: Comparator; value: number }
	| { op: "stations"; cmp: Comparator; value: number }
	| { op: "controlled-systems"; cmp: Comparator; value: number }
	| { op: "naval-used-percent"; cmp: Comparator; value: number }

export type StarbaseWeightModifier = {
	// [JUSTIFICATION] a modifier either multiplies (factor) or adds (add); the file gives one or the other per modifier
	factor?: number
	// [JUSTIFICATION] see factor
	add?: number
	when: StarbaseCondition
}

export type StarbaseWeight = { base: number; modifiers: StarbaseWeightModifier[] }

export type WeightedStarbaseModuleRow = StarbaseModuleRow & { aiWeight: StarbaseWeight }

export type StarbaseTypeWeight = StarbaseWeight & { perModule: { module: string; mult: number }[] }

export type StarbasePriority = {
	id: string
	priority: StarbaseWeight
}

export type StarbaseTypeRow = {
	id: StarbaseTypeId
	potential: StarbaseCondition
	weight: StarbaseTypeWeight
	ratio: StarbaseWeight
	min: StarbaseWeight
	modules: StarbasePriority[]
	buildings: StarbasePriority[]
}

export type StarbaseSlotItem = {
	slot: number
	id: string
}

export type StarbaseStartRow = {
	source: string
	when: Predicate
	level: StarbaseLevelId | ""
	modules: StarbaseSlotItem[]
	buildings: StarbaseSlotItem[]
}

export type StarbasePlatformRow = {
	id: string
	hp: number
	navalSize: number
	upkeepMult: number
	buildDays: number
	prerequisites: string[]
}

export type StarbaseConstants = {
	starbaseCapacityBase: number
	starbaseCapacitySystemMult: number
	overCapacityUpkeepMult: number
	starbaseFireRateMult: number
	navalCapacityBase: number
	navalCapPerSoldier: number
	aiColonyScore: number
	aiHabitablePlanetScore: number
	aiMegastructureScore: number
	aiBypassScore: number
	aiChokepointScore: number
	bottleneckRadius: number
	aiSectorCapitalScore: number
	aiMinEnergyIncomeForModules: number
	aiRandomExtra: number
}

export type CloakLevelRow = {
	strength: number
	speedMult: number
	windupMult: number
}

export type StarbasesTable = {
	starbaseLevels: StarbaseLevelRow[]
	starbaseModules: WeightedStarbaseModuleRow[]
	starbaseBuildings: StarbaseBuildingRow[]
	starbaseStarts: StarbaseStartRow[]
	starbaseTypes: StarbaseTypeRow[]
	platforms: StarbasePlatformRow[]
	cloakLevels: CloakLevelRow[]
	constants: StarbaseConstants[]
}

export type LeaderClassId = "commander" | "official" | "scientist"

export type LeaderTraitTier = "basic" | "veteran" | "negative" | "subclass" | "destiny"

export type LeaderAssignmentKind = "fleet" | "sector"

export type LeaderClassRow = {
	id: LeaderClassId
	maxTraitPoints: number
	capacity: number
	assignments: LeaderAssignmentKind[]
}

export type LeaderConstants = {
	leaderPoolSize: number
	leaderPoolRefreshTime: number
	leaderAgeMin: number
	leaderAgeMax: number
	leaderAgeHeirMin: number
	leaderAgeHeirMax: number
	leaderBaseSkillCap: number
	leaderExperienceRequirementBaseValue: number
	leaderExperienceRequirementScaleValue: number
	leaderAssignedMonthlyExperience: number
	leaderCouncilorMonthlyExperience: number
	leaderAdmiralFleetCombatBaseExperience: number
	leaderAdmiralFleetCombatExperienceScale: number
	leaderRulerExperience: number
	leaderHeirExperience: number
	leaderLifespanDeathChanceAge: number
	leaderLifespanDeathChanceInc: number
	leaderLifespanHighDeathChanceAge: number
	leaderLifespanHighDeathChanceInc: number
	leaderSubclassChoiceLevel: number
	leaderDestinyChoiceLevel: number // M42
	numDestinyTraitOptions: number // M42
	maxBasicTraits: number
	maxVeteranTraits: number
	electionSkillEffect: number
	minElectionCandidates: number
	electionBaseSupport: number
	electionIndependentSupport: number
	nextElectionMessageDays: number
	leaderCapacityXpScale: number
	leaderCostBase: number
	leaderCostSquared: number
	leaderCostLinear: number
	leaderUpkeepPerLevel: number
	researchPositions: string[]
	negativeAgeScale: number
	negativeEligibilityOffset: number
	negativeTierScale: number
	negativeChanceBase: number
	negativeChanceMax: number
	negativePendingWeights: number[]
}

export type LeaderClassesTable = {
	classes: LeaderClassRow[]
	constants: LeaderConstants[]
}

export type TriggeredModifiers = {
	when: Predicate
	modifiers: ModifierEntry[]
}

export type ModifierGroup = {
	fixed: ModifierEntry[]
	triggered: TriggeredModifiers[]
}

export type LeaderClassEffect = {
	class: LeaderClassId
	modifiers: ModifierGroup
	planet: ModifierGroup
	sector: ModifierGroup
}

export type LeaderTrait = {
	id: string
	tier: LeaderTraitTier
	rank: number
	weight: Weight
	classes: LeaderClassId[]
	ethicDestiny: boolean // M42
	potential: Predicate
	opposites: string[]
	replaces: string[]
	self: ModifierGroup
	council: ModifierGroup
	effects: LeaderClassEffect[]
}

export type LeaderTraitsTable = { traits: LeaderTrait[] }

export type LeaderTextTable = {
	givenStarts: string[]
	givenEnds: string[]
	familyStarts: string[]
	familyEnds: string[]
}

export type TraditionVariant = {
	when: Predicate
	mode: "add" | "replace"
	modifiers: ModifierEntry[]
}

export type TraditionTree = {
	id: string
	adoptId: string
	finishId: string
	potential: Predicate
	adoptPossible: Predicate
	weight: Weight
	adopt: ModifierEntry[]
	finish: ModifierEntry[]
	adoptVariants: TraditionVariant[]
	finishVariants: TraditionVariant[]
	traditions: string[]
}

export type TraditionRow = {
	id: string
	tree: string
	possible: Predicate
	modifiers: ModifierEntry[]
	variants: TraditionVariant[]
}

export type AscensionPerk = {
	id: string
	possible: Predicate
	weight: Weight
	modifiers: ModifierEntry[]
	variants: TraditionVariant[]
}

export type TraditionConstants = {
	traditionCostTradition: number
	traditionCostTraditionExp: number
	empireSizeTraditionCostPenalty: number
	ascensionPerksSlots: number
	planetAscensionStartingPoint: number
	planetAscensionMin: number
	planetAscensionCompletionBonus: number
	planetAscensionHardCap: number
	planetAscensionSprawlScale: number
	planetAscensionSumScale: number
	planetAscensionSprawlModifier: number
	planetAscensionModifierScale: number
	planetaryAscensionCostReductionMin: number
	planetaryAscensionAllowedSpending: number
	ascensionMigrationPull: number
	virtualityDistrictTiers: number[]
	traditionBaseCost: number
	geneticTraitPoints: number
}

export type TraditionsTable = {
	trees: TraditionTree[]
	traditions: TraditionRow[]
	perks: AscensionPerk[]
	constants: [TraditionConstants]
}

export type CountTerm = {
	kind: "districts" | "free-districts" | "buildings"
	id: string
	mult: number
}

export type DesignationRow = {
	id: string
	potential: Predicate
	modifiers: ModifierEntry[]
	weight: Weight & { counts: CountTerm[] }
}

export type DesignationConstants = {
	stickiness: number
	stickinessLow: number
	zoneRural: number
	zoneUrban: number
	ruralMaxSize: number
	ruralOverMaxSize: number
}

export type DesignationsTable = {
	designations: DesignationRow[]
	constants: DesignationConstants[]
}

export type AutomationBuilding = {
	building: string
	available: Predicate
	planetLimit: number
}

export type AutomationRow = {
	id: string
	available: Predicate
	districts: string[]
	zones: string[]
	buildings: AutomationBuilding[]
}

export type DesignationAffinity = {
	designation: string
	sets: Record<string, number>
}

export type AutomationConstants = {
	districtPreference: number
	zoneSwapMinBuildWeight: number
	districtOpportunityFactor: number
	districtOpportunityFalloff: number
	districtOpportunitySlots: number
	districtAlternativeWeight: number
	buildingOpportunityFactor: number
	buildingOpportunityFalloff: number
	buildingOpportunitySlots: number
	upgradeScoreMult: number
	buildingAlternativeWeight: number
	zoneSwapAffinityDelta: number
	zoneSwapBuildingLossPenalty: number
	zoneSwapRatchetMult: number
	unemploymentThreshold: number
	civiliansThreshold: number
}

export type AutomationTable = {
	automations: AutomationRow[]
	affinities: DesignationAffinity[]
	constants: [AutomationConstants]
}

export type SectorTypeRow = {
	id: "core" | "outer"
	systemScore: number
}

export type SectorTypesTable = {
	sectorTypes: SectorTypeRow[]
}

export type DecisionCost = {
	when: Predicate
	resources: Record<string, number>
}

export type DecisionEffect =
	| { op: "add-modifier"; modifier: string; days: number }
	| { op: "remove-modifier"; modifier: string }
	| { op: "change-class"; to: string }
	| { op: "set-capital"; tier: number }
	| { op: "start-situation"; situation: string } // M45

export type DecisionRow = {
	id: string
	cost: DecisionCost[]
	enactDays: Weight
	potential: Predicate
	allow: Predicate
	effect: DecisionEffect[]
	aiWeight: Weight
}

export type DecisionModifierRow = {
	id: string
	modifiers: ModifierEntry[]
}

export type DecisionsTable = {
	decisions: DecisionRow[]
	modifiers: DecisionModifierRow[]
}

export type PolicyOption = {
	id: string
	potential: Predicate
	valid: Predicate
	neutral: boolean
	flags: string[]
	conversions: Record<string, number>
	modifiers: ModifierEntry[]
	weight: Weight
}

export type PolicyGroup = {
	id: string
	potential: Predicate
	allow: Predicate
	options: PolicyOption[]
}

export type PolicyConstants = {
	policyYears: number
}

export type PoliciesTable = {
	groups: PolicyGroup[]
	constants: [PolicyConstants]
}

export type EdictRow = {
	id: string
	potential: Predicate
	allow: Predicate
	cost: Record<string, number>
	upkeep: Record<string, number>
	sized: boolean
	modifiers: ModifierEntry[]
	weight: Weight
}

export type EdictConstants = {
	numTraditionsForEdicts: number
	edictFundBase: number
	edictSizeEffect: number
}

export type EdictsTable = {
	edicts: EdictRow[]
	constants: [EdictConstants]
}

export type FactionDemand = {
	id: string
	potential: Predicate
	trigger: Predicate
	fulfilled: number
	unfulfilled: number
	council: boolean
}

export type FactionRow = {
	id: string
	ethic: string
	potential: Predicate
	attraction: number
	leader: { base: number; classFactors: Record<string, number> }
	demands: FactionDemand[]
}

export type FactionConstants = {
	factionBaseOutput: number
	mediaConglomerateMultiplier: number
	promoteSuppressFactionUnityCost: number
	factionPromotedAttractionMult: number
	factionSuppressedAttractionMult: number
	fanaticFactionSuppressedAttractionMult: number
	promoteSuppressFactionAiUnityReserve: number
	popFactionApprovalVeryLow: number
	popFactionApprovalLow: number
	popFactionApprovalBase: number
	popFactionApprovalHigh: number
	popFactionApprovalVeryHigh: number
	lowHappiness: number
	highHappiness: number
	approvalVeryLowHappiness: number
	approvalLowHappiness: number
	approvalHighHappiness: number
	approvalVeryHighHappiness: number
	governmentAttraction: number
	promotedAttraction: number
	suppressedAttraction: number
	suppressedApproval: number
	gameStartOutput: number
	popFactionMinPotentialMembers: number
	popFactionMinPotentialMembersFraction: number
	popFactionCreationCooldown: number
	popFactionDestructionDelay: number
	popEthosMinAttraction: number
	basePoliticalPower: number
	demandScale: number
	aiSuppressSupport: number
	ethicsDrift: number
	outputPopsUnit: number
	gameStartDays: number
}

export type FactionsTable = {
	factions: FactionRow[]
	constants: [FactionConstants]
}

export type CouncilSeatRow = {
	id: string
	classes: LeaderClassId[]
	possible: Predicate
	modifiers: ModifierEntry[]
	node: boolean
	extra: boolean
	nodeSubclass: string
}

export type CouncilRulerRow = {
	id: string
	modifiers: ModifierEntry[]
}

export type AgendaRow = {
	id: string
	cost: number
	cooldown: number
	potential: Predicate
	allow: Predicate
	active: ModifierEntry[]
	finish: ModifierEntry[]
	awards: string[]
	awardProgress: number
	rewards: IncomeGrantRow[]
	restores: string[]
	weight: Weight
}

export type CouncilConstants = {
	councilAgendaBaseCouncilorMonthlyProgress: number
	councilAgendaCouncilorProgressPerSkill: number
	councilAgendaCooldown: number
	councilAgendaFinishModifierDuration: number
	councilCohesionEdictFundMaxMult: number // M57b
	councilCohesionTrendFactor: number
	councilCohesionScoreFanaticEthic: number
	councilCohesionScoreEthic: number
	councilSeats: number
}

export type ShroudCovenantRow = ConditionalModifiers // M46

export type ShroudAccordRow = {
	id: string
	modifiers: ConditionalModifiers[]
}

export type ShroudActiveAccordRow = ShroudAccordRow & {
	cooldown: number
	firstCooldown: number
	costs: { resource: string; amount: number }[]
	possible: Predicate
	ai: Predicate
	ops: ShroudOp[]
}

export type ShroudPatronRow = {
	id: string
	category: "major" | "great" | "minor"
	x: number
	y: number
	confirmTech: string
	deeds: string[]
	callings: string[]
	covenant: ShroudCovenantRow[]
	passive: ShroudAccordRow[]
	active: ShroudActiveAccordRow[]
}

export type ShroudDeedRow = {
	id: string
	attunement: number
	objective: string
	max: number
	potential: Predicate
}

export type ShroudCallingTierRow = {
	attunement: number
	objective: string
	max: number
}

export type ShroudCallingRow = {
	id: string
	firstTier: number
	potential: Predicate
	tiers: ShroudCallingTierRow[]
}

export type ShroudConstants = {
	maxAttunement: number
	confirmationDays: number
	callingTier1: number
	callingTier2: number
	callingTier3: number
	breachStage1End: number
	breachStage2End: number
	breachEnd: number
	sealAuraDecrease: number
	suppressorAuraDecrease: number
	replaceAttunement: number
	cycleStage1End: number
	cycleStage2End: number
	cycleStage3End: number
	delveCooldownDays: number
	accordDistances: number[]
	covenantDistance: number
	deedsPerPatron: number
	callingRefreshDays: number
	greatPatronRadius: number
	minorEncounterDistance: number
	minorDelveChance: number
	firstContactCost: number
	envoyAttunement: number
	envoyLockDays: number
	greatRollPerYear: number
	greatRollBase: number
	greatRollMax: number
	greatWhisperersWeight: number
	greatEndOfCycleWeight: number
	aiBonusAttunement: number
	contactEmbrace: number
	contactRejectCap: number
	breachMonthlyBase: number
	breachNothingFactor: number
	breachTraditionMult: number
	breachTraditions: string[]
	breachPsiCorpsStage: number
	breachAwakeningStage: number
}

export type ShroudOp =
	| { op: "story"; story: StoryOp }
	| { op: "attune"; patron: string; amount: number }
	| { op: "if"; test: Predicate; then: ShroudOp[]; else: ShroudOp[] }
	| { op: "roll"; branches: { weight: Weight; ops: ShroudOp[] }[] }
	| { op: "boon"; good: Weight; neutral: Weight; bad: Weight }
	| { op: "planet"; scope: "border" | "owned"; limit: Predicate; ops: ShroudOp[] }
	| { op: "finish-terraform" }
	| { op: "feature"; feature: string }
	| { op: "exile-leader"; name: string }
	| { op: "return-leader"; name: string; traits: string[] }
	| { op: "leader-trait"; anyOf: string[]; trait: string }
	| { op: "later"; days: number; spread: number; ops: ShroudOp[] }
	| { op: "sacrifice-pop" }
	| { op: "declare-war"; goal: WarGoalKind }
	| { op: "cooldown-cut"; amount: number }
	| { op: "reset-attunement"; patron: string }
	| { op: "timed-flag"; flag: string; days: number }
	| { op: "clear-flag"; flag: string }
	| { op: "aura"; effect: string }
	| { op: "global-flag"; flag: string; days: number } // M46g
	| { op: "spawn-world"; class: string; size: number; orbitMin: number; orbitMax: number; pops: number } // M46g shroud.4935
	| { op: "create-arkship"; kind: ArkshipKind } // M46g shroud.4935

export type ShroudEventOption = {
	when: Predicate
	allow: Predicate
	chance: Weight
	ops: ShroudOp[]
}

export type ShroudEventRow = {
	id: string
	trigger: Predicate
	weight: Weight
	immediate: ShroudOp[]
	options: ShroudEventOption[]
}

export type ShroudDelveTable = {
	pool: { event: string; weight: number }[]
	onDelve: { event: string; weight: number }[]
	events: ShroudEventRow[]
	boons: { good: ShroudOp[][]; bad: ShroudOp[][] }
	greatRefusal: ShroudOp[]
	cycleRefusal: ShroudOp[]
	minorEnd: Record<string, ShroudOp[]>
	brokenCovenant: ShroudOp[]
	stocks: string[]
}

export type ShroudTable = {
	patrons: ShroudPatronRow[]
	deeds: ShroudDeedRow[]
	callings: ShroudCallingRow[]
	delve: ShroudDelveTable
	constants: [ShroudConstants]
}

export type CouncilTable = {
	councilors: CouncilSeatRow[]
	rulers: CouncilRulerRow[]
	agendas: AgendaRow[]
	constants: [CouncilConstants]
}

export type MarketResourceRow = {
	id: string
	marketAmount: number
	marketPrice: number
	internal: boolean
	aiWants: number
}

export type MarketConstants = {
	marketTradeFeeBase: number
	marketTradeFeeMin: number
	marketFluctuationAboveBasePrice: number
	marketFluctuationBelowBasePrice: number
	marketMinFluctuationFromBasePrice: number
	marketMaxFluctuationFromBasePrice: number
	marketDaysToBasePrice: number
	marketFluctuationEpsilon: number
	marketMaxBaseAmounts: number
	internalMarketDaysToBasePrice: number
	internalMarketFluctuationMult: number
	aiMarketBuyMonthsOfCover: number
	aiMarketSellMaxStockpileShare: number
	aiMinCurrencyToSell: number
	aiMarketSellStockpileFulfillment: number
	aiMarketSellMonthsToFull: number
	aiMarketSurplusMonthsOfCover: number
	aiMarketSurplusBuyFulfillment: number
	aiMarketReserveBuyFulfillment: number
	aiMarketReserveTargetFulfillment: number
}

export type MarketTable = {
	resources: MarketResourceRow[]
	constants: [MarketConstants]
}

export type ArmyKind = "defense" | "assault" | "slave" | "clone" | "robotic" | "psionic" | "xenomorph" | "gene-warrior" | "imperial-legion"

export type ArmyPopSource = "free" | "slave" | "robot" | "psionic" | "none"

export type ArmyTypeRow = {
	id: ArmyKind
	defensive: boolean
	health: number
	damage: number
	morale: number
	moraleDamage: number
	collateralDamage: number
	hasMorale: boolean
	popSource: ArmyPopSource
	available: Predicate
	weight: Weight
	warExhaustion: number
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	prerequisites: string[]
}

export type StanceId = "selective" | "indiscriminate" | "armageddon" | "voidworm-invasion" | "voidworm-invasion-crisis" // M39b

export type StanceRow = {
	id: StanceId
	planetDamage: number
	armyDamage: number
	stopWhenArmiesDead: boolean
	stopWhenGroundCombat: boolean
	killPopChance: number
	minPopsToKill: number
	killPopMin: number
	killPopMax: number
}

export type ArmyConstants = {
	baseHealth: number
	baseMorale: number
	baseDamageMin: number
	baseDamageMax: number
	monthlyReinforce: number
	monthlyMoraleRegeneration: number
	moraleDamageMult: number
	brokenMoraleEffect: number
	lowMoraleThreshold: number
	lowMoraleEffect: number
	groundCombatLowHealthThreshold: number
	groundCombatLowHealthTargetingWeight: number
	armyMilitaryPowerScale: number
	armyMilitaryPowerExponent: number
	landingTimeDays: number
	warExhaustionArmyKilledMult: number
	planetHealthMax: number
	planetHealthRegen: number
	planetHealthRegenDelay: number
	planetHealthProtectPops: number
	planetHealthProtectArmies: number
	planetHealthIncreaseArmyDamage: number
	planetHealthArmyProtectedDamageMult: number
	planetHealthArmyIncreasedDamageMult: number
	orbitalBombardmentPlanetSizeFactor: number
	orbitalBombardmentArmyDmgScale: number
	orbitalBombardmentKillPopCooldown: number
	orbitalBombardmentPlanetDmgScale: number
	orbitalBombardmentFleetBaseSize: number
	orbitalBombardmentOverFleetFactor: number
	militaryPowerHealthWeight: number
	militaryPowerArmorWeight: number
	militaryPowerShieldWeight: number
	militaryPowerScale: number
	militaryPowerExponent: number
	planetCombatWidthBase: number
	planetCombatWidthFromSize: number
	planetCombatWidthMinimum: number
	collateralDamageChance: number
	collateralDamageBaseScale: number
	collateralDamageDefenderMult: number
	collateralDamageMaxPerDay: number
	collateralDamageKillPopChance: number
	extraPopKillMultiplierChance: number
	collateralDamageDestroyBuildingChance: number
	collateralDamageDestroyDistrictChance: number
	collateralDamageGroundCombatSafePops: number
	devastationModifiers: ModifierEntry[]
	transportSpeed: number
}

export type ArmiesTable = {
	armyTypes: ArmyTypeRow[]
	stances: StanceRow[]
	constants: [ArmyConstants]
}

export type FocusCategoryId = "exploration" | "conquest" | "development"

export type FocusCategoryRow = {
	id: FocusCategoryId
	switchCost: Record<string, number>
	startingWeight: Weight
}

export type FocusGain = {
	category: FocusCategoryId
	amount: number
}

export type FocusCardRow = {
	id: string
	category: FocusCategoryId | "core"
	tier: number
	achievement: Predicate
	possible: Predicate
	progress: FocusGain[]
	raises: string[]
}

export type FocusRewardOption = {
	when: Predicate
	tech: string
}

export type FocusRewardRow = {
	id: string
	category: FocusCategoryId
	cost: number
	options: FocusRewardOption[]
}

export type FocusConstants = {
	tierMin: number
	tierMax: number
	nextTierCoefficient: number
	costWaivedYears: number
}

export type FlagProviderRow = {
	flag: string
	kind: "derived" | "event"
	source: string
}

export type FocusTable = {
	categories: FocusCategoryRow[]
	cards: FocusCardRow[]
	rewards: FocusRewardRow[]
	constants: [FocusConstants]
	flagProviders: FlagProviderRow[]
	weaponTechs: string[]
}

export type OpinionModifierRow = {
	id: string
	opinion: number
	decay: number
	accumulative: boolean
	min: number
	max: number
}

export type EthicOpinionRelation = "any" | "same-class" | "different-class"

export type EthicOpinionRow = {
	id: string
	value: number
	holder: string[]
	holderNot: string[]
	target: string[]
	relation: EthicOpinionRelation
}

export type PersonalityRow = {
	id: string
	aggressiveness: number
	tradeWillingness: number
	bravery: number
	combatBravery: number
	militarySpending: number
	colonySpending: number
	federationAcceptance: number
	napAcceptance: number
	commercialPactAcceptance: number
	researchAgreementAcceptance: number
	defensivePactAcceptance: number
	migrationPactAcceptance: number
	loyaltyAcceptance: number
	threatModifier: number
	threatOthersModifier: number
	frictionModifier: number
	weaponPreference: WeaponPreference
	armorRatio: number
	shieldsRatio: number
	behaviours: string[]
}

export type PersonalityTableRow = PersonalityRow & {
	potential: Predicate
	weight: Weight
}

export type AcceptanceAction = "federation" | "defensive-pact" | "embassy" | "nap" | "research" | "commercial" | "migration" | "guarantee"

export type AcceptanceRow = {
	id: AcceptanceAction
	opinionFactor: number
	attitudeAlliance: number
	attitudeCoexist: number
	attitudeOther: number
	perPact: number
	perSharedRival: number
	perSharedAlly: number
	perSharedThreat: number
	threatMult: number
	strengthFactor: number
	strengthMax: number
	distanceMult: number
}

export type DiplomacyConstants = {
	baseTrustChange: number
	maxTrust: number
	maxTrustDefensivePact: number
	maxTrustNap: number
	maxTrustMin: number
	monthlyTrustGuarantee: number
	monthlyTrustResearchTreaty: number
	monthlyTrustMigrationTreaty: number
	monthlyTrustNonAggressionPact: number
	monthlyTrustCommercialPact: number
	monthlyTrustDefensivePact: number
	monthlyTrustSubject: number
	monthlyTrustFederation: number
	monthlyTrustAtWar: number
	monthlyTrustRival: number
	monthlyTrustEmbassy: number
	commercialPactsIncomePercentage: number
	envoyImproveRelationBase: number
	envoyImproveRelationMax: number
	envoyHarmRelationBase: number
	envoyHarmRelationMin: number
	envoyRelationEffectDecay: number
	embassyImproveRelationMultiplier: number
	baseEnvoysRegularEmpire: number
	minRivalYears: number
	maxGuarantees: number
	opinionMax: number
	opinionMin: number
	opinionPoor: number
	opinionTerrible: number
	opinionGood: number
	opinionExcellent: number
	claimCostRivalDiscount: number
	minWillingnessToOfferTrade: number
	acceptanceDealBreaker: number
	diploBreakThreshold: number
	researchAgreementSpeedMult: number
	maxRivalriesBase: number
	maxFriction: number
	frictionFromBorderingSystem: number
	aiPriorityMaxChance: number
	aiPriorityChangeCooldown: number
	aiPriorityBaseRivalChance: number
	aiPriorityBaseFriendChance: number
	aiPriorityBaseOpinionMult: number
	aiPriorityBasePoliticalFactorsMult: number
	aiPriorityPoliticalFactorsMult: number
	aiPriorityCrisisPoliticalFactors: number
	aiPriorityKeepRivalChance: number
	aiPriorityKeepRivalMaxOpinion: number
	aiPriorityReconcileRivalMalus: number
	aiPriorityKeepFriendChance: number
	aiPriorityKeepFriendMinOpinion: number
	aiPriorityHostilityFriendMalus: number
	aiPriorityFriendToRivalChance: number
	aiPriorityNeutralBaseChanceMult: number
	aiPriorityNeutralOpinionMult: number
	aiPriorityNeutralRivaledBonus: number
	aiPriorityNeutralMinPower: number
	aiPriorityNeutralMinOtherPower: number
	aiPriorityBraveryMultMin: number
	aiPriorityBraveryMultMax: number
	aiPriorityBlockedExpansionRivalMult: number
	aiPriorityPeacefulMinOpinion: number
	aiPriorityCoexistRivalMult: number
	aiPriorityPositiveOpinionMin: number
	aiPriorityPositiveOpinionRivalMult: number
	attitudeHostileOpinion: number
	attitudeUnfriendlyOpinion: number
	attitudeCordialOpinion: number
	attitudeFriendlyOpinion: number
	attitudeFriendlyNeighborOpinion: number
	attitudeReceptiveOpinion: number
	attitudeProtectiveEconomyRatio: number
	attitudeWaryRange: number
	insultTrustLoss: number
	threatPlanetMult: number
	threatStarbaseMult: number
	threatSystemMult: number
	sharedThreatMult: number
	threatSharedThreatReduction: number
	sharedThreatMax: number
	threatDecay: number
	threatDistanceFactor: number
	threatNapFactor: number
	threatPositiveOpinionFactor: number
	threatNegativeOpinionFactor: number
	threatOpinionMax: number
	threatOpinionMin: number
	destructionThreatColony: number
	destructionThreatBarren: number
}

export type AttitudeBehaviour = "attack" | "weaken" | "alliance" | "vassalize" | "trade" | "coexist"

export type AttitudeRow = {
	id: string
	behaviours: AttitudeBehaviour[]
}

export type FallenAttitudeRow = {
	personality: string
	open: string
	closed: string
	minOpinion: number
}

export type DiplomacyTable = {
	opinionModifiers: OpinionModifierRow[]
	ethicOpinions: EthicOpinionRow[]
	personalities: PersonalityTableRow[]
	fallenPersonalities: PersonalityRow[]
	fallbackPersonality: [PersonalityRow]
	actions: AcceptanceRow[]
	attitudes: AttitudeRow[]
	fallenAttitudes: FallenAttitudeRow[]
	constants: [DiplomacyConstants]
}

export type FederationLevelRow = {
	level: number
	experience: number | null
	perks: string[]
}

export type FederationWeightRow = {
	personality: string
	value: number
}

export type FederationCondition =
	| { op: "const"; value: boolean }
	| { op: "and" | "or"; args: FederationCondition[] }
	| { op: "not"; arg: FederationCondition }
	| { op: "law" | "type" | "flag"; value: string }
	| { op: "cohesion" | "cohesion-growth" | "level" | "subjects"; cmp: Comparator; value: number }
	| { op: "leader" | "member-at-war"; value: boolean }
	| { op: "power-vs-proposer" | "any-member-power-vs-proposer"; category: string; level: number; cmp: Comparator }
	| { op: "empire"; arg: Predicate }

export type FederationLawEffect =
	| { kind: "cohesion"; value: number; when: FederationCondition }
	| { kind: "law" | "succession-type" | "succession-term"; value: string; when: FederationCondition }
	| { kind: "setting"; name: string; value: boolean; when: FederationCondition }
	| { kind: "vote"; action: string; value: string; when: FederationCondition }
	| { kind: "cooldown"; category: string; days: number; when: FederationCondition }
	| { kind: "clear-cooldown"; category: string; when: FederationCondition }
	| { kind: "flag"; name: string; on: boolean; days: number | null; when: FederationCondition }
	| { kind: "event"; name: string; when: FederationCondition }

export type FederationWeightModifier = {
	add: number
	when: FederationCondition
}

export type FederationLawWeight = {
	base: number
	modifiers: FederationWeightModifier[]
}

export type FederationLawRow = {
	id: string
	category: string
	display: number | null
	unlocks: number | null
	requires: FederationLawWeight
	potential: FederationCondition
	allow: FederationCondition
	cohesionGrowth: number
	fleetFactor: number | null
	fleetCap: number | null
	enact: FederationLawEffect[]
	weight: FederationLawWeight
}

export type FederationTypeRow = {
	id: string
	potential: Predicate
	eventOnly: boolean
	levels: FederationLevelRow[]
	weights: FederationWeightRow[]
	create: FederationLawEffect[]
}

export type FederationPerkRow = {
	id: string
	members: ModifierEntry[]
	leader: ModifierEntry[]
	federation: ModifierEntry[]
	settings: string[]
}

export type FederationConstants = {
	federationBaseCohesion: number
	federationCohesionRange: number
	federationCohesionToXp: number
	federationExperienceBuffer: number
	federationMembersPenalty: number
	federationBaseEthics: number
	federationEthicsPenalty: number
	federationOpposingEthicsPenalty: number
	federationEnvoyBaseEffect: number
	federationJoinCohesionPenalty: number
	federationLeaveCohesionPenalty: number
	federationMinMembersToKick: number
	federationDisbandThreshold: number
	federationAcceptanceMemberVote: number
	inviteMinCohesion: number
	minMembers: number
	freeMembers: number
	federationProposeThreshold: number
	federationLawSupportThreshold: number
	federationVoteResubmitDelay: number
	federationAllAiLeaderWeightFactor: number
	federationWeightCohesionFactor: number
	failedVote: number
	failedVoteHalfPrice: number
	leaderPowerThreshold: number
	loyalistLaws: string[]
}

export type FederationsTable = {
	types: FederationTypeRow[]
	perks: FederationPerkRow[]
	laws: FederationLawRow[]
	constants: [FederationConstants]
}

export type SubjectRuleMode = "none" | "defensive" | "offensive" | "all"

export type SubjectDiplomacy = "none" | "no-vote" | "full"

export type SubjectGate = "regular" | "corporate" | "awakened" | "scripted" // M34

export type SubjectWeightKind = "ethic" | "has-rivals" | "holds-not-candidate" | "candidate-specialist" // M34

export type SubjectWeightModifier = {
	kind: SubjectWeightKind
	value: string
	add: number
	factor: number
}

export type SubjectWeight = {
	base: number
	modifiers: SubjectWeightModifier[]
}

export type SubjectSubsidy = {
	share: number
	resources: string[]
}

export type SubjectTermValue = {
	term: string
	value: string
	loyalty: number
}

export type NavalCapacityTerm = "unmodified" | "satrapy" | "relic-satrapy"

export type SubjectEthicAcceptance = {
	ethic: string
	value: number
}

export type SubjectPresetRow = {
	id: string
	parent: string
	hidden: boolean
	specialist: string
	overlord: SubjectGate
	awakenedEthic: string
	subsidies: SubjectSubsidy[]
	integrable: boolean
	techRatioMin: number
	techRatioMax: number
	holdingsLimit: number
	terms: SubjectTermValue[]
	firstCooldown: boolean
	initialLoyaltyShift: number
	forcedLoyalty: number
	hasForcedLoyalty: boolean
	access: boolean
	sensors: boolean
	navalCapacity: NavalCapacityTerm
	overlordWeight: SubjectWeight
	subjectWeight: SubjectWeight
	monthlyLoyalty: number
	termAcceptance: number
	ethicAcceptance: SubjectEthicAcceptance[]
	joinsOverlordWars: SubjectRuleMode
	joinsSubjectWars: SubjectRuleMode
	expand: string
	diplomacy: SubjectDiplomacy
	protectorate: boolean
	subjectModifiers: ModifierEntry[]
	overlordInfluence: number
}

export type SpecialistLevelRow = {
	experienceNeeded: number
	mainModifiers: ModifierEntry[]
	extraModifiers: ModifierEntry[]
	overlordModifiers: ModifierEntry[]
}

export type SpecialistRow = {
	id: string
	preferredEthic: string
	opposedEthic: string
	conversionMonths: number
	levels: SpecialistLevelRow[]
}

export type SubjectConstants = {
	integrateSubjectMinDays: number
	subjectsIntegrationCap: number
	subjectIntegrationBaseProgress: number
	subjectIntegrationCostBase: number
	subjectIntegrationCostPerPop: number
	subjectIntegrationCostPerPlanet: number
	subjectLoyaltyRelationFactor: number
	subjectLoyaltyRelationSubtract: number
	subjectLoyaltyRelativePowerFactor: number
	subjectLoyaltyRelativePowerSubtract: number
	subjectMonthlyLoyaltyIntegration: number
	subjectMonthlyLoyaltyOpinionMultiplier: number
	subjectLoyaltyMax: number
	subjectLoyaltyMin: number
	subjectXpLoyaltyMultiplier: number
	subjectTypeConversionMatchesPreferredEthicSpeedFactor: number
	subjectTypeConversionMatchesFanaticPreferredEthicSpeedFactor: number
	subjectTypeConversionNoPreferredEthicSpeedFactor: number
	subjectTypeConversionOppositeEthicSpeedFactor: number
	subjectTypeConversionFanaticOppositeEthicSpeedFactor: number
	negotiateAgreementAcceptanceOpinionFactor: number
	vassalizationAcceptanceOverlord: number
	vassalizationAcceptanceProtectorateMult: number
	vassalizationAcceptanceProtectorateMax: number
	vassalizationAcceptanceNumPops: number
	vassalizationAcceptancePowerDifferenceMin: number
	vassalizationAcceptancePowerDifferenceMult: number
	vassalizationAcceptancePowerDifferenceMax: number
	vassalizationAcceptanceAttitudeAlliance: number
	vassalizationAcceptanceAttitudeCoexist: number
	vassalizationAcceptanceAttitudeAttack: number
	vassalizationAcceptanceOtherAttitude: number
	vassalizationAcceptanceDistanceMult: number
	agreementChangeCooldownMonths: number
	agreementLoyaltyDeltaMult: number
	agreementProposeInfluenceCost: number
	agreementDenyAsSubjectInfluenceCost: number
	agreementDenyAsOverlordInfluenceCost: number
	basePlanetSubjectHoldingBuildingSlots: number
	maxPlanetSubjectHoldingBuildingSlots: number
	aiMinHoldingWorthToBuild: number
	protectorateTechThreshold: number
	newlySubjugatedMonthlyLoyalty: number
	newlySubjugatedYears: number
	conversionUpkeepInfluence: number
	independencePowerRatio: number
	powerBandEdges: [number, number, number, number]
}

export type SubjectsTable = {
	presets: SubjectPresetRow[]
	specialists: SpecialistRow[]
	constants: [SubjectConstants]
}

export type HoldingRequirementKind = // M34
	| "capital"
	| "min-pops"
	| "overlord-organic"
	| "overlord-hive"
	| "overlord-machine"
	| "overlord-civic"
	| "not-overlord-civic"
	| "overlord-origin"
	| "overlord-tech"
	| "subject-specialist"
	| "not-subject-civic"
	| "not-subject-origin"
	| "not-subject-machine"

export type HoldingRequirement = {
	kind: HoldingRequirementKind
	value: string
}

export type HoldingAmount = {
	resource: string
	amount: number
}

export type HoldingSlot = {
	job: string
	slots: number
	gestalt: "any" | "yes" | "no"
}

export type HoldingEthicLoyalty = {
	ethic: string
	present: boolean
	value: number
}

export type HoldingRow = {
	id: string
	buildDays: number
	cost: HoldingAmount[]
	upkeep: HoldingAmount[]
	produces: HoldingAmount[]
	limit: "planet" | "empire"
	requires: HoldingRequirement[]
	loyalty: number
	loyaltyBy: HoldingEthicLoyalty[]
	jobs: HoldingSlot[]
	modifiers: ModifierEntry[]
}

export type HoldingJobRow = {
	id: string
	subjectProduces: HoldingAmount[]
	subjectUpkeep: HoldingAmount[]
	overlordProduces: HoldingAmount[]
	overlordUpkeep: HoldingAmount[]
}

export type HoldingsTable = {
	holdings: HoldingRow[]
	jobs: HoldingJobRow[]
}

export type EmperorModifiers = {
	charter: ModifierEntry[]
	isd: ModifierEntry[]
	concessions: ModifierEntry[][]
}

export type ResolutionEffect =
	| { kind: "set-flag"; flag: string; days: number }
	| { kind: "clear-flag"; flag: string; days: number }
	| { kind: "council-size"; value: number }
	| { kind: "council-veto"; value: boolean }
	| { kind: "focus-reset"; value: boolean }
	| { kind: "permanent-seat"; value: boolean }
	| { kind: "denounce"; days: number }
	| { kind: "immunity"; value: boolean }
	| { kind: "set-custodian"; value: boolean }
	| { kind: "end-custodian"; value: boolean }
	| { kind: "extend-term"; value: number }
	| { kind: "perpetual-term"; value: boolean }
	| { kind: "declare-crisis"; value: boolean }
	| { kind: "repeal-crisis"; value: boolean }
	| { kind: "form-empire"; value: boolean }
	| { kind: "charter"; value: boolean }
	| { kind: "crusade"; value: boolean }
	| { kind: "pax"; value: boolean }
	| { kind: "isd"; value: boolean }

export type TriggeredModifier = {
	when: Predicate
	modifiers: ModifierEntry[]
}

export type TargetRule = "none" | "immunity" | "immunity-repeal" | "denounce" | "castigate" | "seat" | "unseat" | "nominate-custodian" | "unseat-custodian" | "declare-crisis" | "repeal-crisis" | "charter" | "revoke-charter" | "crusade"

export type ResolutionRow = {
	id: string
	category: string
	cost: number
	repeal: boolean
	harmful: boolean
	cancels: string[]
	modifiers: ModifierEntry[]
	effects: ResolutionEffect[]
	triggered: TriggeredModifier[]
	sanction: number
	targetRule: TargetRule
	hasBreach: boolean
	potential: Predicate
	allow: Predicate
	active: Predicate
	breach: Predicate
	weight: Weight
}

export type CommunityConstants = {
	relativePowerSuperior: number
	relativePowerOverwhelming: number
	relativePowerFleetMult: number
	relativePowerEconomyMult: number
	relativePowerTechMult: number
	econPowerCostDiv: number
	resolutionTargetOpinionMinFactor: number
	resolutionTargetOpinionBaseFactor: number
	resolutionTargetOpinionMaxFactor: number
	resolutionVoteProposeThreshold: number
	resolutionVoteAbstainThreshold: number
	resolutionVoteSupportThreshold: number
	resolutionVoteVetoThreshold: number
	resolutionProposerOpinionMinFactor: number
	resolutionProposerOpinionBaseFactor: number
	resolutionProposerOpinionMaxFactor: number
	councilDiplomacyWeightModifier: number
	categoryVoteCooldown: number
	vetoCooldown: number
	defaultVetoCostMult: number
	joinCommunityInfluenceCost: number
	leaveCommunityMinInfluenceCost: number
	leaveCommunityMaxInfluenceCost: number
	leaveCommunityInfluenceCostFactor: number
	leftCommunityModifierTimer: number
	formationMetEmpires: number
	resolutionVoteEmergencyThreshold: number
	galacticEmpireBaseAuthority: number
	galacticEmpireMaxAuthority: number
	resolutionVoteFreezeThresholdDelta: number
	resolutionUseFavorsThresholdDelta: number
	favorCap: number
	favorsPerResolutionCap: number
	borrowedDiploWeightFavorMult: number
	borrowFavorCost: number
	maxSupportPercentageForFavorsSupporting: number
	minSupportPercentageForFavorsOpposing: number
	resolutionVoteTimer: number
	resolutionVotePrematureTimer: number
	senateRecessTimer: number
	changeVoteCooldown: number
	emergencyMeasuresCooldown: number
	communityFreezeResolutionMonths: number
	defaultCouncilEmergencyMeasures: boolean
	freezeResolutionCost: number
	endSenateSessionCost: number
	techPowerCostDiv: number
	techBasePower: number
	diplomacyWeightEconomyFactor: number
	diplomacyWeightTechnologyFactor: number
	diplomacyWeightNavalFactor: number
	diplomacyWeightPopBase: number
	diplomacyWeightPopHappiness: number
	diplomacyWeightGestaltWeight: number
	weightPopUnit: number
	flagDays: number
	weightModifierDays: number
	passedWeight: number
	failedWeight: number
	custodianTermDays: number
	formationMinPlayable: number
	formationCommsFirst: number
	formationCommsRetry: number
	formationVoteDays: number
	formationRetryDays: number
	inviteFirstDays: number
	inviteRepeatDays: number
	invitePendingDays: number
	inviteDecadeDays: number
	coronationInfluence: number
	federationExitDays: number
	sparkMaxAuthority: number
	sparkInvalidAuthority: number
	sparkNetworkLoss: number
	sparkAbortDays: number
	rebelCohesion: number
	rebelExperience: number
	loyalistCohesion: number
	disruptionAuthority: number
	victoryAuthority: number
	formerRebelDays: number
	formerLoyalistDays: number
	formerEmperorDays: number
	defendAuthority: number
	abandonAuthority: number
	defendDelayDays: number
	weakenAuthority: number
	weakenNetworkLoss: number
	seditionAuthority: number
	stalledDays: number
	stalledDelayDays: number
	randomEventNone: number
	randomEventCooldownDays: number
	seditionCriticalWeight: number
	seditionGenericWeight: number
	formerRebelWeight: number
	formerLoyalistWeight: number
	formerEmperorWeight: number
}

export type FocusReward = {
	resource: string
	amount: number
}

export type FocusRow = {
	id: string
	potential: Predicate
	trigger: Predicate
	rewards: FocusReward[]
	effects: ResolutionEffect[]
}

export type FormationTable = {
	homicidalCivics: string[]
	vote: { aye: Weight; nay: Weight }
	invite: { aye: Weight; nay: Weight }
}

export type CrisisStageRow = {
	type: string
	from: number
	to: number
	cmp: Comparator
	value: number
	months: number
	event: string
}

export type CommunityTable = {
	crisisStages: CrisisStageRow[]
	resolutions: ResolutionRow[]
	constants: [CommunityConstants]
	custodian: ModifierEntry[]
	emperorModifiers: EmperorModifiers
	formation: FormationTable
	focuses: FocusRow[]
}

export type WarGoalKind =
	| "war-in-heaven" // M52
	| "conquest"
	| "subjugation"
	| "humiliation"
	| "ideology"
	| "independence"
	| "end-threat"
	| "overlordship"
	| "cleansing"
	| "absorption"
	| "assimilation"
	| "end-threat-swarm"
	| "end-threat-assimilators"
	| "fe-humiliation"
	| "fe-cleanse-border-worlds"
	| "ae-domination"
	| "ae-total-war"
	| "end-threat-ae"
	| "end-threat-vs-ae-subjugation"
	| "plunder-raid"
	| "wipe-them-out"
	| "end-threat-crisis"
	| "declared-crisis" // M43c
	| "imperial-crusade" // M51c
	| "civil-war-loyalists" // M51d
	| "civil-war-rebels" // M51d
	| "restore-the-community" // M51d
	| "seize-council-seat" // M51e
	| "imperial-rebuke" // M51e
	| "humiliation-imperium" // M51e
	| "bring-into-the-fold" // M51e
	| "bring-into-the-fold-corporate" // M51e
	| "colossus" // M32
	| "end-threat-colossus" // M32
	| "nomad-raid" // M38f
	| "expel-nomads" // M38f
	| "raid-contract" // M38f

export type CasusBelliId = "claim" | "subjugation" | "humiliation" | "ideology" | "independence" | "containment" | "event" | "purification" | "hunger" | "sublimation" | "fe-punishment" | "ae-total-war" | "pirate-raid" | "existential-expulsion" | "colossus" | "stop-colossus" | "galactic-empire" | "trial-of-advancement" | "imposed-inclusion" | "nomad-raid" | "expel-nomads" | "nomad-raid-contract" // M32, M51d, M51e, M38f

export type CasusBelliRow = {
	id: CasusBelliId
	proxyCost: number
	civics: string[]
	potential: Predicate
	valid: Predicate
}

export type WarGoalRow = {
	id: WarGoalKind
	casusBelli: CasusBelliId
	defenderGoal: WarGoalKind | ""
	totalWar: boolean
	defenderDefault: boolean
	releaseOccupiedOnStatusQuo: boolean
	surrenderAcceptance: number
	warExhaustion: number
	threatMultiplier: number
	threatOnAccept: number
	threatOnStatusQuo: number
	forbiddenPeaceOffers: string[]
	paxGalactica: boolean
	againstEmperor: boolean
	againstCustodian: boolean
	againstDeclared: boolean
	protectsMembers: boolean
	claimsAll: boolean
	totalWarBlocked: boolean
	potential: Predicate
	target: Predicate
	weight: Weight
}

export type WarConstants = {
	warExhaustionArmyKilledMult: number
	surrenderAcceptanceLowest: number
	truceDays: number
	warExhaustionNavalCapAdd: number
	warExhaustionShipKilledMult: number
	warExhaustionPassiveWarSizeDiv: number
	warExhaustionPassiveGainCutoff: number
	warExhaustionFromUnitsCutoff: number
	warExhaustionHighThreshold: number
	warExhaustionFullOccupationAttrition: number
	enforceStatusQuoMonths: number
	occupationBaseValue: number
	occupationPlanetValue: number
	occupationPopValue: number
	occupationStarbaseValue: number
	peaceWarExhaustionFactor: number
	peaceOccupationFactor: number
	peaceStatusQuoFactor: number
	peaceHighWeStatusQuoFactor: number
	peaceStaleWarStatusQuoFactor: number
	staleWarTimer: number
	peaceDemandSurrenderFactor: number
	peaceDefendingClaimSystemFactor: number
	peaceDefendingClaimStarbaseFactor: number
	peaceDefendingClaimPlanetFactor: number
	peaceRelativeNavyStrengthFactor: number
	enemyFleetPowerMult: number
	enemyArmyPowerMult: number
	passiveYearlyFit: number
	humiliatedDays: number
	humiliationInfluence: number
	declaredWarOpinionDays: number
}

export type WarTable = {
	casusBelli: CasusBelliRow[]
	warGoals: WarGoalRow[]
	constants: [WarConstants]
	humiliatedModifiers: ModifierEntry[]
	hopelessModifiers: ModifierEntry[]
}

export type RevoltApproachId = "do-nothing" | "distribute-amenities" | "crackdown"

export type RevoltApproachRow = {
	id: RevoltApproachId
	aiWeight: number
	aiFactors: number[]
	amenities: number
	soldierStability: number
	soldierTradeUpkeep: number
	upkeepConsumerGoods: number
	upkeepUnity: number
}

export type UnrestConstants = {
	startStability: number
	highStability: number
	joinStability: number
	lowStabilityFactor: number
	highStabilityFactor: number
	garrisonThreshold: number
	garrisonRound: number
	garrisonDivide: number
	garrisonMax: number
	minPops: number
	ownerChangeDays: number
	unemployedThreshold: number
	unemploymentTerm: number
	purgeTerm: number
	purgeFullTerm: number
	purgeFullShare: number
	restlessNeighborMinPops: number
	restlessNeighborTerm: number
	loyalNeighborMinPops: number
	loyalNeighborTerm: number
	starbaseAboveStarportTerm: number
	citadelTerm: number
	smallPlanetPops: number
	smallPlanetTerm: number
	strongPlanetPops: number
	strongPlanetTerm: number
	confirmDays: number
	confirmSpreadDays: number
	pulseDays: number
	joinMaxJumps: number
	joinSpeciesShare: number
	joinerTerm: number
	joinerTermMax: number
	successCooldownDays: number
	garrisonHealthDivisor: number
	cooldownDays: number
	revoltFleetShare: number
}

export type ShortageResourceId = "energy" | "minerals" | "food" | "consumer-goods" | "alloys" | "nebular-gas" | "lattice-crystals" | "volatile-particulates"

export type ShortageResourceRow = {
	id: ShortageResourceId
	situation: string
}

export type ShortageConstants = {
	progressBase: number
	progressMult: number
	progressMax: number
	bailoutYearsPerStep: number
	bailoutScaleBase: number
	bailoutScaleMax: number
	defaultedYears: number
	defaultedShipLossShare: number
}

export type ShortageDefaulted = {
	modifiers: ModifierEntry[]
}

export type ShortagesTable = {
	resources: ShortageResourceRow[]
	defaulted: [ShortageDefaulted]
	constants: [ShortageConstants]
}

export type UnrestTable = {
	approaches: RevoltApproachRow[]
	constants: [UnrestConstants]
}

export type SituationOpKind = "add-resource" | "add-modifier" | "start-situation" | "destroy" | "set-flag" | "spawn-event" | "scripted" | "abort" | "set-approach" | "remove-flag" | "add-progress" | "add-monthly-resource" | "set-country-flag" | "remove-country-flag" // M40

export type SituationOpRow = {
	op: SituationOpKind
	name: string
	amount: number
	scaled: boolean
	days: number
	floor: number
	cap: number
	guard: Predicate
	group: number
	branch: number
	weight: number
	target: boolean
}

export type SituationEffectRow = {
	when: Predicate
	archetype: string
	target: boolean
	modifiers: ModifierEntry[]
}

export type SituationResourceKind = "upkeep" | "produces" | "cost"

export type SituationResourceRow = {
	kind: SituationResourceKind
	resource: string
	amount: number
	multiplier: string
	when: Predicate
}

export type SituationStageRow = {
	id: string
	end: number
	sectionWeight: number
	onFirstEnter: SituationOpRow[]
	effects: SituationEffectRow[]
	resources: SituationResourceRow[]
}

export type SituationStageBonus = {
	stage: number
	add: number
}

export type SituationApproachRow = {
	id: string
	isDefault: boolean
	potential: Predicate
	allow: Predicate
	aiBase: number
	aiStageBonus: SituationStageBonus[]
	aiWeight: Weight
	effects: SituationEffectRow[]
	resources: SituationResourceRow[]
}

export type SituationTermOp = "add" | "subtract" | "mult"

export type SituationTermRow = {
	desc: string
	op: SituationTermOp
	amount: number
	value: string
	checks: string[]
	when: Predicate
}

export type SituationMonthlyRow = {
	base: number
	native: string
	terms: SituationTermRow[]
}

export type SituationMonthlyEvent = {
	weight: number
	event: string
}

export type SituationScope = "country" | "colony"

export type SituationRow = {
	id: string
	key: string
	file: string
	line: number
	status: string
	scope: SituationScope
	startValue: number
	initialProgress: number
	bidirectional: boolean
	permanent: boolean
	sectionWeights: boolean
	potential: Predicate
	abortWhen: Predicate
	monthly: SituationMonthlyRow
	stages: SituationStageRow[]
	approaches: SituationApproachRow[]
	monthlyEvents: SituationMonthlyEvent[]
	monthlyNull: number
	lostTarget: boolean
	effects: SituationEffectRow[]
	onStart: SituationOpRow[]
	onComplete: SituationOpRow[]
	onFail: SituationOpRow[]
	onAbort: SituationOpRow[]
}

export type SituationEventOption = {
	when: Predicate
	aiWeight: number
	ops: SituationOpRow[]
}

export type SituationEventRow = {
	id: string
	when: Predicate
	immediate: SituationOpRow[]
	options: SituationEventOption[]
	after: SituationOpRow[]
}

export type SituationStartSource = "colony-age" | "country-five-year" | "colony-yearly" | "origin" | "decision" | "enclave-founded" | "game-start"

export type SituationStartRow = {
	id: string
	type: string
	source: SituationStartSource
	event: string
	action: string
	years: number
	weight: number
	total: number
	multiplier: Weight
	when: Predicate
	note: string
}

export type SituationModifierRow = {
	id: string
	modifiers: ModifierEntry[]
}

export type SituationsTable = {
	situations: SituationRow[]
	events: SituationEventRow[]
	starts: SituationStartRow[]
	modifiers: SituationModifierRow[]
}

export type OperationId =
	| "gather-information"
	| "diplomatic-incident"
	| "extort-favors"
	| "smear-campaign"
	| "steal-technology"
	| "sabotage-starbase"
	| "spark-rebellion"
	| "weaken-galactic-empire" // M51e
	| "target-seditionists" // M51e
	| "procure-dna" // M36

export type IntelCategory = "government" | "diplomacy" | "economy" | "technology" | "military"

export type IntelLevelRow = {
	id: number
	min: number
	max: number
} & Record<IntelCategory, number>

export type OperationRow = {
	id: OperationId
	influence: number
	energy: number
	spyPower: number
	stages: number
	difficulty: number
}

export type EspionageConstants = {
	espionageOperationBaseRollFrequency: number
	espionageOperationSuccessScore: number
	espionageOperationDiceRollMin: number
	espionageOperationDiceRollMax: number
	intelCap: number
	intelYearlyDecrease: number
	intelYearlyIncrease: number
	intelFromTrustMultiplier: number
	intelFromCommunications: number
	intelFromNonAggressionPact: number
	intelFromGalacticCommunity: number
	intelFromGalacticCustodian: number
	intelFromGalacticEmperor: number
	intelFromGalacticEmperorHeightenedSecurity: number
	intelFromCommercialPact: number
	intelFromMigrationPact: number
	intelFromGuarantee: number
	intelFromDefensivePact: number
	intelFromResearchAgreement: number
	intelFromEmbassy: number
	intelFromBeingSubject: number
	intelFromBeingOverlord: number
	spyNetworkLevels: number
	spyNetworkMaxLevels: number
	spyNetworkEncryptionDecryptionLevelsEffect: number
	spyNetworkEncryptionDecryptionLevelsMin: number
	spyNetworkEncryptionDecryptionLevelsMax: number
	spyNetworkMaxEnvoysCount: number
	spyNetworkDailyEnvoyScore: number
	spyNetworkSprawlScoreScale: number
	spyNetworkBaseLevelScore: number
	spyNetworkPerLevelScore: number
	spyNetworkMonthlyDecay: number
	spyNetworkEncryptionDecryptionBonusMult: number
	spyNetworkEncryptionDecryptionBonusMin: number
	spyNetworkEncryptionDecryptionBonusMax: number
	estimateError: number
	infiltrationDiceScale: number
	levelRollDivisor: number
	opIntelGain: number
	opStealTechShare: number
	opDetectionRoll: number
	opDetectionTrustLoss: number
	opExtortInfluence: number
	daysPerMonth: number
	daysPerYear: number
}

export type EspionageTable = {
	levels: IntelLevelRow[]
	operations: OperationRow[]
	constants: [EspionageConstants]
}

export type GestaltKind = "hive" | "machine"

export type DroneKindRow = { produces: Record<string, number>; upkeep: Record<string, number> }

export type GrantDiet = "food" | "machine" | "lithoid" | "infernal"

export type StartGrantRow = {
	group: GrantDiet | "always" | "regular"
	resources: Record<string, number>
}

export type DroneJobRow = {
	id: string
	mirrors: string[]
	kinds: Record<GestaltKind, DroneKindRow>
	amenities: number
	swaps: JobSwap[]
}

export type GestaltCitizenshipRow = {
	civic: string
	source: string
	stratum: string
	purge: string
}

export type GestaltConstants = {
	amenitiesLow: number
	amenitiesHigh: number
	housingLow: number
	outputLow: number
	outputHigh: number
	machineHabitabilityFloor: number
	machineWorldHabitability: number
	machineLeaderLifespan: number
	assemblyBase: number
	overcrowdingNoAssembly: number
	overcrowdingNoAssemblyAbsolute: number
	assemblyWhenOvercrowded: number
	authorityPoints: number
	replicatorPoints: number
	roboticistPoints: number
	processingResearchPerJob: number
	bioTrophyUnity: number
}

export type GestaltTable = {
	jobs: DroneJobRow[]
	citizenship: GestaltCitizenshipRow[]
	constants: [GestaltConstants]
}

export type MegastructureSite = "star" | "planet" | "system"

export type SiteRule =
	| "inside-border"
	| "surveyed-system"
	| "no-other-megastructure"
	| "one-per-empire"
	| "planet-not-habitable"
	| "planet-major"
	| "capital-system"
	| "no-colonizable-planets"
	| "no-colonies"
	| "single-star"
	| "no-exotic-star"
	| "no-black-hole"
	| "black-hole"
	| "has-planets"
	| "no-habitat-in-system"
	| "no-relay-in-system"
	| "no-seal-in-system" // M46g
	| "neutron-or-pulsar"
	| "no-solar-shell"
	| "no-arc-furnace-in-system"
	| "arc-furnace-limit"
	| "molten-planet"
	| "own-colony" // M33
	| "no-megastructure-on-planet" // M33
	| "no-ring-on-planet" // M33
	| "not-artificial" // M33
	| "system-pop-amount" // M39
	| "citadel-limit" // M47
	| "swarm-limit" // M47
	| "stable-star" // M43d
	| "star-station-deposit" // M47

export type StageCompletion = "none" | "ring-sections" | "ring-segment" | "habitat" | "gate-active" | "relay-active" | "catapult-active" | "orbital-ring" | "citadel" | "dyson-gun-active" | "crucible" | "shroud-seal" // M33, M47, M43c

export type MegastructureStage = {
	id: string
	family: string
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	produces: Record<string, number>
	prerequisites: string[]
	upgradeFrom: string[]
	modifiers: ModifierEntry[]
	reach: number
	shipyardCapacity: number
	onComplete: StageCompletion
	potential: Predicate
}

export type MegastructureFamily = {
	id: string
	site: MegastructureSite
	rules: SiteRule[]
	aiWeight: number
}

export type OverclockRow = { // M47
	id: string
	stage: string
	group: string
	produces: Record<string, number>
	energyUpkeepMult: number
	switchCost: Record<string, number>
	aiWeight: number
	potential: Predicate
	upkeep: Record<string, number> // M43c
	modifiers: ModifierEntry[] // M43c
}

export type MegastructuresTable = {
	megastructureStages: MegastructureStage[]
	families: MegastructureFamily[]
	overclocks: OverclockRow[] // M47
	constants: {
		megastructureLimit: number
		habitatBaseDistricts: number
		habitatMajorShare: number
		ringSections: number
		arcFurnaceBaseLimit: number
		relayCapitalWeight: number
		relayColonyWeight: number
		relayNeighborWeight: number
		buildSpeedFloor: number
		archiveMinPopAmount: number // M39
		overclockCooldown: number // M47
		gunCooldownDays: number // M47
		gunTargetLockDays: number // M47
		gunMinEnergy: number // M47
		gunDevastationEnergy: number // M47
		gunDevastation: number[]
		gunShieldedDevastation: number[]
		gunDamageDivisors: number[] // M47
		gunCatapultJumps: number // M47
	}[]
}

export type TerraformLink = {
	id: string
	from: string
	to: string
	cost: Record<string, number>
	days: number
	prerequisites: string[]
	potential: Predicate
	clearBlockers: boolean
	rerollDeposits: boolean
	special: boolean
	aiWeight: number
	gated: boolean // M50
}

export type TerraformConstants = { inhabitedTech: string } // M50

export type TerraformTable = { terraformLinks: TerraformLink[]; constants: TerraformConstants[] }

export type EventLevelRow = { id: number; weight: number }

export type EventResearchDayRow = { id: number; days: number }

export type EventSiteRow = { id: string; stages: number; difficulties: number[] }

export type EventStance = "careful" | "bold" | "reverent" | "share" | "guarded" | "friendly" | "cautious" | "hostile"


export type EventConstants = {
	spawnChance: number
	spawnIncrement: number
	successExperience: number
	stageExperience: number
	diceMin: number
	diceMax: number
	digScore: number
	digDays: number
	contactDiceMin: number
	contactDiceMax: number
	contactScore: number
	contactDays: number
	insightOneScore: number
	insightTwoScore: number
	insightOneReward: number
	insightTwoReward: number
	specialStarMult: number
	failBase: number
	archaeologyChance: number
	clueOneScore: number
	clueTwoScore: number
	firstContactLevel: number
	finalStageLevelBonus: number
	levelTierBonus: number
	rewardMonthsMin: number
	rewardMonthsMax: number
	techShareMin: number
	techShareMax: number
	modifierYears: number
	modifierMin: number
	modifierMax: number
	incomeFloor: number
	shipAlloyMonths: number
	leaderLevelMin: number
	leaderLevelMax: number
	ethicStep: number
	ethicFloor: number
	riskAverseLossMult: number
	valueTechMonths: number
	valueDepositMonths: number
	valueBlockerMonths: number
	valueShipMonths: number
	valueLeaderMonths: number
	daysPerYear: number
}

export type EventRulesTable = {
	anomalyLevels: EventLevelRow[]
	researchDays: EventResearchDayRow[]
	sites: EventSiteRow[]
	constants: EventConstants[]
}

export type EventRewardSpec =
	| { kind: "resources"; resource: string }
	| { kind: "tech" }
	| { kind: "modifier"; key: string; sign: 1 | -1 }
	| { kind: "deposit" }
	| { kind: "blocker" }
	| { kind: "ship" }
	| { kind: "leader" }
	| { kind: "story"; ops: StoryOp[] }
	| { kind: "nothing" }

export type EventRewardKind = EventRewardSpec["kind"]

export type EventOutcomeTemplate = {
	weight: number
	tier: 0 | 1 | 2
	reward: EventRewardSpec
}

export type EventOptionTemplate = {
	stance: EventStance
	ethics: Record<string, number>
	outcomes: EventOutcomeTemplate[]
}

export type EventStepTemplate = { options: EventOptionTemplate[] }

export type EventChainKind = "anomaly" | "archaeology" | "first-contact" | "project"

export type EventChainTemplate = {
	id: string
	kind: EventChainKind
	subject: string
	steps: EventStepTemplate[]
}

export type EventTemplatesTable = {
	anomaly: EventChainTemplate[]
	archaeology: EventChainTemplate[]
	firstContact: EventChainTemplate[]
}

export type EventSubjectText = { id: string; noun: string; detail: string }

export type EventPhrasesTable = {
	placeStarts: string[]
	placeEnds: string[]
	starNames: Record<string, string>
	anomalyOpenings: string[]
	siteOpenings: string[]
	projectOpenings: string[]
	contactOpenings: string[]
	stageNotes: string[]
	finalNotes: string[]
	followUps: string[]
	contactFollowUps: string[]
	questions: string[]
	failures: string[]
	stances: Record<string, string[]>
	rewards: Record<string, string[]>
	resourceNames: Record<string, string>
	modifierNames: Record<string, string>
	subjects: EventSubjectText[]
}

export type FallenTypeRow = {
	id: string
	personality: string
	ethic: string
	authority: string
	civics: string[]
	archetype: SpeciesArchetype
	extraTraitPoints: number
	weight: number
	resources: Record<string, number>
}

export type FallenFleetRow = {
	type: string
	ship: string
	weight: number
	max: number
}

export type FallenDesignRow = {
	id: string
	owner: string
	ship: string
	section: string
	computer: string
	reactor: string
	thruster: string
	sensor: string
	ftl: string
	weapons: string[]
	craft: string[]
	utilities: string[]
	hullRegen: number
	armorRegen: number
	rangeMult: number
}

export type ShipClassGroup = "fallen" | "marauder" | "monster" | "fauna" | "crisis-swarm" | "crisis-machine" | "crisis-dimensional" | "crisis-gray-goo" | "crisis-synth-queen" // M52 M41

export type ShipClassRow = {
	id: string
	group: ShipClassGroup
	hull: "corvette" | "destroyer" | "cruiser" | "battleship" | "titan"
	hp: number
	speed: number
	navalSize: number
	evasionAdd: number
	armorAdd: number
}

export type CrisisKindId = "swarm" | "machine" | "dimensional" | "gray-goo" | "synth-queen" // M52 M41

export type CrisisTypeRow = {
	id: CrisisKindId
	weight: number // M41
	archetype: "machine" | "biological"
	group: ShipClassGroup
	mix: { ship: string; weight: number }[]
	trigger: "end-game" | "lcluster-hook"
	hook: string
	layout: "system" | "lcluster" | "queen"
	reinforce: "home" | "gates" | "none"
	harm: "conquer" | "devastate" | "storm"
	victory: "fleets" | "factory"
	techTier: number
}

export type ShipCountRow = { ship: string; count: number }

export type TributeTierRow = {
	maxIncome: number
	cost: number
	raidedCost: number
	hitEnergy: number
	hitMinerals: number
	hitFood: number
}

export type RaidFleetRow = {
	beforeYear: number
	fleet: ShipCountRow[]
}

export type MercenaryFleetRow = {
	id: "large" | "medium" | "small"
	allow: number
	cost: number
	fleet: ShipCountRow[]
}

export type AuxiliaryFleetRow = {
	id: "small" | "medium" | "large" | "very-large"
	fleet: ShipCountRow[]
}

export type MarauderTables = {
	tributes: TributeTierRow[]
	raidFleets: RaidFleetRow[]
	mercenaries: MercenaryFleetRow[]
	khanFleets: { first: ShipCountRow[]; second: ShipCountRow[]; marauder: ShipCountRow[] }
	garrisonFleet: ShipCountRow[]
	auxiliaries: AuxiliaryFleetRow[]
}

export type GrayGooRoamerRow = {
	mothershipAboveDifficulty: number
	interdictors: number
}

export type GrayGooTable = {
	fleet: ShipCountRow[]
	roamers: GrayGooRoamerRow[]
	garrisonFleets: number
	waveDays: number
	factoryReinforceFleets: number
}

export type MarauderClanRow = {
	id: string
	clan: number
	ethicWeights: Record<string, number>
	civics: string[]
	traits: string[]
	fleet: { ship: string; count: number }[]
}

export type ActorModifierRow = {
	id: "base" | "decadence" | "crisis"
	values: { key: string; value: number }[]
}

export type ActorConstants = {
	wormholeMinJumps: number
	actorStockFloor: number
	plunderEnergy: number
	plunderMineralsPerPlanet: number
	crisisReinforceFleets: number
	awakenedFleetMax: number
	midGameStartDefault: number
	endGameStartDefault: number
	decadenceStart: number
	decadenceChance: number
	decadenceIncrease: number
	decadenceMax: number
	fallenEmpireRepeatableTechs: number
	techCostMultFallenEmpire: number
	fallenEmpireStrengthScaleDefault: number
	crisisThreatThresholdUpper: number
	crisisThreatThresholdLower: number
	crisisMilitaryPowerMultDefault: number
	crisisMilitaryPowerMultCrisisFighter: number
	crisisMilitaryPowerMultInhabitedSystem: number
	crisisMilitaryPowerMultOwnSystem: number
	crisisMilitaryPowerMultDesperation: number
	crisisNavySizeLimit: number
	antiCrisisNavySizeLimit: number
	fallenTechTier: number
	marauderTechTier: number
	guardianTechTier: number
	borderJumps: number
	crisisSpawnFleets: number
	crisisReinforceDays: number
	crisisEarlyYears: number
	crisisRegularYears: number
	sleepersMeanYears: number
	sleepersOwnPower: number
	sleepersRivalPower: number
	sleepersFederationPower: number
	sleepersStrongPower: number
	sleepersStrongFactor: number
	sleepersTwoFactor: number
	sleepersThreeFactor: number
	sleepersManyFactor: number
	sleepersFallenWorldFactor: number
	raidStartYears: number // M52
	raidPulseWeight: number
	raidPulseNoneWeight: number
	raidCooldownDays: number
	recentlyRaidedDays: number
	raidWithdrawDays: number
	raidKillDays: number
	raidPopsKilled: number
	raidServitorPopsKilled: number
	raidPopsCeiling: number
	raidRetreatPowers: number[]
	contactSpreadMonths: number
	hireRaidMinYears: number
	hireRaidMinEnergy: number
	hireRaidWeight: number
	hireRaidNoneWeight: number
	raidCost: number
	hiredRaidTargetDays: number
	mercMinMidYears: number
	mercMinEnergy: number
	mercFleetWeight: number
	mercNoneWeight: number
	mercContractDays: number
	mercHirerCooldownDays: number
	mercRebuildDays: number
	mercRebuildRandomDays: number
	mercAvailableMidYears: number
	mercAvailableWeight: number
	mercAvailableNoneWeight: number
	khanFleetPowerCaps: number[]
	khanCapBaseDifficulty: number
	khanMeanYears: number
	khanMidYears: number
	khanLateYears: number
	khanLateFactor: number
	khanPairFactor: number
	khanTrioFactor: number
	khanReinforceFirstDays: number
	khanReinforceDays: number
	khanReturnDays: number
	khanReturnRandomDays: number
	khanSplinterDays: number
	khanSplinterRandomDays: number
	khanOldAgeDays: number
	khanOldAgeRandomDays: number
	khanNoDieDays: number
	khanOtherDeathChance: number
	satrapyMeanYears: number
	satrapyMinLost: number
	satrapyLostHalf: number
	satrapyLostTenth: number
	satrapyAuxiliaryDays: number
	satrapyAuxiliaryRandomDays: number
	satrapyAuxiliarySmall: number
	satrapyAuxiliaryMedium: number
	satrapyAuxiliaryLarge: number
	diadochiWeight: number
	khanateWeight: number
	federationWeight: number
	oldWaysWeight: number
	diadochiMinPlanets: number
	federationMinSatrapies: number
	diadochiSmallPlanets: number
	diadochiSmallSystems: number
	successorGrant: number
	successorInfluence: number
	wihRivalMeanYears: number
	wihWarMeanYears: number
	wihNoWarsDays: number
	wihTimerDays: number
	wihMinFleetPower: number
	wihSideWeight: number
	wihNeighbourFactor: number
	wihNearFactor: number
	wihNearJumps: number
	guardianSystemMinJumps: number
	difficulty: number
	randomFleetSizeUnit: number
	startingFleetSize: number
	secondFleetChanceBase: number
	secondFleetChancePerDifficulty: number
	thirdFleetChancePerDifficulty: number
	awakeningMultiplierBase: number
	awakeningMultiplierPerDifficulty: number
	capitalPops: number
	servantPops: number
}

export type ActorsTable = {
	fallenTypes: FallenTypeRow[]
	actorDesigns: FallenDesignRow[]
	fallenFleets: FallenFleetRow[]
	designSections: SectionRow[]
	designWeapons: WeaponRow[]
	designUtilities: UtilityRow[]
	shipClasses: ShipClassRow[]
	crisisTypes: CrisisTypeRow[]
	marauderClans: MarauderClanRow[]
	marauders: MarauderTables // M52
	grayGoo: GrayGooTable // M52
	modifiers: ActorModifierRow[]
	constants: [ActorConstants]
}

export type FaunaActorId = "tiyanki" | "amoeba" | "crystal" | "cloud" | "drone"

export type FaunaMixRow = {
	design: string
	count: number
}

export type FaunaCountryRow = {
	id: string
	actor: FaunaActorId
	hostile: boolean
	wanders: boolean
	avoidsEnemies: boolean
}

export type FaunaClassRow = ShipClassRow & {
	shieldAdd: number
	shieldRegenAdd: number
	damage: number
	salvageEnergy: number
}

export type FaunaFleetRow = {
	country: string
	garrison: boolean
	ships: FaunaMixRow[]
}

export type FaunaChoiceRow = {
	weight: number
	fleets: FaunaFleetRow[]
}

export type FaunaDrawRow = {
	choices: FaunaChoiceRow[]
}

export type FaunaTemplateRow = {
	id: string
	base: number
	cluster: number
	outsideClusterFactor: number
	maxInstances: number
	flags: string[]
	draws: FaunaDrawRow[]
}

export type FaunaRespawnRow = {
	flag: string
	fleets: FaunaFleetRow[]
}

export type FaunaExpansionRow = {
	id: "mining" | "aggressive"
	ships: FaunaMixRow[]
}

export type FaunaConstants = {
	moveChancePercent: number
	wanderFactor: number
	weeksPerMonth: number
	clusterRadius: number
	clusterDistanceFromCore: number
	empireClusterJumps: number
	wanderMaxJumps: number
	engageMult: number
	salvageShare: number
	resourceClusterCount: number
	decadeDays: number
	expansionsPerPulse: number
	expansionMaxJumps: number
	expansionWaitDays: number
	expansionWaitRandomDays: number
	splitMax: number
	splitMaxJumps: number
	shardlings: number
}

export type FaunaTable = {
	countries: FaunaCountryRow[]
	shipClasses: FaunaClassRow[]
	templates: FaunaTemplateRow[]
	respawns: FaunaRespawnRow[]
	expansionFleets: FaunaExpansionRow[]
	shardling: FaunaMixRow[]
	constants: [FaunaConstants]
}

export type BioShipsConstants = {
	alloyToFood: number
	monthlyProgress: number
	phenotypeWeight: number
	bioCultureWeight: number
	bioCultures: number
	excludedCivics: string[]
	excludedOrigins: string[]
	armorRegenThreshold: number // M36 bio_ship_armor_regen_threshold
}

export type CritterRarity = "common" | "rare" | "epic" | "exceptional"

export type CritterConstants = {
	rarities: CritterRarity[]
	rarityWeights: number[]
	containmentRarityWeights: number[]
	maxAge: number
	maxCapacity: number
	captureDays: number
	capturedShips: number
	chancePerScientistLevel: number
	cooldownDays: number
	aiSnareIntervalDays: number
	tankCapacity: number
	tanksPerEmpire: number
	critterAgeMonths: number
	capturableCountries: string[]
	containmentFlag: string
	gravityTech: string
	cloningTech: string
	capacityTechs: string[]
}

export type BioPartRestriction = {
	id: string
	hulls: HullId[]
}

export type OffspringRow = {
	hull: HullId
	hullMult: number
	armorMult: number
	shieldMult: number
	rangeMult: number
	upkeepMult: number
}

export type ReanimatedRow = FaunaClassRow & {
	upkeepFood: number
}

export type BioShipsTable = {
	constants: [BioShipsConstants]
	critters: [CritterConstants]
	weapons: WeaponRow[] // M36 the bio ship set's own components (00_biogenesis_weapons.txt, 00_biogenesis_utilities.txt, 00_biogenesis_special_utilities.txt)
	craft: CraftRow[]
	utilities: UtilityRow[]
	computers: ComputerRow[]
	withheld: { id: string }[] // M36 standard rows whose potential needs country_uses_bio_ships = no
	restrictions: BioPartRestriction[] // M36 rows a potential limits to some hulls (ship_uses_*_components)
	offspring: OffspringRow[] // M36 the size modifiers of the progenitor hive's offspring hulls (21_overlord.txt)
	reanimated: ReanimatedRow[] // M36 the cordyceptic drones' starting organism
}

export type ScoreConstants = {
	victoryYearDefault: number
	victoryYearMax: number
	victoryYearMin: number
	scoreNoEconomy: number
	scoreEconomicPower: number
	scoreTechPower: number
	scoreMilitaryPower: number
	scorePops: number
	scorePlanets: number
	scoreSystems: number
	scoreSubjects: number
	scoreFederationMembers: number
	scoreCrisisKills: number
}

export type ScoreTable = {
	constants: [ScoreConstants]
}

export type IncomeGrantRow = {
	resource: string
	mult: number
	min: number
	max: number
}

export type FlatGrantRow = {
	resource: string
	amount: number
}

export type RelicSource = "archaeology" | "guardians-dragon" | "event"

export type StoryBranch = {
	weight: number
	ops: StoryOp[]
}

export type StoryOp =
	| { op: "artifacts"; rolls: { weight: number; amount: number }[] }
	| { op: "resource"; resource: string; amount: number }
	| { op: "income"; resource: string; mult: number; min: number; max: number }
	| { op: "modifier"; modifiers: ModifierEntry[]; days: number }
	| { op: "tech"; tech: string; progress: number; area: string }
	| { op: "random-tech"; area: string; tier: number; progress: number }
	| { op: "grant-tech"; tech: string } // M45
	| { op: "research-option"; tech: string } // M45
	| { op: "identity-shift"; amount: number } // M45
	| { op: "relic"; relic: string }
	| { op: "specimen"; specimen: string } // M39
	| { op: "site"; site: string; place: "nearby" | "system" | "here" } // M29b
	| { op: "project"; project: string }
	| { op: "start-situation"; situation: string } // M43
	| { op: "situation-approach"; approach: string } // M43
	| { op: "flag"; flag: string }
	| { op: "colony-modifier"; modifier: string; fallback: string } // M43
	| { op: "place-anomaly"; category: string; minSteps: number; maxSteps: number; flag: string; excluded: string[] } // M43
	| { op: "clear-anomaly-flags"; flag: string; count: number; minSteps: number; maxSteps: number } // M43
	| { op: "unflag"; flag: string } // M43
	| { op: "pops"; amount: number } // M43
	| { op: "experience"; amount: number }
	| { op: "deposit"; deposit: string; add: boolean }
	| { op: "clear-deposits" } // M45
	| { op: "flag-add"; flag: string; amount: number } // M43d
	| { op: "planet-size"; amount: number } // M43d
	| { op: "situation-progress"; steps: { below: number; amount: number }[] } // M43d
	| { op: "later"; event: string; days: number } // M43d
	| { op: "lusus-hostility"; hostile: boolean } // M43g
	| { op: "evopred-progress"; share: "small" | "medium" | "large" | "flat"; amount: number; dna: string } // M36
	| { op: "create-ship"; ship: "marauder-cruiser" | "colonizer" | "grand-herald" | "lesser-messenger" } // M43g
	| { op: "lusus"; initializer: string; min: number; max: number; guards: { design: string; count: number }[] } // M43d
	| { op: "random"; branches: StoryBranch[] }
	| { op: "pick"; options: StoryBranch[] }
	| { op: "if"; test: Predicate; then: StoryOp[]; else: StoryOp[] }

export type RelicPassiveRow = {
	when: Predicate
	modifiers: ModifierEntry[]
}

export type RelicRow = {
	id: string
	source: RelicSource
	site: string
	costs: Record<string, number>
	durationDays: number
	cooldownDays: number
	score: number
	stealable: boolean
	passive: RelicPassiveRow[]
	active: ModifierEntry[]
	ops: StoryOp[]
	activation: Predicate
	weight: Weight
}

export type RelicConstants = {
	archSites: number
	archRelicSites: number
	archChance: number
	stealBase: number
	stealNothing: number
	stealDespoilerFactor: number
}

export type RelicsTable = {
	relics: RelicRow[]
	constants: [RelicConstants]
}

export type ArtifactCeilingRow = {
	resource: string
	amount: number
}

export type ArtifactActionRow = {
	id: string
	potential: Predicate
	cost: number
	cooldownDays: number
	modifiers: ModifierEntry[]
	ops: StoryOp[]
	aiMinStock: number
	aiCeilings: ArtifactCeilingRow[]
	weight: Weight
}

export type ArtifactConstants = {
	perStage: number
	stockCap: number
}

export type ArtifactsTable = {
	actions: ArtifactActionRow[]
	constants: [ArtifactConstants]
}

export type CrimeEmpireKind = "regular" | "hive" | "machine"

export type CrimeConstants = {
	popCrime: number
	minCrime: number
	highCrime: number
	maxCrime: number
	aiThreshold: number
	aiScoreMult: number
	appearWeight: number
	disappearWeight: number
	idleWeight: number
	appearMinCrime: number
	disappearMaxCrime: number
	weightDoubleCrime: number[]
	weightDoubleEnforcers: number[]
	cooldownDays: number
	incidentDays: number
	anticrimeEnforcerCrime: number
	aiBuildCrime: number
	aiJobIncreaseCrime: number
	aiJobReduceCrime: number
	aiJobIncrease: number
	aiJobReduce: number
}

export type CrimeIncidentRow = {
	empire: CrimeEmpireKind
	modifier: string
	weight: number
	replaces: string
	minCrime: number
}

export type CrimeIdleRow = {
	empire: CrimeEmpireKind
	weight: number
}

export type CrimeUnderworldRow = {
	empire: CrimeEmpireKind
	modifier: string
}

export type CrimeAiBuildingRow = {
	empire: "regular" | "gestalt"
	building: string
	planetLimit: number
	blockedBy: string[]
}

export type CrimeTable = {
	constants: [CrimeConstants]
	incidents: CrimeIncidentRow[]
	idle: CrimeIdleRow[]
	underworld: CrimeUnderworldRow[]
	aiBuildings: CrimeAiBuildingRow[]
}

export type EnclaveType = "curator" | "artisan" | "mercenary" | "xuracorp" | "riggan" | "muutagan" | "salvager" | "shroudwalker" // M34, M46

export type TraderEnclaveType = Extract<EnclaveType, "xuracorp" | "riggan" | "muutagan">

export type EnclaveCostTier = { minPops: number; cost: number }

export type EnclaveFlow = { resource: string; perMonth: number }

export type EnclaveOfferRow = {
	id: string
	enclave: Exclude<EnclaveType, "mercenary">
	resource: string
	costTiers: EnclaveCostTier[]
	days: number
	trustGain: number
	minTrust: number
	aiWeight: number
	modifiers: ModifierEntry[]
	flows: EnclaveFlow[]
	exclusive: boolean
	yearlyTrust: number
	effect: "" | "psionic-theory" | "divination" | "shroud-beacon" // M46
}

export type EnclaveCountryRow = {
	id: EnclaveType
	ethic: string
	authority: string
	civic: string
}

export type EnclaveStarRow = { kind: "randomizer" | "class"; id: string }

export type EnclaveSystemRow = {
	id: string
	country: EnclaveType
	star: EnclaveStarRow
	maxInstances: number
}

export type EnclaveAiFactor = { kind: "ethic" | "authority"; value: string; factor: number }

export type EnclaveCapacityRow = { kind: "civic" | "perk"; id: string; value: number }

export type EnclaveFounding = {
	fleetSize: number
	trust: number
	energy: number
	alloys: number
	influence: number
	aiDealBase: number
	aiDealFactors: EnclaveAiFactor[]
	aiNoDealBase: number
	aiNoDealMilitaristFactor: number
	hireDelayDays: number
	capacity: EnclaveCapacityRow[]
	country: EnclaveCountryRow
}

export type EnclaveHullRow = { id: HullId; weight: number }

export type EnclaveConstants = {
	rentDays: number
	prolongDays: number
	canAffordFactor: number
	powerScoreFactor: number
	costScoreFactor: number
	remotenessScoreFactor: number
	chanceBase: number
	chanceWar: number
	chancePreparing: number
	powerToPrice: number
	trustPriceFactor: number
	trustThreshold: number
	landlordPriceFactor: number
	landlordThreshold: number
	prolongPowerToPrice: number
	prolongTrustPriceFactor: number
	prolongTrustThreshold: number
	prolongLandlordPriceFactor: number
	prolongLandlordThreshold: number
	capacityMax: number
	navalCapUsageMult: number
	energyUpkeepMult: number
	techTier: number
	offerShares: number[]
	rebuildMonths: number
	prolongWindowDays: number
	minJumps: number
	foundingCheckMonths: number
}

export type EnclavesTable = {
	countries: EnclaveCountryRow[]
	systems: EnclaveSystemRow[]
	offers: EnclaveOfferRow[]
	hulls: EnclaveHullRow[]
	founding: EnclaveFounding
	constants: [EnclaveConstants]
}

export type ProjectDepartment = "physics" | "society" | "engineering"

export type ProjectRow = {
	id: string
	department: ProjectDepartment
	days: number
	cost: number
	costPerLevel: number // M25
	story: boolean // M25
	shipRole: ProjectShipRole
}

export type ProjectShipRole = "" | "survey" | "construction" | "transport" | "military"

export type ProjectSuccessRow = {
	id: ProjectDepartment
	outcomes: EventOutcomeTemplate[]
}

export type ProjectConstants = {
	baseProgress: number
	experience: number
	anomalyChance: number
	siteChance: number
	anomalyEvents: number
	anomalyProjectEvents: number
	siteEvents: number
	siteProjectEvents: number
}

export type ProjectsTable = {
	projects: ProjectRow[]
	successTables: ProjectSuccessRow[]
	constants: [ProjectConstants]
}

export type NativeAgeRow = { id: string; flag: string; index: number; era: string; pops: number; growth: number; rate: number; army: string; armies: number }
export type NativeTemplateRow = { id: string; key: string; line: number; kind: string; population: string; status: string; base: number; maxInstances: number; primitiveSystem: boolean; conditions: string[]; star: string }
export type NativeOriginRow = { id: string; weight: number; flag: string }
export type NativeDrawRow = { pickEarly: number; pickLate: number; early: { age: string; weight: number }[]; late: { age: string; weight: number }[] }
export type NativeArmyRow = { id: string; key: string; damage: number; health: number; morale: number }
export type NativeMissionRow = { id: string; key: string; societyResearch: number; scaled: boolean; weight: number }
export type NativeAwarenessSource = { id: string; amount: number; line: number }
export type ContactStageRow = { id: string; key: string; file: string; line: number; difficulty: number; events: { event: string; key: string; weight: number }[] }
export type ContactPathRow = { id: string; stages: string[]; difficulties: number[] }
export type ContactEventRow = { id: string; key: string; next: string[] }
export type NativeContactConstants = { diceRollMin: number; diceRollMax: number; lowerInsightScore: number; higherInsightScore: number; lowerInsightReward: number; higherInsightReward: number; discoveryScore: number; discoveryDays: number; discoveryDaysAi: number; firstStage: string }
export type NativeConstants = {
	stageEnd: number
	awarenessLow: number
	awarenessPartial: number
	awarenessHigh: number
	awarenessFull: number
	acquiredTechMult: number
	breakthroughMult: number
	setbackMult: number
	earlyGameMult: number
	openEnlightenmentMult: number
	gateNothing: number
	gateBreakthrough: number
	gateSetback: number
	breakthroughMonths: number[]
	setbackMonths: number[]
	setbackMinProgress: number
	initialProgressMax: number
	initialProgressMaxEarlySpace: number
	popGroupSize: number
	invasionPowerRatio: number
	nativeLossShare: number
	upliftCost: number
	upliftInfluence: number
	spyNetworkBase: number
	stationCost: number
	stationUpkeepEnergy: number
	presapientChancePercent: number
	daysPerYear: number
	awarenessLowLimit: number
	awarenessPartialLimit: number
	awarenessHighLimit: number
	awarenessMax: number
	decayMinAwareness: number
	gainPerEra: Record<string, number>
	decayPerEra: Record<string, number>
	pulse: { total: number; plague: number; singularity: number; nwo: number; gateCooldownDays: number; gateMonthlyWeight: number }
}
export type NativesTable = {
	ages: NativeAgeRow[]
	templates: NativeTemplateRow[]
	origins: NativeOriginRow[]
	draw: NativeDrawRow
	armies: NativeArmyRow[]
	missions: NativeMissionRow[]
	awarenessSources: NativeAwarenessSource[]
	contactStages: ContactStageRow[]
	contactEvents: ContactEventRow[]
	contactPaths: ContactPathRow[]
	contact: NativeContactConstants[]
	constants: NativeConstants[]
}

export type SpecialBodyOps = {
	clearDeposits: boolean
	deposits: string[]
	randomDeposits: number
	flags: string[]
	modifiers: string[]
	anomaly: string
	anomalyLevel: number
	noAnomaly: boolean
	target: string
}

export type SpecialRuin = { stage: string; target: string }

export type SpecialSpawnRow = {
	id: string
	group: "special" | "unique" | "utopia" | "federation" | "guardian" | "central-crystal" | "distant-stars"
	usageWeight: number
	cluster: number
	avoidHomes: boolean
	nearFallen: string
	spaced: boolean // M25
	maxInstances: number
	spawnChance: number
	scaledSpawnChance: number
}

export type SpecialTemplate = SystemTemplate &
	Omit<SpecialSpawnRow, "id" | "group"> & {
		flags: string[]
		starDeposits: string[]
		ruins: SpecialRuin[]
		countries: string[]
		hostile: boolean
		primitives: boolean
		preventAnomalies: boolean
	}

export type SpecialAnomalyRow = { template: string; category: string; level: number }

export type SpecialConstants = { originFlagGuardianMinJumps: number; avoidHomeJumps: number; scaledSpawnDivisor: number }

export type SpecialSystemsTable = {
	spawns: SpecialSpawnRow[]
	templates: SpecialTemplate[]
	anomalies: SpecialAnomalyRow[]
	shipClasses: FaunaClassRow[]
	hullClasses: ShipClassRow[]
	constants: [SpecialConstants]
}

export type DiscoveryEntry = {
	id: string
	once: boolean
	global: boolean
	weight: Weight
}

export type DiscoveryCategory = DiscoveryEntry & {
 gate: Predicate
	level: number
	ai: boolean
	shared: boolean
	nullChance: number
	spawn: StoryOp[]
	outcomes: (DiscoveryEntry & {ops: StoryOp[]})[]
}

export type SiteStageRow = {
	difficultyMin: number
	difficultyMax: number
	immediate: StoryOp[]
	options: StoryBranch[]
}

export type ProjectStepRow = { // M29b
	immediate: StoryOp[]
	options: StoryBranch[]
}

export type PrecursorRow = {
	id: string
	event: string
	weight: number
	ops: StoryOp[]
}

export type OriginSiteRow = {
	origin: string
	event: string
	ops: StoryOp[]
}

// [JUSTIFICATION] only projects whose file lists a constructor or transport ship requirement carry a role; the science-ship projects need no extra ship
export type StoryProjectRow = ProjectRow & { steps: ProjectStepRow[] }

export type SiteSpawn = "survey" | "scripted"

export type SiteRow = {
	id: string
	file: string
	spawn: SiteSpawn
	weight: Weight
	maxInstances: number
	stages: SiteStageRow[]
}

export type SitePlacementRow = {
	id: string
	site: string
	template: string
	planetClass: string
}

export type ArchaeologyConstants = {
	sites: number
	surveySites: number
}

export type ArchaeologyTable = {
	sites: SiteRow[]
	placements: SitePlacementRow[]
	projects: StoryProjectRow[]
	precursors: PrecursorRow[]
	introFlags: string[]
	originSites: OriginSiteRow[]
	constants: [ArchaeologyConstants]
}

export type LclusterOutcomeId = "gray-tempest" | "empty" | "dragons" | "gray-goo-empire" // M25

export type DistantStarsConstants = {
	counterMax: number
	events: number
	clueEvents: number
	popChance: number
	openingDays: number
	aiWaitYearDays: number
	gateDelayDays: number
	gateDelayRandomDays: number
	artifactCost: number
	artifactCooldownDays: number
	nexusDistance: number
	bypass: string
}

export type LclusterLiquidationRow = { clues: number; engineering: number; energy: number }

export type LclusterOutcomeRow = { id: LclusterOutcomeId; weight: number; blocksDisruptive: boolean }

export type LclusterSpawnRow = { template: string; parent: string; minDistance: number; maxDistance: number; minAngle: number; maxAngle: number; target: string }

export type LclusterLinkRow = { a: string; b: string }

export type DistantCategoryRow = { id: string; level: number; weight: Weight; event: string }

export type DistantProjectRow = {
	id: string
	key: string
	department: ProjectDepartment
	days: number
	cost: number
	timeLimit: number
	constructor: boolean
	scientist: boolean
	success: string[]
}

export type DistantResearchRow = { id: string; department: ProjectDepartment; days: number; cost: number; costPerLevel: number }

export type FrontierCategoryRow = { id: string; key: string; level: number; weight: Weight; gate: Predicate; maxOnce: boolean; maxOnceGlobal: boolean; ops: StoryOp[] } // M45

export type ToxifyConstants = { aiWeight: number; recentDays: number; cycleProgress: number; displacement: string; technology: string; targetClass: string } // M45

export type ToxifyClimateRow = { climate: string; income: StoryOp; deposit: string } // M45

export type ToxifyClassRow = { class: string; income: StoryOp; deposit: string } // M45

export type ToxifyTable = { constants: [ToxifyConstants]; startClasses: string[]; climates: ToxifyClimateRow[]; classes: ToxifyClassRow[]; random: StoryOp[] } // M45

export type UnpluggedConstants = { origin: string; situation: string; tombSystems: number; tombClass: string; ringWeights: number[]; categories: string[] } // M45

export type UnpluggedWindow = { min: number; max: number }

export type UnpluggedNear = { factor: number; min: number; max: number }

export type UnpluggedRolls = { ring: number; rolls: [number, number][] }

export type UnpluggedLegacy = { // M45b
	coreArcs: { connect: number; min: number; max: number }[]
	coreDistance: number
	peripheryAngles: number[]
	peripheryDistance: number
	coreWeights: { base: number; ownNear: UnpluggedNear; otherNear: UnpluggedNear; crowded: { factor: number; above: number } }
	special: { initializer: string; ring: number }[]
	specialDistance: UnpluggedWindow
	backupInitializers: string[]
	backupDistance: UnpluggedWindow
	coreInitializer: string
	peripheryInitializer: string
	borderRolls: UnpluggedRolls[]
	otherBorderLevel: number
	peripheryRolls: [number, number][]
	makerLevel: number
	takenLevel: number
	unpluggedLevel: number
	preFtlLevel: number
	fleet: { corvetteCap: number; destroyerEvery: number; cruiserEvery: number; battleshipEvery: number; difficultyMult: number }
	designs: { corvette: string; destroyer: string; cruiser: string; battleship: string; sentinel: string }
	countries: { assimilator: string; sentinel: string }
	carrierFlag: string
	preFtlCarrierFlag: string
	creatorsDeposits: string[][]
	makerDeposit: string
	startFleetShips: number
	armies: number
}

export type UnpluggedIdentity = {
	startBenefits: number
	startNegatives: number
	factionChange: number
	embraceFactions: string[]
	resistFactions: string[]
	statusQuoFaction: string
	statusQuoLow: number
	statusQuoHigh: number
	perkBonus: number
	perks: string[]
	settledLow: [number, number, number]
	settledHigh: [number, number, number]
	floorBelow: number
	ceilingAbove: number
	eventsDecay: number
	eventsZeroBand: number
	stageEventDays: number
	stageEventRandom: number
	sameStageMonths: number
	differentStageSwitches: number
	changeTrendInfluence: number
	unityReward: { resource: string; mult: number; min: number; max: number }
	stageOneEvents: string[]
	stageTwoEvents: string[]
	stageThreeEvents: string[]
	traitFamilies: string[]
	traitPrefix: string
	decyberized: string
} // M45

export type AftermathEthic = { op: "add" | "transfer"; ethic: string; pops: number; from?: string } // [JUSTIFICATION] only a transfer names the ethic it takes pops from
export type AftermathModifier = { modifier: string; days: number }
export type AftermathOption = { id: string; requires: FlatGrantRow[]; costs: FlatGrantRow[]; country: AftermathModifier | null; home: AftermathModifier | null; killPositive: number; killChance: number; devastation: number; stations: boolean; ethics: AftermathEthic[] }
export type AftermathEvent = { id: string; flag: string; immediate: AftermathEthic[]; options: AftermathOption[] }
export type UnpluggedAftermath = { queue: { none: number; events: number; days: number; random: number }; events: AftermathEvent[] }
export type UnpluggedTable = { constants: [UnpluggedConstants]; identity: UnpluggedIdentity; legacy: UnpluggedLegacy; aftermath: UnpluggedAftermath; modifiers: { id: string; modifiers: ModifierEntry[] }[] } // M45

export type InfernalsTable = { stages: { id: string; modifiers: ModifierEntry[] }[]; events: { id: string; ops: StoryOp[] }[]; planets: { flag: string; class: string }[]; start: { star: string; inner: { flag: string; deposit: string }[] }; size: { divisor: number; base: number }; civicStart: { civics: string[]; ops: StoryOp[] }[]; constants: [{ redGiant: { dawnStartDays: number; startDays: number; findCauseInvestigation: number; reassureInvestigation: number }; traits: InfernalTraits; tunnelJobs: { flag: string; modifiers: ModifierEntry[] }[] }] } // M43
export type InfernalTraits = { pyroclastic: { class: string; growth: number }; crucible: { edictFund: number }; unbreakable: { stability: number; limit: number }; slag: { resource: string; output: number } } // M43

export type ExtremeFrontiersTable = { categories: FrontierCategoryRow[]; toxify: ToxifyTable; unplugged: UnpluggedTable } // M45

export type DistantStarsTable = {
	constants: [DistantStarsConstants]
	liquidation: LclusterLiquidationRow[]
	outcomes: LclusterOutcomeRow[]
	cluster: LclusterSpawnRow[]
	links: LclusterLinkRow[]
	categories: DistantCategoryRow[]
	projects: DistantProjectRow[]
	research: DistantResearchRow[]
	events: SituationEventRow[]
	modifiers: SituationModifierRow[]
}

// M31 branch offices and Caravaneers
export type BranchOfficeAtom =
	| { kind: "civic"; civics: string[] }
	| { kind: "civic-or-charter"; civics: string[] }
	| { kind: "syndicate" | "legit" | "illegal"; value: boolean }
	| { kind: "origin"; origin: string; value: boolean }

export type BranchOfficeEntry = { key: string; value: number; scaled: boolean; needs: BranchOfficeAtom[] }

export type BranchOfficeCrimeEntry = { amount: number; holdingScaled: boolean; needs: BranchOfficeAtom[] }

export type BranchOfficeAiIncome = { resource: string; atLeast: number; factor: number }

export type BranchOfficeBuildingRow = {
	id: string
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	produces: { resource: string; amount: number; scaled: boolean }[]
	jobs: Record<string, number>
	hostModifiers: BranchOfficeEntry[]
	ownerModifiers: BranchOfficeEntry[]
	crime: BranchOfficeCrimeEntry[]
	crimeFloor: BranchOfficeCrimeEntry[]
	convertTo: string
	prerequisites: string[]
	minPops: number
	needsMajorCapital: boolean
	ownerNeeds: BranchOfficeAtom[]
	hostExcluded: string[]
	hostNotArtificial?: boolean // [JUSTIFICATION] present only on the two mining offices, which the source restricts to natural hosts
	destroyedBy: "legit" | "illegal" | ""
	aiWeight: number
	aiJobTag: string
	aiIncome: BranchOfficeAiIncome[]
}

export type BranchOfficeConstants = {
	incomeScale: number
	influenceCostBase: number
	influenceCostPerJump: number
	influenceCostMax: number
	baseSlots: number
	maxSlots: number
	syndicateHighCrimeMult: number
	syndicateLowCrimeMult: number
	maxCrime: number
	empireSizePerOffice: number
	aiMinWorth: number
	criminalHostCrime: number
	crimeCloseChance: number
	crimeCloseDays: number
	crimeCloseRandomDays: number
	criminalCooldownDays: number
}

export type BranchOfficesTable = {
	buildings: BranchOfficeBuildingRow[]
	capitalSlots: { id: string; slots: number }[]
	constants: [BranchOfficeConstants]
}

export type CaravanRule = { zero?: boolean; add?: number; mult?: number; needs: CaravanCondition[] } // [JUSTIFICATION] each rule carries exactly one of zero, add or mult, mirroring the source's modifier blocks

export type CaravanCondition =
	| { kind: "gestalt" | "machine" | "servitor" | "regular" | "hive"; value: boolean }
	| { kind: "modifier" | "flag" | "tech" | "ship"; name: string; value: boolean }
	| { kind: "yearsBelow"; value: number }

export type CaravanAtom =
	| { kind: "resource"; resource: string; amount: number }
	| { kind: "modifier"; name: string; days: number }
	| { kind: "tech"; tech: string }
	| { kind: "flag"; name: string }
	| { kind: "kill-pops"; count: number; gestaltWorkers: boolean }
	| { kind: "ship"; design: "caravaneer-cruiser" | "caravaneer-destroyer" | "caravaneer-schooner" }

export type CaravanOption = { id: string; weight: number; rules?: CaravanRule[]; atoms: CaravanAtom[] } // [JUSTIFICATION] rules exist only on fleet 1's independent cost and product draws

export type CaravanDealPart = { id: string; weight: number; atoms: CaravanAtom[] }

export type CaravanDealVariant = { cost: CaravanAtom[]; product: CaravanAtom[]; fromYear: number; toYear: number | null }

export type CaravanDealRow = {
	id: string
	weight: number
	rules: CaravanRule[]
	costs?: CaravanDealPart[] // [JUSTIFICATION] the year-banded fleet 3 food deal lists variants instead of cost and product parts
	products?: CaravanDealPart[] // [JUSTIFICATION] see costs
	variants?: CaravanDealVariant[] // [JUSTIFICATION] only the year-banded fleet 3 food deal has variants
}

export type CaravanFleetRow = {
	id: 1 | 2 | 3
	costs?: CaravanOption[] // [JUSTIFICATION] only fleet 1 draws a cost and a product independently
	products?: CaravanOption[] // [JUSTIFICATION] see costs
	boost?: { product: string; cost: string; factor: number } // [JUSTIFICATION] only fleet 1 swaps in its gestalt-only options
	deals?: CaravanDealRow[] // [JUSTIFICATION] fleets 2 and 3 list whole deals instead
}

export type CaravanIncomeGrant = { resource: string; mult: number; min: number; max: number }

export type CaravanLootboxRow = { id: string; weight: number; income: CaravanIncomeGrant[]; flat: { resource: string; amount: number }[]; modifier: string }

export type CaravanSlotRow = { id: string; weight: number; coinz: number; income: CaravanIncomeGrant[]; flat: { resource: string; amount: number }[]; modifier: string; days: number }

export type CaravanConstants = {
	launchDays: [number, number]
	fleetsSpawned: number
	dealDecayDays: number
	recentVisitDays: number
	reofferDays: number
	resetDays: number
	tourThresholds: number[]
	tourCounts: number[]
	destroyers: number
	cruisers: number
	aiMinEnergy: number
	aiMaxCoinz: number
	aiMinEnergyIncome: number
	aiCoinzForCasino: number
	slotCost: number
	boxCost: number
	boxEnergyStart: number
	boxEnergyGrowth: number
	boxesBeforeEnergy: number
	lootboxCooldownDays: number
	coinzPackages: { energy: number; coinz: number }[]
	lootboxOdds: { galatron: number; empty: number; regular: number }
	galatronOdds: number
	galatronRelicInfluence: number
	aiChance: { slots: number; lootbox: number; coinz: number }
	aiPackageChance: number[]
	aiSlotsMinCoinz: number
	aiLootboxMinCoinz: number
}

export type CaravaneersTable = {
	constants: [CaravanConstants]
	fleets: CaravanFleetRow[]
	decisions: { id: string; flag: string; modifier: string; days: number }[]
	modifiers: { id: string; modifiers: ModifierEntry[] }[]
	payouts: { id: string; energy: number; minerals: number }[]
	slots: CaravanSlotRow[]
	lootbox: CaravanLootboxRow[]
}

export type RingLevelId = "ring-tier-1" | "ring-tier-2" | "ring-tier-3" // M33

export type RingLevelRow = Omit<StarbaseLevelRow, "id"> & {
	id: RingLevelId
	minCapitalTier: number
	minCapitalTierHive: number
	minAscensionTier: number
}

export type RingModuleRow = StarbaseModuleRow & {
	planetModifiers: ModifierEntry[]
}

export type RingConditionalJobs = {
	when: Predicate
	jobs: Record<string, number>
}

export type RingBuildingRow = StarbaseBuildingRow & {
	planetModifiers: ModifierEntry[]
	planetJobs: Record<string, number>
	conditionalPlanetJobs: RingConditionalJobs[]
	blockedByPlanetBuildings: string[]
	needsCapital: boolean
	shieldMult: number
}

export type RingMatch = {
	add: number
	designations: string[]
	buildings: string[]
}

export type RingPriority = {
	id: string
	base: number
	freeDistrictFactor: number
	matches: RingMatch[]
}

export type RingTypeId = "generic" | "habitation"

export type RingTypeRow = {
	id: RingTypeId
	min: number
	ratio: number
	modules: RingPriority[]
	buildings: RingPriority[]
}

export type RingConstants = {
	aiMinPopAmount: number
	aiBigPopAmount: number
	aiBaseWeight: number
	capitalSystemFactor: number
	neighborCapitalFactor: number
	foreignNeighborFactor: number
	bigPopFactor: number
	buildDays: number
	aiFreeDistrictLimit: number
}

export type RingsTable = {
	ringLevels: RingLevelRow[]
	ringModules: RingModuleRow[]
	ringBuildings: RingBuildingRow[]
	ringTypes: RingTypeRow[]
	constants: [RingConstants]
}

export type PlanetKillerWeapon = "cracker" | "shielder" | "neutron" | "godray" | "nanobots" | "deluge" | "toxifier" | "devolution" | "smelter" // M32

export type PlanetKillerEffect = // M32
	| { op: "kill-pops"; who: "all" | "without-ethic" | "machine" | "non-infernal" }
	| { op: "destroy-colony" }
	| { op: "set-class"; to: string }
	| { op: "clear-deposits" }
	| { op: "add-deposit-set" }
	| { op: "add-deposit"; id: string }
	| { op: "body-modifier"; id: string; days: number }
	| { op: "own-modifier"; id: string; days: number }
	| { op: "convert-ethic"; to: string }
	| { op: "occupy" }
	| { op: "devolve-pops" }

export type PlanetKillerTarget = { // M32
	scope: "any" | "habitable" | "colonizable"
	own: "none" | "test" | "any" | "purge" | "uninhabited"
	needsPops: boolean
}

export type PlanetKillerRow = { // M32
	id: string
	weapon: PlanetKillerWeapon
	tech: string
	prerequisites: string[]
	perk: string
	hull: string
	windup: number
	cooldown: number
	power: number
	weight: Weight
	choice: Predicate
	target: PlanetKillerTarget
	effects: PlanetKillerEffect[]
	victimOpinion: string[]
	otherOpinion: string[]
}

export type TitanAuraRow = { // M32
	id: string
	side: "friendly" | "hostile"
	stack: string
	priority: number
	radius: number
	weight: number
	modifiers: { key: string; value: number }[]
}

export type ApocalypseModifierRow = { id: string; modifiers: { key: string; value: number }[] } // M32

export type DoomsdayRow = ApocalypseModifierRow & { stage: number } // M32

export type ColossusProjectRow = { id: string; cost: number; department: ProjectDepartment; perk: string; colossusTech: string } // M32

export type DepositSetRow = { id: string; deposits: string[] } // M32

export type ApocalypseConstants = { // M32
	victimDays: number
	doomsdayFirstDays: number
	doomsdayStageDays: number
	doomsdayStageRandomDays: number
	doomsdayFinalDays: number
	doomsdayFinalRandomDays: number
	projectProgressPoint: number
}

export type ApocalypseTable = { // M32
	weapons: PlanetKillerRow[]
	auras: TitanAuraRow[]
	doomsday: DoomsdayRow[]
	modifiers: ApocalypseModifierRow[]
	project: [ColossusProjectRow]
	depositSets: DepositSetRow[]
	constants: [ApocalypseConstants]
}

// ORIGINS24 doorstep, fear of the dark and shattered ring chains
export type ChainOp =
	| StoryOp
	| { op: "schedule"; event: string; days: number; random: number }
	| { op: "timed-flag"; flag: string; days: number }
	| { op: "clear-flag"; flag: string }
	| { op: "chance"; branches: { weight: Weight; deficit: boolean; ops: ChainOp[] }[] }
	| { op: "when"; test: Predicate; then: ChainOp[]; else: ChainOp[] }
	| { op: "leader-if"; has: string[]; lacks: string[]; then: ChainOp[]; else: ChainOp[]; legend: string } // M42b: an empty legend reads the origin chain's hired leader
	| { op: "legend-trait"; legend: string; trait: string; add: boolean } // M42b
	| { op: "legend-xp"; legend: string; amount: number }
	| { op: "legend-clean"; legend: string }
	| { op: "legend-hire"; legend: string }
	| { op: "legend-release"; legend: string }
	| { op: "leader-grant"; target: string; class: string; level: number; age: number; immortal: boolean; traits: string[] }
	| { op: "leader-grant-traits"; target: string; traits: string[] }
	| { op: "relic-drop"; relic: string }
	| { op: "relic-upgrade"; steps: { from: string; to: string }[] }
	| { op: "flag-add"; flag: string; amount: number }
	| { op: "situation"; type: string }
	| { op: "vermin"; count: number; at: "gateway" | "capital" }
	| { op: "remove-districts"; district: string; count: number }
	| { op: "devastate"; amount: number }
	| { op: "pick-target"; key: string }
	| { op: "gateway" }
	| { op: "leader-offer"; class: string; level: number; traits: string[] }
	| { op: "leader-hire" }
	| { op: "leader-kill"; which: "offered" | "hired" }
	| { op: "leader-trait"; trait: string; add: boolean }
	| { op: "kill-pop" }
	| { op: "grant-tech"; tech: string }
	| { op: "support"; mult: number; source: "flag" | "deficit" }
	| { op: "ladder"; progress: boolean }
	| { op: "cost-ladder" }
	| { op: "decade-resource"; resource: string; amount: number; minDecades: number; maxDecades: number }

export type ChainNeed = { resource: string; amount: number; perDecade: boolean }

export type ChainOption = { weight: number; when: Predicate; needs: ChainNeed[]; needsSupport: boolean; ops: ChainOp[] }

export type ChainEvent = { id: string; when: Predicate; immediate: ChainOp[]; options: ChainOption[]; after: ChainOp[]; once: boolean }

export type ChainProject = { id: string; department: string; cost: number; success: { event: string; days: number }[] }

export type RingPlanetRow = { class: string; angle: number; orbit: number; colonize: boolean; colonizeDays: number }

export type RingSectionRow = { slot: number; planets: RingPlanetRow[] }

export type RingBlockerRow = { deposit: string; pool: string[]; count: number }

export type ChainLadderRow = { flag: string; progress: boolean; ops: StoryOp[] }

export type ChainCostRow = { flag: string; ops: ChainOp[] }

export type ChainDeficitRow = { flag: string; resource: string }

export type OriginChainsTable = {
	constants: [{ yearDays: number; ringColonyPops: number }]
	events: ChainEvent[]
	projects: ChainProject[]
	ringSections: RingSectionRow[]
	ringBlockers: RingBlockerRow[]
	ladders: ChainLadderRow[]
	costs: ChainCostRow[]
	deficits: ChainDeficitRow[]
}

// M39 Grand Archive
export type SpecimenRarity = "common" | "rare" | "epic" | "exceptional"

export type SpecimenType = "aesthetic-wonder" | "historical-item" | "xeno-geology"

export type SpecimenRow = {
	id: string
	type: SpecimenType
	rarity: SpecimenRarity
	tradable: boolean
	sellable: boolean
	passive: RelicPassiveRow[]
	produces: Record<string, number>
}

export type MutationType = "offensive" | "defensive" | "aux"

export type MutationSize = "small" | "medium" | "large" | "extra_large"

export type MutationRow = {
	id: string
	type: MutationType
	upgradesTo: string
	unique: boolean
	disables: string
	sizes: Partial<Record<MutationSize, string>> // [JUSTIFICATION] a mutation defines a component only for the sizes the file lists
	prerequisites: string[]
}

export type MutationCost = {
	costBase: number
	strategic: Record<string, number>
}

export type MutationWeaponRow = WeaponRow & MutationCost

export type MutationCraftRow = CraftRow & MutationCost

export type MutationUtilityRow = MutationCost & {
	id: string
	prerequisites: string[]
	effects: Record<string, number>
}

export type CreatureStageRow = {
	id: string
	category: string
	hull: HullId
	hp: number
	armorAdd: number
	shieldAdd: number
	shieldRegenAdd: number
	evasionAdd: number
	speed: number
	navalSize: number
	buildDays: number
	mutationSize: MutationSize
	cost: Record<string, number>
	upkeep: Record<string, number>
	culling: Record<string, number>
	ageMin: number
	ageMax: number
	natural: string
}

export type CreatureRow = {
	id: string
	category: string
	stages: CreatureStageRow[]
}

export type RarityBuffRow = {
	id: SpecimenRarity
	hullMult: number
	armorMult: number
	shieldMult: number
	armorHardening: number
	shieldHardening: number
	weaponDamage: number
	speedMult: number
	evasionMult: number
}

export type ArchiveConstants = {
	exhibitions: number
	exhibits: number
	storageSlots: number
	cooldownDays: number
	types: SpecimenType[]
	sellValues: number[]
	unlockCosts: number[]
	tradeMult: number
	completeMult: number
	emptyMult: number
	minRelation: number
	tradeFlagDays: number
	rarityModifiers: number[]
	vivariumCapacity: number
	costScaling: number
	uniqueThreshold: number
	mutationPreferences: number[]
	upkeepEnergyPerCost: number
	upkeepResourcePerCost: number
	sizeEffectBase: number
	sizeEffectOffset: number
	upkeepEnergy: number[]
	rarities: SpecimenRarity[]
	daysPerYear: number
}

export type ArchiveTable = {
	constants: [ArchiveConstants]
	specimens: SpecimenRow[]
	mutations: MutationRow[]
	mutationWeapons: MutationWeaponRow[]
	mutationCraft: MutationCraftRow[]
	mutationUtilities: MutationUtilityRow[]
	creatures: CreatureRow[]
	rarityBuffs: RarityBuffRow[]
}

// M39b Voidworm plague
export type VoidwormFrenziedConstants = {
	waveMonths: number
	matureBase: number
	matureStrength: number
	juveniles: number
	nymphs: number
	startDelayDays: number
}

export type VoidwormConstants = {
	infectedDevastation: number
	nymphSpawnCount: number
	approachCooldownYears: number
	crisisRespawnHomeMax: number
	crisisMinYear: number
	crisisGrowthMult: number
	maxNavalCap: number
	huntingBuffDamage: number
	slayersDamage: number
	vaccineAdvancement: number
	vaccineDamage: number
	frontLineProgress: number
	progressPerPopKilled: number
	frenziedHostilityMin: number
	frenziedHostilityMax: number
	frenziedHostileThreshold: number
	frenziedPacifiedThreshold: number
	frenziedNothingProgress: number
	frenziedStirProgress: number
	frenziedFeedProgress: number
	minPopsToTarget: number
	maxPopsToKill: number
	targetCooldownDays: number
	exploringPercent: number
	wanderingPercent: number
	explorationMaxJumps: number
	aggressiveMaxShips: number
	crisisAggressiveMaxShips: number
	scaling: number
	navalCapPerFleet: number
	nestsPerSystem: number
	nestSpawnMinimum: number
	maxPopulationPerNest: number
	crisisPopulationMult: number
	initialSmall: number
	initialMedium: number
	initialLarge: number
	monthlyRespawnNymphs: number
	respawnMonthsNumerator: number
	monthsPerYear: number
	crisisRespawnSmall: number
	crisisRespawnMedium: number
	crisisRespawnLarge: number
	crisisRespawnTitans: number
	crisisRespawnDays: number
	crisisStartTitans: number
	crisisStartChanceCap: number
	surplusMult: number
	titanShipUnits: number
	killProgressPerShip: number
	postCrisisGrowth: number
	homeGrowth: number
	crisisCombatMult: number
	baseGrowth: number
	frenzied: VoidwormFrenziedConstants
	sabotageDelayYears: number
	daysPerYear: number
}

export type VoidwormStageRow = {
	id: string
	ageMin: number
	ageMax: number
	navalSize: number
	breedChance: number
	breedCooldown: number
	breedsAlone: boolean
}

export type VoidwormNestRow = {
	id: string
	navalSize: number
}

export type CutholoidConstants = {
	startFraction: number
	respawnBelow: number
	respawnCheckDays: number
	shipsPerSite: number
}

export type VoidwormsTable = {
	constants: [VoidwormConstants]
	stages: VoidwormStageRow[]
	cutholoidStages: VoidwormStageRow[]
	nest: [VoidwormNestRow]
	cutholoids: [CutholoidConstants]
	designs: string[]
}

// M42 Galactic Paragons
export type ParagonConstants = {
	baseWeight: number
	recruitmentOfficeWeight: number
	lowerChanceWeight: number
	cooldownDays: number
	delayDays: number
	delayRandom: number
	pulseDays: number
}

export type RenownedRow = {
	id: string
	flag: string
	ethic: string
	class: LeaderClassId
	level: number
	age: number
	immortal: boolean
	name: string
	event: string
	traits: string[]
}

export type SkrandLeaderRow = {
	name: string
	class: LeaderClassId
	level: number
	ethic: string
	traits: string[]
}

export type SkrandDelayRow = { from: string; to: string; days: number; random: number }

export type SkrandPulseRow = { event: string; weight: number; starts: string[]; startChance: number }

export type SkrandRow = {
	leader: SkrandLeaderRow
	gate: { hit: Weight; miss: number; delay: { days: number; random: number } }
	chain: SkrandDelayRow[]
	projects: { reach: number; repair: number }
	firstPulse: SkrandDelayRow
	repeatPulse: SkrandDelayRow
	pulse: SkrandPulseRow[]
}

export type FollowupEventRow = { event: string; weight: number }

export type FollowupRow = { legend: string; events: FollowupEventRow[]; idle: number }

export type LegendRow = {
	id: string
	name: string
	class: LeaderClassId
	level: number
	age: number
	immortal: boolean
	ethic: string
	traits: string[]
}

export type ParagonsTable = {
	constants: [ParagonConstants]
	renowned: RenownedRow[]
	skrand: [SkrandRow]
	events: ChainEvent[] // M42b
	projects: ChainProject[]
	followups: FollowupRow[]
	legends: LegendRow[]
	hires: Record<string, ChainOp[]>
}

export type ArkshipKind = "civilian" | "science" | "military" // M37b

export type ArkshipInnate = { harvest?: number; survey?: number; fireRate?: number; range?: number } // [JUSTIFICATION] M37b: each kind carries only its own innate modifiers (29_nomads_dlc_ships.txt ship_modifier)

export type ArkshipLevelRow = {
	id: string
	kind: ArkshipKind
	shield: number
	shieldRegen: number
	evasion: number
	buildingSlots: number
	innate: ArkshipInnate
	collectionRate: number
	rank: number
	hp: number
	armor: number
	cost: Record<string, number>
	buildDays: number
	upkeepEnergy: number
	upkeepAlloys: number
	moduleSlots: number
	spinalSlots: number
	districts: number
	aiWeight: number
	prerequisites: string[]
}

export type WaystationLevelRow = {
	id: string
	rank: number
	hp: number
	armor: number
	cost: Record<string, number>
	buildDays: number
	upkeepEnergy: number
	upkeepTrade: number
	stockpileCapacity: number
	collectedMult: number
	moduleSlots: number
	aiWeight: number
	prerequisites: string[]
}

export type WaystationModuleRow = {
	id: string
	buildDays: number
	cost: Record<string, number>
	upkeepTrade: number
	collects: string[]
	stockpile: Record<string, number>
	prerequisites: string[]
	potential: Predicate // M43g: only the crisis centrifuge module has a condition
	sites: StarbaseSite[] // M43g
}

export type ArkshipSpinalKind = "devastator" | "shipyard" | "refinery" | "igniter" | "scanner" | "exodus" // M37b

export type ArkshipSpinalRow = {
	id: string
	kind: ArkshipSpinalKind
	buildDays: number
	cost: Record<string, number>
	upkeep: Record<string, number>
	prerequisites: string[]
	harvestMult: number
	buildSpeedMult: number
	buildingCapacity: number
	sensorRange: number
	hyperlaneRange: number
	intel: number
}

export type ArkshipModuleRow = RingModuleRow & { shipyard: boolean } // M37b

export type NomadConstants = {
	arkshipBuildCap: number
	scuttleRecovery: number
	maxContractsPerCarrier: number
	maxContractsPerSystem: number
	maxContractsPerSystemIssuer: number
	issuerCancelMinYears: number
	abandonContractMinYears: number // M38
	abandonContractMaxYears: number
	abandonContractChance: number
	pickupContractChance: number
	intelFromWaystationPact: number
	monthlyTrustWaystationPact: number
	occupationValue: number
	rareResourceBufferMonths: number
	contractTimeShort: number
	contractTimeBase: number
	contractTimeLong: number
	reservesInitial: number
	reservesBase: number
	reservesPerTier: number[]
	reservesCivilianPerTier: number[]
	stockpileCollectCooldown: number
	stockpileCollectDays: number
	harvestRequiredProgress: number
	harvestDurationMonths: number
	harvestDurationFactor: number
	harvestScaling: number
	harvestNormalization: number
	harvestPlanetScaling: number
	innateHarvestMult: number[]
	fallbackIntervalDays: number
	extraArkshipCost: Record<string, number>
	extraArkshipBuildDays: number
	waystationCost: Record<string, number>
	waystationBuildDays: number
	stockpileCollectionRate: number
	networkPenaltyMult: number
	capacityPenaltyScale: number
}

export type ArkshipDesignKind = "module" | "spinal" | "building"

export type ArkshipDesignItem = {
	id: string
	kind: ArkshipDesignKind
	base: number
	matches: RingMatch[]
}

export type ArkshipDesignRow = {
	id: "capital" | "civilian" | "science" | "military"
	items: ArkshipDesignItem[]
}

export type WaystationDesignItem = {
	id: string
	weight: number
	homicidalFactor: number
	needsFood: boolean
	oncePerNetwork: boolean
}

export type WaystationDesignRow = {
	id: "generic" | "energy" | "mining" | "research"
	base: number
	perDeposit: number
	items: WaystationDesignItem[]
}

export type ArkshipComponentRow = {
	id: string
	kind: "armor" | "shield"
	components: number
	buildDays: number
	cost: Record<string, number>
	prerequisites: string[]
}

export type NomadsTable = {
	arkshipDesign: ArkshipDesignRow[]
	waystationDesign: WaystationDesignRow[]
	startGrants: StartGrantRow[]
	arkshipLevels: ArkshipLevelRow[]
	arkshipModules: ArkshipModuleRow[]
	arkshipSpinal: ArkshipSpinalRow[]
	arkshipComponents: ArkshipComponentRow[]
	arkshipBuildings: RingBuildingRow[]
	waystationLevels: WaystationLevelRow[]
	waystationModules: WaystationModuleRow[]
	constants: [NomadConstants]
} // M37

// M41 Machine Age crises and menace
export type CrisisPathId = "cosmogenesis" | "nemesis" | "hyperthermia"

export type CrisisPathRow = {
	id: CrisisPathId
	perk: string
	currency: "advanced-logic" | "menace" | "entropy-crystals"
	levels: string[]
	objectives: string[]
}

export type CrisisLevelRow = {
	id: string
	path: CrisisPathId
	level: number
	requiredCurrency: number
	tech: string
	theses: number
	project: number
	independent: boolean
	flags: string[] // M43c
	perks: string[]
	awards: string[]
}

export type CrisisObjectiveRow = {
	id: string
	base: number
	perPlayable: number
	perCommunityMember: number
	divideSystems: boolean
	roundTo: number
	minimum: number
	recurring: boolean
	mult: number // M43c
	fromVariable: string
}

export type MenacePerkRow = {
	id: string
	modifiers: ModifierEntry[]
}

export type LatheRow = {
	id: string
	capitalTier: number
	buildDays: number
	limit: number
	awards: string[]
	cost: Record<string, number>
	upkeep: Record<string, number>
	housing: number
	chipResearch: Record<"physics" | "society" | "engineering", number>
	chipLogic: number
	chipMult: number
}

export type CrisisPathCosts = {
	world: { resource: string; amount: number }[]
	needle: { resource: string; amount: number }[]
}

export type CrisisPathConstants = {
	minimumPerkDays: number
	thesisCost: number
	thesisCostPerLevel: number
	worldBuildDays: number
	needleBuildDays: number
	chipLogic: number
	chipResearch: number
	chipUpkeepEnergy: number
	chipDeclineRate: number
	chipEscape: number
	resettleDeclineRate: number
}

export type CrisisPathsTable = {
	paths: CrisisPathRow[]
	levels: CrisisLevelRow[]
	objectives: CrisisObjectiveRow[]
	perks: MenacePerkRow[]
	lathe: LatheRow[]
	costs: [CrisisPathCosts]
	resolutions: { id: string; count: number }[]
	nexusStages: { id: string }[]
	constants: [CrisisPathConstants]
}

export type BudgetFlagOp =
	| "expansion-plan"
	| "recently-lost-war"
	| "potential-claims"
	| "all-traditions"
	| "overlord"
	| "proposing-resolution"
	| "wants-agreement"
	| "crisis-neighbour"
	| "crisis-faction"
	| "exhibit-locked"
	| "planet-artificial"
	| "planet-colony"
	| "planet-homeworld"
	| "planet-starting-type"
	| "planet-major-capital"
	| "planet-capital"
	| "planet-unity-blocker"
	| "base-upgradable"
	| "base-upgrading"
	| "base-arkship"
	| "base-spinal-free"
	| "system-relay"
	| "system-capital"
	| "megastructure-upgradable"
	| "megastructure-upgrading"

export type BudgetCountOp =
	| "naval-used"
	| "starbase-used"
	| "colonies"
	| "colonize-plans"
	| "threat"
	| "exploitable-planets"
	| "arkship-fleets"
	| "star-eaters"
	| "uncleared-blockers"
	| "free-district-slots"
	| "free-districts"
	| "planet-size"
	| "planet-ascension-tier"
	| "planet-pop-amount"
	| "base-module-count"
	| "base-building-count"

export type BudgetNameOp = "edict-active" | "planet-class" | "planet-deposit" | "planet-modifier" | "base-module" | "megastructure-type"

export type BudgetCondition =
	| { op: "const"; value: boolean }
	| { op: "and"; args: BudgetCondition[] }
	| { op: "or"; args: BudgetCondition[] }
	| { op: "not"; arg: BudgetCondition }
	| { op: "owner"; predicate: Predicate }
	| { op: BudgetFlagOp }
	| { op: BudgetCountOp; cmp: Comparator; value: number }
	| { op: BudgetNameOp; value: string }
	| { op: "stockpile" | "income"; resource: string; cmp: Comparator; value: number }
	| { op: "years-after"; start: number; cmp: Comparator; value: number }
	| { op: "upgradable-fleet"; value: boolean }
	| { op: "spy-network-level"; value: number }
	| { op: "base-size"; cmp: Comparator; value: string }
	| { op: "terraform-candidate"; kind: string }
	| { op: "planets" | "border-planets"; cmp: Comparator; value: number; where: BudgetCondition }
	| { op: "bases"; primary: boolean; cmp: Comparator; value: number; where: BudgetCondition }
	| { op: "megastructures"; cmp: Comparator; value: number; where: BudgetCondition }
	| { op: "base-planet" | "fleet-base" | "system-border" | "system-neighbour" | "system-base"; where: BudgetCondition }

export type BudgetModifier = { effect: "factor" | "add" | "times-years"; value: number; when: BudgetCondition }

export type BudgetValue = { base: number; modifiers: BudgetModifier[] }

export type BudgetEntryType = "expenditure" | "upkeep"

export type BudgetEntry = {
	id: string
	resource: string
	type: BudgetEntryType
	category: string
	requireUsableEdict: boolean
	potential: BudgetCondition
	weight: BudgetValue
	// [JUSTIFICATION] the file omits desired_min on most entries, which then have no minimum
	desiredMin: BudgetValue | null
	// [JUSTIFICATION] the file omits desired_max on most entries, which then have no maximum
	desiredMax: BudgetValue | null
}

export type AiBudgetTable = { entries: BudgetEntry[]; constants: [{ midGameStart: number; endGameStart: number }] }

export type AuraSide = "owner" | "neutral" | "rival"

export type AuraTarget = "fleet" | "planet"

export type AuraModifierRow = { modifiers: ModifierEntry[] }

export type AuraLevelRow = { end: number } & Record<AuraSide, Record<AuraTarget, AuraModifierRow[]>>

export type AuraScaledRow = {
	flag: string
	modifiers: ModifierEntry[]
}

export type AuraTypeRow = {
	id: string
	patron: string
	levels: AuraLevelRow[]
	scaled: AuraScaledRow[] // M46g owner planet modifiers multiplied by an owner variable (00_auras.txt:1275-1297)
}

export type AuraWideRow = {
	side: AuraSide
	target: AuraTarget
	flag: string
	gestalt: "any" | "yes" | "no"
	atWar: boolean
	modifiers: ModifierEntry[]
}

export type AuraConstants = {
	clashLoserDecrease: number
	nonPsionicPop: number
	psionicPop: number
	happyThreshold: number
	happyIntensity: number
	neighborLevel2: number
	neighborLevel3: number
	sectorLeaderPerLevel: number
	psionicLeaderTraits: string[] // M46g
	shroudedPlanet: number
	emitter: number
	offices: number
	suppressorDecrease: number
	sealDecrease: number
	sealNeighborTerms: number // M46g
	sealDisabledFlag: string
	sealRelic: string
	sealRelicUnity: number
	sealRelicNavalCap: number
	sealAiNeighborHostile: number
	sealAiOwnHostile: number
	sealAiRush: number
	sealAiRushBelow: number
	hindsightChoices: number
	hindsightAi: { max: number; factor: number }[]
	hindsightExcluded: string[]
	transformationClasses: string[]
	artificialClasses: string[]
	relicClass: string
	gaiaClass: string
	gaiaSize: number
	surgeDecrease: number
	accordYears: number
	soulsTrust: number
	soulsFavors: number
	soulsFavorCap: number
	soulsLoyalty: number
	soulsCohesion: number
	soulsYears: number
	soulsCrime: number
	ascensionMax: number
	digestDevastation: number
	generationPops: number
	foresightProgress: number
	favorRewards: IncomeGrantRow[]
	disconnectedDecrease: number
	surgeReset: number
	surgeFlagYears: number
	colonyFlagYears: number
	shroudstoneDeposits: number
	daysPerMonth: number
	newlySpawnedMonths: number
	popDivisor: number
	happinessMult: number
	jobWorkforce: number
	hyperlaneRange: number
}

export type AurasTable = {
	types: AuraTypeRow[]
	wide: AuraWideRow[]
	surges: Record<string, ShroudOp[]>
	constants: [AuraConstants]
}

export type EvopredConstants = {
	stageBase: number
	choiceCount: number
	freshWeight: number
	exhaustedWeight: number
	incorporateMult: number
	purgePerJob: number
	purgePerPop: number
	consumeMult: number
	hiveMutationMult: number
	speciesWeight: number
	synthesizeMult: number
	democraticMutationMult: number
	councilWeight: number
	subjectWeight: number
	megacorpWeight: number
	megacorpMutationMult: number
	titheLoyalty: number
	titheMonthlyLoyalty: number
	agendaMult: number
	traditionMult: number
	fruitDaysPerSize: number
	smallShare: number
	mediumShare: number
	largeShare: number
}

export type EvopredChoiceRow = { id: string; weight: number; dnaBonus: number; dna: string }

export type EvopredBlockerRow = { id: string; progress: number }

export type EvopredApexRow = { id: string; modifiers: ModifierEntry[] }

export type EvopredTable = {
	constants: [EvopredConstants]
	blockers: EvopredBlockerRow[]
	choices: EvopredChoiceRow[]
	tier3Research: { mult: number; min: number; max: number }
	tier4Research: { mult: number; min: number; max: number }
	consumeAllowed: Predicate
	canHarvest: Predicate
	apex: EvopredApexRow[]
	hiveLinks: { from: string; days: number }[]
	hivePeriod: number
	naturalClasses: string[]
	advancedTraditions: string[]
	speciesTypes: string[]
	approaches: string[]
}

export type MutationSwapRow = {
	authority: string
	evopred: boolean
	nomadic: "yes" | "no" | "any"
	modifiers: ModifierEntry[]
}

export type MutationTable = {
	swaps: MutationSwapRow[]
}

