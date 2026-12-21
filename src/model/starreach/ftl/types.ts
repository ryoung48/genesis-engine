import type { FleetRejection } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type JumpCommand = {
	kind: "jump"
	empire: number
	fleet: number
	system: number
}

export type JumpRejection = FleetRejection | "no-jump-drive" | "out-of-range" | "on-cooldown" | "inhibited" | "same-system"

export type JumpResult = { accepted: true } | { accepted: false; reason: JumpRejection }

export type JumpParams = {
	state: GameState
	command: JumpCommand
}

export type InhibitParams = {
	state: GameState
	system: number
	empire: number
}

export type DistanceParams = {
	state: GameState
	from: number
	to: number
}

export type BoldParams = {
	own: number
	defender: number
}

export type DayParams = {
	state: GameState
}
