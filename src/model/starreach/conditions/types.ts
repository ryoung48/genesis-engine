import type { PeerScope, Predicate, WeaponPreference, Weight } from "@/model/starreach/tables/types"

export type PlanetContext = {
	kind: "planet"
	planetClass: string
	climate: string | null
	size: number
	moons: number
	features: string[]
	deposits: string[]
	systemPlanets: number // M45
	freeDistricts: Record<string, number>
	homeSystem: boolean
	homeCluster: boolean
	isStar: boolean
	asteroid: boolean
	inNebula: boolean
	isMoon: boolean
	hasMoon: boolean
	colonizable: boolean
	primaryStar: boolean
}

export type GalacticContext = {
	globalFlags: string[]
	breaches: string[]
	denounced: boolean
	custodian: boolean
	emperor: boolean
	hasCustodian: boolean
	hasEmperor: boolean
	contactFallen: boolean
	khanSatrapies: number
	crusadeRunning: boolean
	imperialAuthority: number
	overlordNeutral: boolean
	overlordOnCouncil: boolean
	overlordEmperor: boolean
	overlordRank: number
	extended: boolean
	permanent: boolean
	rank: number
	yearsSinceCommunity: number
	councilSize: number
}

export type PowerLevels = {
	fleet: number
	all: number
}

export type Relation = {
	same: boolean
	rival: boolean
	contact: boolean
	atWar: boolean
	power: PowerLevels
	intel: number
}

export type SpeciesView = {
	living: string
	citizenship: string
}

export type FromScope = {
	context: EmpireContext
	toward: Relation
}

export type EmpireContext = {
	kind: "empire"
	countryType: string // M51b
	from: FromScope | null
	prev: Relation | null
	peers: (scope: PeerScope) => EmpireContext[]
	overlord: EmpireContext | null
	targets: string[]
	agreements: string[]
	monthlyIncome: Record<string, number>
	stockpile: Record<string, number>
	deficits: string[]
	edicts: string[] // M57b
	navalUsed: number
	maxCrime: number
	syndicateOffice: boolean
	speciesViews: SpeciesView[]
	galactic: GalacticContext // M51
	ethics: string[]
	authority: string
	authorityKind: string
	civics: string[]
	validCivics: string[]
	origin: string
	techs: string[]
	traditions: string[]
	ascensionPerks: string[]
	policyFlags: string[]
	traits: string[]
	archetype: string
	speciesClass: string
	idealClass: string
	councilTraits: string[]
	isSubject: boolean
	atWar: boolean
	validPersonality: boolean
	expansionPlan: boolean
	numRivals: number
	waystationPacts: number
	preSapients: boolean
	hasFederation: boolean
	rulerEthic: string
	councilEthics: string[]
	rulerInEmpire: boolean
	builtMegastructure: boolean
	nomadic: boolean // M37
	poorHabitabilityBorder: boolean // M50
	poorHabitabilityOwned: boolean
	resolutionFlags: string[]
	inCommunity: boolean
	communityFormed: boolean
	onCouncil: boolean
	activeResolutions: string[]
	personality: string
	weaponPreference: WeaponPreference
	shipRoles: readonly string[]
	armorRatio: number
	shieldsRatio: number
	behaviours: string[]
	yearsPassed: number
	ownedPlanets: number // M50
	galaxyPercentage: number // M41
	focusMetrics: Record<string, number>
	relics: string[] // M29b
	flags: Record<string, number>
	ownedBuildings: string[] // M40
}

export type ColonyContext = {
	kind: "colony"
	empire: EmpireContext
	isCapital: boolean
	homeworld: boolean
	capitalTier: number
	planetClass: string
	climate: string | null
	districtSets: string[]
	districts: Record<string, number>
	unclearedBlockers: number
	zones: string[]
	buildings: string[]
	features: string[]
	deposits: string[]
	systemResources: string[]
	size: number
	designation: string
	holdings: string[]
	modifiers: string[]
	ownerModifiers: string[]
	hasSlaves: boolean
	constructing: boolean
	popAmount: number
	freeHousing: number
	freeAmenities: number
	crime: number
	devastation: number
	freeJobs: number
	freeDistrictSlots: number
	freeBuildingSlots: number
	openJobs: string[]
}

export type SituationContext = {
	kind: "situation"
	scope: EmpireContext | ColonyContext
	flags: string[]
	approach: string
	stage: string
	progress: number
	types: string[]
}

export type ConditionContext = PlanetContext | EmpireContext | ColonyContext | SituationContext

export type EvaluateParams = {
	predicate: Predicate
	context: ConditionContext
}

export type WeightParams = {
	weight: Weight
	context: ConditionContext
}

export type EmpireContextInit = Partial<Omit<EmpireContext, "kind">>

export type ColonyContextInit = Partial<Omit<ColonyContext, "kind">> & Pick<ColonyContext, "empire">
