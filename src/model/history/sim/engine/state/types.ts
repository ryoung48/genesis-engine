import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { TreasuryBudget } from "@/model/history/sim/engine/economy/treasury-budget/types"
import type { EventHeap } from "@/model/history/sim/engine/event-heap"
import type { DiseaseState } from "@/model/history/sim/engine/events/disease/types"
import type { CoronationCounters } from "@/model/history/sim/engine/events/succession/coronation/counters/types"
import type {
	JournalTransaction,
	PendingJournal,
} from "@/model/history/sim/engine/journal/types"
import type { WarSide } from "@/model/history/sim/engine/military/coalition/types"
import type { NavalTotals } from "@/model/history/sim/engine/military/navy/types"
import type { MilitaryTotals } from "@/model/history/sim/engine/military/recruitment/types"
import type { Player } from "@/model/history/sim/engine/player/types"
import type {
	HeirPlan,
	HeirPlanStats,
} from "@/model/history/sim/engine/state/rulers/heirs/types"
import type {
	AgeTable,
	MarriageTie,
	Ruler,
} from "@/model/history/sim/engine/state/rulers/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { DejureTitles, TitleMembers } from "@/model/society/dejure/types"
import type { FarmingResult } from "@/model/society/farming/types"
import type { RouteState } from "@/model/society/infrastructure/trade/routing/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type {
	GenesisNationHierarchy,
	GenesisPartition,
	GenesisProvinces,
} from "@/model/society/types"

export interface RebuildAssignmentParams {
	state: HistoryState
}

export type WarGoal = "conquest" | "independence" | "throne" | "claim"
export type Relation =
	| "NONE"
	| "OVERLORD"
	| "VASSAL"
	| "TRIBUTARY"
	| "SUZERAIN"
	| "PU_SENIOR"
	| "PU_JUNIOR"
	| "ALLY"
	| "WAR"
	| "COLONY"
export type Disposition =
	| "RIVAL"
	| "SUSPICIOUS"
	| "NEUTRAL"
	| "FRIENDLY"
	| "TRUSTED"

export interface StartWarParams {
	state: HistoryState
	attacker: number
	defender: number
	rng: SharedRng
	goal: WarGoal
}

import type { Siege } from "@/model/history/sim/engine/events/siege/types"
import type { Landing } from "@/model/history/sim/engine/military/passage/types"

export interface War {
	siege: Siege | null
	idx: number
	attacker: number
	defender: number
	startTime: number
	// [JUSTIFICATION] A running war has no end time until it is resolved.
	endTime?: number
	goal: WarGoal
	backers: number[]
	refusedCalls: Set<number>
	// Ruler ids of the throne held and of the claimant when the war began; -1
	// when the war has no such ruler.
	originalCrownRuler: number
	claimantRuler: number
	participants: Record<number, WarSide>
	// Soldiers each member held when it joined.
	entry: Record<number, number>
	occupied: number[]
	battleScore: number
	// Whether the one negotiated peace this war gets has been tried.
	dealConsidered: boolean
	// Allies in the war's last logged coalition; they stay until exhausted,
	// while newcomers must also be out of debt to join.
	allies: Set<number>
	// Province each side's army stands on, -1 while it is still at its lead's
	// capital, and when the armies last fought.
	camps: Record<WarSide, number>
	frontTime: number
	// A crossing that got past the enemy's fleet and is due to go ashore.
	landing: Landing | null
}

export interface Indemnity {
	payer: number
	receiver: number
	until: number
}

interface ActiveWarOptions {
	// [JUSTIFICATION] Fixtures and seeded wars default to conquest.
	goal?: WarGoal
	startTime?: number
	nextBattleTime?: number
	occupied?: number[]
	rebellion?: {
		overlord: number
		subject: number
		goal: WarGoal
	}
}

