import type { StepContext } from "@/model/history/chronicle/types"

export interface FormParams {
	ctx: StepContext
	size: number
	colony: boolean
}

export interface GovernmentStepParams {
	ctx: StepContext
}
