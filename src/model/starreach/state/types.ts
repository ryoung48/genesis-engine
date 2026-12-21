import type { UnpluggedState } from "@/model/starreach/unplugged/types"
import type { BranchOfficesState } from "@/model/starreach/branch-offices/types" // M31
import type { ApocalypseState } from "@/model/starreach/apocalypse/types" // M32
import type { ActorsState } from "@/model/starreach/actors/types"
import type { BioState } from "@/model/starreach/vivarium/types" // M35
import type { ArchiveState } from "@/model/starreach/archive/types" // M39
import type { CreaturesState } from "@/model/starreach/creatures/types" // M39
import type { VoidwormsState } from "@/model/starreach/voidworms/types" // M39b
import type { EvopredState } from "@/model/starreach/evolutionary-predators/types" // M36
import type { MutationState } from "@/model/starreach/mutation/types" // M36
import type { EmpireShroud } from "@/model/starreach/shroud/types"
import type { AurasState } from "@/model/starreach/shroud/auras/types" // M46f
import type { EmpireArtifacts } from "@/model/starreach/artifacts/types"
import type { RelicsState } from "@/model/starreach/relics/types"
import type { HistoryState } from "@/model/starreach/history/types"
import type { ScoreState } from "@/model/starreach/score/types"
import type { Claim } from "@/model/starreach/claims/types"
import type { ArmiesState } from "@/model/starreach/armies/types"
import type { EmpireFocus } from "@/model/starreach/focus/types"
import type { FlagLedger } from "@/model/starreach/flags/types"
import type { CombatState } from "@/model/starreach/combat/types"
import type { CompositionState } from "@/model/starreach/composition/types"
import type { Colony } from "@/model/starreach/colonies/types"
import type { CommunityState } from "@/model/starreach/diplomacy/community/types"
import type { FederationsState } from "@/model/starreach/diplomacy/federations/types"
import type { RelationsState } from "@/model/starreach/diplomacy/relations/types"
import type { WarsState } from "@/model/starreach/war/types"
import type { Subject } from "@/model/starreach/diplomacy/subjects/types"
import type { EspionageState } from "@/model/starreach/espionage/types"
import type { RevoltsState } from "@/model/starreach/revolts/types"
import type { ShortagesState } from "@/model/starreach/shortages/types"
import type { SituationsState } from "@/model/starreach/situations/types"
import type { LclusterState } from "@/model/starreach/lcluster/types" // M25
import type { OriginChainState } from "@/model/starreach/origin-chains/types" // ORIGINS24
import type { ParagonState } from "@/model/starreach/paragons/types" // M42
import type { CrisisPathsState } from "@/model/starreach/crisis-paths/types" // M41
import type { EventsState } from "@/model/starreach/events/types"
import type { EmpireDesigns } from "@/model/starreach/designs/types"
import type { EmpireStock } from "@/model/starreach/economy/types"
import type { EmpireType } from "@/model/starreach/empire-types/types"
import type { DepositTable } from "@/model/starreach/generation/deposits/types"
import type { FeatureTable } from "@/model/starreach/generation/features/types"
import type { SystemContents } from "@/model/starreach/generation/systems/types"
import type { FleetsState } from "@/model/starreach/fleets/types"
import type { Government } from "@/model/starreach/government/types"
import type { EmpireLeaders } from "@/model/starreach/leaders/types"
import type { KnowledgeState } from "@/model/starreach/knowledge/types"
import type { MarketState } from "@/model/starreach/market/types"
import type { EmpireCouncil } from "@/model/starreach/politics/council/types"
import type { EmpireEdicts } from "@/model/starreach/politics/edicts/types"
import type { EmpireFactions } from "@/model/starreach/politics/factions/types"
import type { EmpirePolicies } from "@/model/starreach/politics/policies/types"
import type { EmpireTraditions } from "@/model/starreach/politics/traditions/types"
import type { SpeciesRights } from "@/model/starreach/pops/types"
import type { RefugeesState } from "@/model/starreach/pops/refugees/types"
import type { MegastructuresState } from "@/model/starreach/megastructures/types"
import type { TerraformState } from "@/model/starreach/terraform/types"
import type { RobotsState } from "@/model/starreach/pops/robots/types"
import type { ModificationState } from "@/model/starreach/species/modification/types"
import type { SectorsState } from "@/model/starreach/sectors/types"
import type { StarbasesState } from "@/model/starreach/starbases/types"
import type { EmpireResearch } from "@/model/starreach/research/types"
import type { Species } from "@/model/starreach/species/types"
import type { TerritoryState } from "@/model/starreach/territory/types"

