import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { BuildFederationShipCommand } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type FederationRef = {
	state: GameState
	federation: Federation
}

export type ReleaseRef = FederationRef & {
	empire: number
}

export type BuildRef = {
	state: GameState
	command: BuildFederationShipCommand
}
