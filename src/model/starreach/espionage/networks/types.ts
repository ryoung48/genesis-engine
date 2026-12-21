import type { ModifierKey } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type NetworkRef = {
	state: GameState
	empire: number
	target: number
}

export type ModifierSumRef = {
	state: GameState
	empire: number
	key: ModifierKey
}

export type AmountRef = NetworkRef & {
	amount: number
}

export type BuildResult = { accepted: true } | { accepted: false; reason: "invalid-empire" | "same-empire" | "eliminated" | "no-contact" | "network-exists" | "no-envoy" }
