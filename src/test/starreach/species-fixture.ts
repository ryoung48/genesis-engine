import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

export function speciesBase(seed: string): ArrayBuffer {
	REGISTRY.installAll()
	return STATE.serialize(STARREACH_GENERATION.create({ seed, shape: "spiral_2" }))
}

export function copyOf(base: ArrayBuffer): GameState {
	return STATE.deserialize(base.slice(0))
}