export interface LeaderRuntime {
	idx: Int32Array
	birth: Float64Array
	targetUrban: Float32Array
	nameSeed: Int32Array
	rulerId: Int32Array
	nameOrigin: Int32Array
	sex: Uint8Array
	death: Float64Array
}

export interface RulerSequence {
	nextRuler: number
	nextDynasty: number
}

export interface EngineNote {
	tag: string
	time: number
	data: Record<
		string,
		number | number[] | string | (string | null)[] | boolean | undefined
	>
}

export interface RealmCacheEntry {
	population: number
	// Residents weighted by each province's reach from the capital, for recruitment.
	manpower: number
	// Manpower of the realm's port provinces, the pool its navy crews come from.
	coastalManpower: number
	censusVersion: number
	techLevel: number
	revenue: number
	stateMaintenance: number
	// Grams of silver of output per resident, before extraction.
	outputPerHead: number
}

// Per-province memo of economy terms, each keyed by the inputs it was computed from.
export interface ProvinceEconomyCache {
	capital: Int32Array
	mobility: Float64Array
	distanceMultiplier: Float64Array
	techLevel: Float64Array
	techFactor: Float64Array
	// Output against the world mean set by the price of the province's good.
	goodFactor: Float64Array
}

export interface LandCounters {
	absorptions: number
	absorptionViolations: number
	settlements: number
	unmetDemand: number
}

export interface LandRuntime {
	// Whether the arrival field and the target profile drive this run.
	governed: boolean
	// Distance past which the chance of declaring a war falls by 1/e per further step.
	reachKm: number
	// Laxity added per doubling of realm size past a kingdom and of distinct cultures.
	cohesionStep: number
	predecessor: Int32Array
	order: Int32Array
	cursor: number
	habitable: number
	areaKm2: Float32Array
	// 1 where most people foraged at the last census.
	foraging: Uint8Array
	// Mean distance between adjacent habitable provinces.
	spacingKm: number
	// Target share of habitable provinces that is state-held at the last census.
	stateHeldTarget: number
	// Per size bucket, the actual and target share of state-held provinces.
	shares: Float64Array
	targets: Float64Array
	// Provinces each live realm held at the last census, by root.
	realmSize: Int32Array
	counters: LandCounters
}

export interface HistoryState {
	// The realm a person is playing; null while the simulation runs itself.
	player: Player | null
	marriageTies: Map<number, MarriageTie>
	unionGenerations: Map<number, number>
	dynastyOrigin: Map<number, number>
	rulerSequence: RulerSequence
	// Succession promises keyed by the person who owns them, never by realm.
	heirPlans: Map<number, HeirPlan>
	// Planned primary child to the owner whose plan names them.
	heirPrimaryOwner: Map<number, number>
	heirPlanStats: HeirPlanStats
	// Realms currently holding each ruler, unions included.
	rulerRealmCounts: Map<number, number>
	// Rulers whose realm count or plan changed since the last reconcile.
	changedRulers: Set<number>
	journalSequence: number
	regency: Uint8Array
	coronations: CoronationCounters
	riverByProvince: Uint8Array
	P: number
	// Planet year the run began; political targets are keyed by years since.
	startYear: number
	time: number
	leaderLevel: number

	// Live state, written through FIELDS; sovereign/child caches rebuild from
	// parentCurrent when hierarchyDirty.
	parentCurrent: Int32Array
	childOffset: Int32Array
	childList: Int32Array
	sovereignCurrent: Int32Array
	relationsCurrent: Uint8Array
	dispositionsCurrent: Uint8Array
	relationColumns: Set<number>[]
	hierarchyDirty: boolean
	hierarchyVersion: number
	titles: DejureTitles
	titleMembers: TitleMembers
	seatRank: Uint8Array
	districtSeat: Uint8Array
	// Per realm root: the leader index of the accession owed a coronation when
	// its minority regency ends, or -1.
	coronationOwed: Int32Array
	// Per realm root: 1 while the realm holds the lands of a rank above its
	// own without the title; rewritten by the yearly elevation pass.
	compositeRealm: Uint8Array
	districtRank: Uint8Array
	topTier: Uint8Array
	titleFounded: Uint8Array
	// Provinces whose duchy was destroyed; only they can found a duchy again.
	duchyGap: Uint8Array
	titleLapseSince: Float64Array
	_nationAdjCache?: { offset: Int32Array; list: Int32Array }
	_nationAdjCacheVersion?: number

