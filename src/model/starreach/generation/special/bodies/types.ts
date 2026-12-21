import type { SharedRng } from "@/model/shared/random/rng"
import type { DepositTable } from "@/model/starreach/generation/deposits/types"
import type { SpecialTemplate } from "@/model/starreach/tables/types"
import type { SystemContents } from "@/model/starreach/generation/systems/types"

export type ApplyBodiesParams = {
	contents: SystemContents
	deposits: DepositTable
	rng: SharedRng
}

export type ApplyOpsParams = {
	contents: SystemContents
	deposits: DepositTable
	body: number
}

export type ApplyStarParams = {
	contents: SystemContents
	deposits: DepositTable
	system: number
	rows: ReadonlyMap<string, SpecialTemplate>
	rng: SharedRng
}

export type ApplySystemParams = {
	contents: SystemContents
	deposits: DepositTable
	system: number
	rng: SharedRng
}
