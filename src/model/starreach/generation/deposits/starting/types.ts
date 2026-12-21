import type { SharedRng } from "@/model/shared/random/rng"
import type { PlanetContext } from "@/model/starreach/conditions/types"
import type { DepositTable } from "@/model/starreach/generation/deposits/types"
import type { SystemContents } from "@/model/starreach/generation/systems/types"
import type { HomeResourceStep } from "@/model/starreach/tables/types"

export type ApplyStartingParams = {
	contents: SystemContents
	deposits: DepositTable
	rng: SharedRng
}

export type StartingSystemParams = ApplyStartingParams & {
	system: number
}

export type HostMatchParams = {
	hosts: readonly string[]
	context: PlanetContext
	primary: boolean
}

export type PickStartingParams = {
	step: HomeResourceStep
	context: PlanetContext
	primary: boolean
	rng: SharedRng
}