	// Dense live-value mirrors of the per-province timelines.
	// Read/written at state.time; timelines remain authoritative for historical queries.
	assignmentCurrent: Int32Array
	popRuralCurrent: Float32Array
	popUrbanCurrent: Float32Array
	developmentCurrent: Float32Array
	// 0 = iron age, 1 = late medieval, 2 = early modern, 3 = industrial, 4 = information.
	techLevelCurrent: Float32Array
	startLeader: number
	farming: FarmingResult | null
	// Province × good, the part of its people who make it; null in fixtures
	// without goods.
	goodShares: Float32Array | null
	migrationWave: Float32Array | null
	// Bumped at each census; realmCache entries from an older census are stale.
	censusVersion: number
	realmCache: Map<number, RealmCacheEntry>
	provinceEconomyCache: ProvinceEconomyCache
	// Ducats and enrolled soldiers; meaningful only on sovereign roots.
	treasuryCurrent: Float64Array
	treasuryBudgetCurrent: Map<number, TreasuryBudget>
	armyCurrent: Float64Array
	// When the realm's army and fleet were last recruited and billed; NaN while it is not sovereign.
	armySettledAt: Float64Array
	// When the realm's current spell at war began; NaN at peace.
	campaignSince: Float64Array
	// War time from spells that ended since the last settlement.
	campaignYears: Float64Array
	// Active wars each realm is a member of, by ascending war index.
	warsByMember: Map<number, number[]>
	// Fractional build progress; the fleet that exists is its rounded value.
	shipsCurrent: Float64Array
	navalTotals: NavalTotals
	// Port province: the water body its coast touches, or -1.
	provinceWaterBody: Int32Array
	// Bumped whenever a relation changes; keys the naval exposure cache.
	relationVersion: number
	militaryTotals: MilitaryTotals
	militaryReady: boolean
	// Field army size at the last census; the live value is MILITARY.armySize.
	armySizeCurrent: Float64Array
	revenueCurrent: Float64Array
	// Time until which a plundered province yields no output loot.
	plunderedUntil: Float64Array
	leaderDynCurrent: Int32Array
	leaderNameSeedCurrent: Int32Array
	leaderClaimCurrent: Uint8Array
	leaderBirthYearCurrent: Float32Array
	occupationCurrent: Int32Array

	// Live current-time mirrors for culture blend fields.
	cultureBlendSecondaryCurrent: Int32Array
	cultureBlendWeightCurrent: Float32Array

	// Live per-province war-index lists (mirror of provinceWars derivation).
	provinceWars: number[][]

	provinceSeeds: Int32Array
	provinceAdjOffset: Int32Array
	provinceAdjList: Int32Array
	// Per adjacency entry, 1 when the provinces share a land border and 0 when
	// only water lies between them.
	provinceLandLink: Uint8Array
	provinceSize: Int32Array
	desolate: Uint8Array
	// Land without a sovereign, settled or not; cleared when a state takes it.
	stateless: Uint8Array
	// The part of stateless land nobody has reached yet; the census clears it.
	uninhabited: Uint8Array
	// Calendar year each province is first settled; the sentinel when never.
	settledYear: Int32Array
	// Year routine voyages first reach each province from the origin; the migration start when absent.
	contactYear: Int32Array
	land: LandRuntime
	waterAccess: Uint8Array
	regionProvince: Int32Array
	regionAdjOffset: Int32Array
	regionAdjList: Int32Array
	regionIsLand: Uint8Array
	r_xyz: Float32Array
	province_xyz: Float32Array
	planetRadiusKm: number
	// Genesis topography and vegetation codes at each province's seed region.
	provinceTopography: Uint8Array
	provinceVegetation: Uint8Array
	habitability: Float32Array
	culture: Int32Array
	heritageOfCulture: Int32Array
	cultureCount: number
	cultureGenderSystems: Uint8Array
	cultureColors: Float32Array
	religion: Int32Array
	religionCount: number
	religionGender: Uint8Array
	religionColors: Float32Array
	nationColors: Float32Array
	governmentType: Uint8Array

