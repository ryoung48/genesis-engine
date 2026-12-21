import type { GameState } from "@/model/starreach/state/types"

export type ThreatRef = {
	state: GameState
	holder: number
	source: number
}

export type AddThreatRef = ThreatRef & {
	amount: number
}

export type EmpireThreatRef = {
	state: GameState
	empire: number
}

export type SharedThreatRef = {
	state: GameState
	a: number
	b: number
}
