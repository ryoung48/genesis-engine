import type { InterferenceLevel, InterferenceParams } from "@/model/starreach/actors/primitives/types"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"

const FANATIC_XENOPHOBE = "fanatic-insular"

function of({ state, empire }: InterferenceParams): InterferenceLevel {
	if (PERSONALITY.has({ state, empire, behaviour: "dominator" })) return "aggressive"
	if (PERSONALITY.has({ state, empire, behaviour: "infiltrator" }) || state.governments[empire]!.ethics.includes(FANATIC_XENOPHOBE)) return "active"
	return "subtle"
}

export const NATIVE_INTERFERENCE = { of }
