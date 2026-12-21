import type { GameState } from "@/model/starreach/state/types"

export type AscendColonyCommand = {
	kind: "ascend-colony"
	empire: number
	colony: number
}

export type AscensionRejection = "invalid-empire" | "invalid-colony" | "ascension-locked" | "ascension-capped" | "no-unity"

export type AscensionResult = { accepted: true } | { accepted: false; reason: AscensionRejection }

export type AscensionParams = {
	state: GameState
	command: AscendColonyCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}
