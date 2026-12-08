import type { SphereMesh } from "@/model/mesh/types"
import type {
	ChronicleCache,
	ChronicleSnapshot,
} from "@/model/pipelines/chronicle-snapshot/types"
import type {
	DerivedProvinceSociety,
	DeriveProvinceSocietyInput,
} from "@/model/pipelines/derive-province-society/types"
import type { PostPipelineOutput } from "@/model/pipelines/post-elevation/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { RouteComputation } from "@/model/society/infrastructure/trade/routing/types"

export type SocietyTailPost = DeriveProvinceSocietyInput["post"] &
	Pick<PostPipelineOutput, "farming" | "settlementSource" | "settlementYear">

export interface SocietyTailParams {
	mesh: SphereMesh
	params: GenesisParams
	isLand: Uint8Array
	post: SocietyTailPost
	cache: ChronicleCache | null
	onProgress: ((label: string, pct?: number) => void) | undefined
}

export interface SocietyTailResult {
	chronicle: { cache: ChronicleCache; snapshot: ChronicleSnapshot } | null
	provinceSociety: DerivedProvinceSociety
	urbanPopulation: Float32Array
	development: Float32Array
	routes: RouteComputation | null
	societyMs: number
	infrastructureMs: number
	infrastructureStages: StageTiming[]
}
