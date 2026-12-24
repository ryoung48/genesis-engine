import type { GalaxySystem } from "@/model/celestial/galaxy/systems/types"
import type { SystemBody } from "@/model/celestial/system/types"

export interface FindHomeworldInput {
	system: GalaxySystem
}

export interface PromoteHomeworldInput extends FindHomeworldInput {
	homeworld: SystemBody
}