	wars: War[]
	truces: Map<number, number>
	indemnities: Indemnity[]
	activeWarIds: Set<number>
	events: EngineNote[]
	journal: JournalTransaction[]
	pendingJournal: PendingJournal
	heap: EventHeap
	leaderRuntime: LeaderRuntime
	roads: RouteState | null
	roadsLastBatchTime: number
	disease: DiseaseState
	landmarks: GenesisLandmarks
}

export interface QueueBattleEventParams {
	state: HistoryState
	warIdx: number
	attacker: number
	time: number
}

export interface ResolveWarParams {
	state: HistoryState
	war: War
	transferred: number[]
	receiver: number
}

export interface OccupiedLandParams {
	state: HistoryState
	war: War
}

export interface WarSidesParams {
	war: War
}

export interface WarSides {
	rebels: number
	crown: number
}

export interface BuildProvinceXyzParams {
	provinceSeeds: Int32Array
	r_xyz: Float32Array
}

export interface ValidateParentArrayParams {
	parent: Int32Array
	provinceCount: number
	context: string
}

export interface ValidateLiveHierarchyParams {
	state: HistoryState
	context: string
}

export interface GetRelationParams {
	state: HistoryState
	a: number
	b: number
}

export interface SetRelationParams {
	state: HistoryState
	a: number
	b: number
	rel: Relation
}

export interface SetDispositionParams {
	state: HistoryState
	a: number
	b: number
	disposition: Disposition
	// [JUSTIFICATION] Low-level state fixtures can set a disposition without an event cause.
	cause?: string
}

export interface GetRulerRelationParams {
	state: HistoryState
	nation: number
}

export interface CanAllyParams {
	state: HistoryState
	a: number
	b: number
}

export interface LandSovereignsParams {
	state: HistoryState
}

export interface GetSovereignParams {
	state: HistoryState
	p: number
}

export interface IsSovereignParams {
	state: HistoryState
	p: number
}

export interface GetChildrenParams {
	state: HistoryState
	p: number
}

export interface GetNationProvincesParams {
	state: HistoryState
	root: number
}

export interface GetNationNeighborsParams {
	state: HistoryState
	nation: number
}

export interface GetProvinceNeighborsParams {
	state: HistoryState
	p: number
}

export interface GetWarAlliesParams {
	state: HistoryState
	nation: number
	type: "offensive" | "defensive"
	target: number
}

export type ReleaseRuler =
	| ({ kind: "draw" } & NewRuler)
	| { kind: "existing"; ruler: Ruler; claim: number }

export interface NewRuler {
	// -1 founds a new dynasty at the seat.
	dynasty: number
	age: AgeTable
	claim: number
}

export interface ReleaseProvinceParams {
	state: HistoryState
	p: number
	rng: SharedRng
	// [JUSTIFICATION] Most releases found a new house, which is the default.
	ruler?: ReleaseRuler
}

export interface ReleaseFactionParams {
	state: HistoryState
	p: number
	rng: SharedRng
	supporters: number[]
	ruler: ReleaseRuler
}

export interface IsProvinceConnectedToParentParams {
	state: HistoryState
	province: number
}

export interface ReleaseDisconnectedProvinceParams {
	state: HistoryState
	province: number
	overlord: number
	rng: SharedRng
}