export type StateTypedArray =
	| Int8Array
	| Uint8Array
	| Int16Array
	| Uint16Array
	| Int32Array
	| Uint32Array
	| Float32Array
	| Float64Array

export type StateValue =
	| number
	| string
	| boolean
	| null
	| undefined
	| StateTypedArray
	| StateValue[]
	| StateRecord

export type StateRecord = { [key: string]: StateValue }

export type CommandLogEntry = {
	day: number
	kind: string
	accepted: boolean
	reason: string
	command: StateRecord
}

export type GalaxyState = {
	shape: string
	systemCount: number
	radius: number
	positions: Float32Array
	laneCount: number
	lanes: Int32Array
	laneAdjOffset: Int32Array
	laneAdjList: Int32Array
	partitionOf: Int32Array
	homes: Int32Array
	systemOwner: Int32Array
	empireNames: string[]
	empireColors: Float32Array
}

export type WorldsState = SystemContents & {
	deposits: DepositTable
	features: FeatureTable
}

export type GameState = {
	seed: string
	day: number
	rng: Uint32Array
	log: CommandLogEntry[]
	species: Species[]
	governments: Government[]
	leaders: EmpireLeaders[]
	empireTypes: EmpireType[]
	galaxy: GalaxyState
	worlds: WorldsState
	stockpiles: EmpireStock[]
	colonies: Colony[]
	techs: string[][]
	research: EmpireResearch[]
	designs: EmpireDesigns[]
	rights: SpeciesRights[]
	knowledge: KnowledgeState
	territory: TerritoryState
	claims: Claim[]
	fleets: FleetsState
	combat: CombatState
	armies: ArmiesState
	focus: EmpireFocus[]
	flags: FlagLedger[]
	composition: CompositionState
	starbases: StarbasesState
	sectors: SectorsState
	traditions: EmpireTraditions[]
	policies: EmpirePolicies[]
	edicts: EmpireEdicts[]
	factions: EmpireFactions[]
	council: EmpireCouncil[]
	market: MarketState
	relations: RelationsState
	federations: FederationsState
	community: CommunityState
	subjects: Subject[]
	wars: WarsState
	actors: ActorsState
	bio: BioState // M35
	archive: ArchiveState // M39
	creatures: CreaturesState // M39
	voidworms: VoidwormsState // M39b
	evopred: EvopredState // M36
	mutation: MutationState // M36
	unplugged: UnpluggedState // M45b
	score: ScoreState
	revolts: RevoltsState
	shortages: ShortagesState
	situations: SituationsState // M22
	lcluster: LclusterState // M25
	espionage: EspionageState
	modification: ModificationState
	robots: RobotsState
	megastructures: MegastructuresState
	terraform: TerraformState
	refugees: RefugeesState
	events: EventsState
	relics: RelicsState
	branchOffices: BranchOfficesState // M31
	apocalypse: ApocalypseState // M32
	artifacts: EmpireArtifacts[]
	shroud: EmpireShroud[]
	auras: AurasState // M46f
	originFlags: string[][] // M20c: per-empire flags set by origin start ops
	originChains: OriginChainState // ORIGINS24
	paragons: ParagonState // M42
	crisisPaths: CrisisPathsState // M41
	history: HistoryState
}

export type CreateEmptyParams = {
	seed: string
}

export type StateRngParams = {
	state: GameState
}

export type ByteWriter = {
	bytes: Uint8Array
	view: DataView
	length: number
}

export type ByteReader = {
	bytes: Uint8Array
	view: DataView
	offset: number
}

export type WriteValueParams = {
	writer: ByteWriter
	value: StateValue
}

export type ReadValueParams = {
	reader: ByteReader
}

export type EnsureCapacityParams = {
	writer: ByteWriter
	extra: number
}

export type WriteBytesParams = {
	writer: ByteWriter
	source: Uint8Array
}
