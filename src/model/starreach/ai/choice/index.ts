import type { BestParams } from "@/model/starreach/ai/choice/types"
import { CONDITIONS } from "@/model/starreach/conditions"

function best({ context, options }: BestParams): string | undefined {
	let pick: string | undefined
	let top = 0
	for (const option of options) {
		const weight = CONDITIONS.weight({ weight: option.weight, context })
		if (weight > top) {
			top = weight
			pick = option.id
		}
	}
	return pick
}

export const CHOICE = { best }
