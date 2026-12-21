import type { StrengthParams } from "@/model/history/sim/engine/military/strength/types"

const LEVY_STRENGTH = 0.75

function of({ soldiers, share }: StrengthParams): number {
	return soldiers * (LEVY_STRENGTH + (1 - LEVY_STRENGTH) * share)
}

export const ARMY_STRENGTH = { of }