export interface RepartitionNationParams {
	state: HistoryState
	nation: number
	subjects: number[]
}

export interface ClearRealmDiplomacyParams {
	state: HistoryState
	nation: number
}

export interface ReleaseSubjectRelationsParams {
	state: HistoryState
	nation: number
}

export interface FixConnectionsParams {
	state: HistoryState
	nation: number
	rng: SharedRng
}

export interface SettleCutOffParams {
	state: HistoryState
	nation: number
	other: number
	rng: SharedRng
}

export interface CreateActiveWarParams {
	state: HistoryState
	attacker: number
	defender: number
	rng: SharedRng
	options?: ActiveWarOptions
}

export interface ProvinceDistanceSqParams {
	state: HistoryState
	a: number
	b: number
}

export interface CreateHistoryStateParams {
	seed: number
	nations: GenesisNationHierarchy
	provinces: GenesisProvinces
	population: ProvincePopulation
	coastal: Uint8Array
	riverVisible: Uint8Array
	r_xyz: Float32Array
	cultures: GenesisPartition
	// [JUSTIFICATION] Some generated worlds have no heritage partition.
	heritages?: GenesisPartition
	// [JUSTIFICATION] Some generated eras do not create religious partitions.
	religions?: GenesisPartition
	// [JUSTIFICATION] Earth imports and worlds without religions have no gender preference.
	religionGender?: Uint8Array
	waterAccess?: Uint8Array
	// [JUSTIFICATION] Earth imports have no water-body data and so no ports.
	provinceWaterBody?: Int32Array
	landmarks?: GenesisLandmarks
	regionProvince?: Int32Array
	regionAdjOffset?: Int32Array
	regionAdjList?: Int32Array
	regionIsLand?: Uint8Array
	leaderLevel: number
	planetRadiusKm: number
	topography: Uint8Array | null
	vegetation: Uint8Array | null
	reachKm: number
	cohesionStep: number
}

export interface ClaimStatelessParams {
	state: HistoryState
	nation: number
	province: number
}

export interface OriginOfParams {
	state: HistoryState
	realm: number
}

export interface SeatRulerParams {
	state: HistoryState
	p: number
	ruler: Ruler
	claim: number
	// Whether a reign counts toward merging the realm's union juniors.
	natural: boolean
	rng: SharedRng
}

export interface FoundRulerParams {
	state: HistoryState
	p: number
	ruler: NewRuler
	rng: SharedRng
}

export interface ShareRulerParams {
	state: HistoryState
	senior: number
	ruler: Ruler
	claim: number
	rng: SharedRng
}

export interface DetachJuniorParams {
	state: HistoryState
	junior: number
	senior: number
	rng: SharedRng
}

export interface RegroupParams {
	state: HistoryState
	generations: Map<number, number>
}

export interface SeedRulersParams {
	state: HistoryState
	rng: SharedRng
}

export interface UnionRealmParams {
	state: HistoryState
	p: number
}

export interface UnionPairParams {
	state: HistoryState
	junior: number
	senior: number
}

export interface RealmPairParams {
	state: HistoryState
	a: number
	b: number
}

export interface UniteParams {
	state: HistoryState
	a: number
	b: number
	// The living ruler the whole resulting group shares.
	ruler: Ruler
	claim: number
	rng: SharedRng
}

export interface UnionLink {
	senior: number
	junior: number
}

export interface ReleaseFactionsParams {
	state: HistoryState
	seats: { p: number; supporters: number[]; ruler: ReleaseRuler }[]
	rng: SharedRng
}

export interface ReconcileGovernmentParams {
	state: HistoryState
	realm: number
	rng: SharedRng
}

export interface EndMarriageAllianceParams {
	state: HistoryState
	key: number
}

export interface EndMarriageTiesParams {
	state: HistoryState
	realm: number
}
