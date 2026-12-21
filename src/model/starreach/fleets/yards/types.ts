import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"

export type BuildOrder = {
	kind: ShipKind
	design: number
	remaining: number
	federation: number
}

export type Yard = {
	empire: number
	system: number
	orders: BuildOrder[]
	alloysSpent: number
}

export type BuildShipCommand = {
	kind: "build-ship"
	empire: number
	yard: number
	ship: ShipKind
}

export type YardRejection = "invalid-empire" | "unknown-yard" | "not-owner" | "not-buildable" | "hull-limit" | "no-capital-yards" | "queue-full" | "unaffordable"

export type YardResult = { accepted: true } | { accepted: false; reason: YardRejection }

export type YardParams = {
	state: GameState
	command: BuildShipCommand
}

export type AffordParams = {
	state: GameState
	empire: number
	cost: Record<string, number>
}

export type QueuedParams = {
	state: GameState
	empire: number
	kind: ShipKind
}

export type StartingFleetRef = {
	state: GameState
	empire: number
}

export type StartingFleetParams = StartingFleetRef & {
	system: number
}

export type ShipListParams = StartingFleetRef & {
	kinds: readonly ShipKind[]
}

export type KindParams = StartingFleetRef & {
	kind: ShipKind
}

export type ReanimatedParams = StartingFleetRef & {
	count: number
}

export type YardOfParams = {
	state: GameState
	empire: number
}

export type SpecOfParams = {
	state: GameState
	command: BuildShipCommand
}

export type LaunchParams = {
	state: GameState
	yard: Yard
	order: BuildOrder
}

export type YardRef = {
	state: GameState
	yard: Yard
}
