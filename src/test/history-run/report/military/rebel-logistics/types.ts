import type { RecruitmentLimits } from "@/model/history/sim/engine/military/recruitment/types"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"

export type ObservationSource = "initial" | "mobilization" | "annual" | "battle"

export interface RebelLogisticsObservation {
	time: number
	war: number
	goal: "independence" | "throne"
	nation: number
	role: "crown" | "rebel" | "backer"
	source: ObservationSource
	population: number
	techLevel: number
	surplus: number
	uncappedTargets: number
	targets: number
	professionalShare: number
	enrolled: number
	deployed: number
	knee: number
	targetLimited: boolean
	limits: RecruitmentLimits
	fieldKnee: number
	coalitionDeployed: number
	beyondKnee: boolean
}

export interface AttachParams {
	engine: HistoryState
	record: (observation: RebelLogisticsObservation) => void
}
export interface ObserveParams {
	engine: HistoryState
	war: War
	nation: number
	source: ObservationSource
}
export interface SampleParams {
	source: ObservationSource
}
export interface AttachedDiagnostics {
	sample: (params: SampleParams) => void
	detach: () => void
}
