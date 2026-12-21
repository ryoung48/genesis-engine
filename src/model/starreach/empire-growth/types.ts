import type { Government } from "@/model/starreach/government/types"
import type { Species } from "@/model/starreach/species/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ResourceStock } from "@/model/starreach/economy/types"

export type AddEmpireParams = {
	state: GameState
	species: Species
	government: Government
	home: number
	share: ResourceStock
	techs: readonly string[]
	knowledgeFrom: number
	origin: string | null
}

export type GrowGalaxyParams = {
	state: GameState
	empire: number
	home: number
}
