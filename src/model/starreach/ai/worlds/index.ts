import { AI_TERRAFORM } from "@/model/starreach/ai/terraform"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function step({ state }: StepParams): void {
	AI_TERRAFORM.convert({ state, special: true })
}

export const AI_WORLDS = { step }
