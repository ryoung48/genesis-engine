import type { NamedSource } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type StepParams = {
	state: GameState
}

export type AiStep = (params: StepParams) => void

export type MonthlyStep = (params: StepParams) => void

export type GenerationStep = (params: StepParams) => void

export type DomainRegistration = {
	modifierSources: NamedSource[]
	aiSteps: AiStep[]
	monthlySteps: MonthlyStep[]
	generationSteps: GenerationStep[]
}

export type InstallParams = {
	domains: DomainRegistration[]
}
