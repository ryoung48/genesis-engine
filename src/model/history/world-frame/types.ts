import type { CensusEconomy } from "@/model/history/record/types"
import type { TreasuryBudget } from "@/model/history/sim/engine/economy/treasury-budget/types"
import type { Route } from "@/model/society/infrastructure/transport/types"

export interface Ruler {
	name: string
	dynasty: string | null
}

export interface NationRelations {
	overlord: number
	vassals: number[]
	vassalSubjectTypes: Array<{ nationId: number; subjectType: string }>
	unionSeniorOf: number[]
	unionJuniorPartner: number
	allies: number[]
	guarantees: number[]
	royalMarriages: number[]
}

export interface NationFrame {
	id: number
	name: string
	color: readonly [number, number, number]
	capitalProvince: number
	government: string
	governmentReform: string
	// [JUSTIFICATION] A nation can be between rulers or awaiting a succession.
	ruler: Ruler | null
	birthTimeMs: number
	deathTimeMs: number
	relations: NationRelations
	wealth: number
	optimalWealth: number
	isEmperor: boolean
	isElector: boolean
	organizations: Array<{ orgId: string; role: string }>
}

export interface PartitionRow {
	id: number
	// Identifier shared by events and reference maps.
	key: string
	name: string
	color: readonly [number, number, number]
}

export interface WarFrame {
	id: number
	name: string
	rebel: boolean
	attackers: number[]
	defenders: number[]
	// Nations fighting against the crown; empty unless the war is a rebellion or a throne war.
	rebels: number[]
	occupiedProvinces: number[]
}

export interface OrganizationFrame {
	orgId: string
	role: string
	province: number
}

export interface TitleFrame {
	count: number
	tier: Uint8Array
	seat: Int32Array
	holder: Int32Array
	regionOf: Int32Array
}

export interface NationEconomy {
	treasury: number
	revenue: number
	army: number
	professionalShare: number
	ships: number
	budget: TreasuryBudget | null
	treasurySafe: number
	treasuryChange: number
}

export interface EpidemicFrame {
	id: number
	diseaseId: number
	tier: number
	originProvince: number
}

export interface WorldFrame {
	routes: Route[]
	markets: Int32Array | null
	timeMs: number
	provinceCount: number
	provinceNation: Int32Array
	provinceParent: Int32Array
	provinceController: Int32Array
	provinceCulture: Int32Array
	provinceReligion: Int32Array
	provinceCultureBlendSecondary: Int32Array
	provinceHre: Uint8Array
	// [JUSTIFICATION] Earth frames carry no land status.
	provinceStatus: Uint8Array | null
	provincePopulation: Float32Array
	provincePopulationUrban: Float32Array
	provinceDevelopment: Float32Array
	provinceTechLevel: Float32Array
	provinceDisease: Int32Array
	provinceDiseaseTier: Uint8Array
	provinceEpidemic: Int32Array
	provinceDiseaseProgress: Float32Array
	provinceDiseaseAftermath: Float32Array
	// [JUSTIFICATION] Earth records carry no census, so they have no economy.
	economy: CensusEconomy | null
	// [JUSTIFICATION] Earth frames have no de jure title layer.
	titles: TitleFrame | null
	nations: Map<number, NationFrame>
	wars: WarFrame[]
	organizations: OrganizationFrame[]
	cultures: PartitionRow[]
	religions: PartitionRow[]
	diseases: PartitionRow[]
	epidemics: EpidemicFrame[]
	nationCount: number
	totalPopulation: number
}

export interface IsOccupiedParams {
	frame: WorldFrame
	province: number
}

export interface HreMemberNationsParams {
	frame: WorldFrame
}

export interface NationFrameParams {
	frame: WorldFrame
	nationId: number
}

export interface DirectReport {
	seat: number
	tier: number
	nation: number
}

export interface DirectReportsParams {
	frame: WorldFrame
}

export interface OrgMemberProvincesParams {
	frame: WorldFrame
	orgId: string
}

export interface OrgForeignHoldersParams {
	frame: WorldFrame
	orgId: string
}

export interface RenderInputs {
	assignment: Int32Array
	seeds: Int32Array
	names: string[]
	cultureAssignment: Int32Array
	cultureCount: number
	cultureNames: string[]
	religionAssignment: Int32Array
	religionCount: number
	religionNames: string[]
	cultureByProvince: (string | null)[]
	religionByProvince: (string | null)[]
}

export interface ToRenderInputsParams {
	frame: WorldFrame
}

export interface SameValueParams {
	a: unknown
	b: unknown
}

export interface StabilizeParams {
	previous: WorldFrame
	next: WorldFrame
}
