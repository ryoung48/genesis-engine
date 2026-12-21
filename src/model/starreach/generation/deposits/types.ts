import type { PlanetContext } from "@/model/starreach/conditions/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { SystemContents } from "@/model/starreach/generation/systems/types"
import type { Predicate, Weight } from "@/model/starreach/tables/types"

export type DepositTable = {
	deposits: string[][]
	blockers: string[][]
	districtSlots: Uint8Array
	generatorCap: Uint8Array
	miningCap: Uint8Array
	farmingCap: Uint8Array
}

export type AddDepositParams = {
	deposits: DepositTable
	body: number
	id: string
}

export type ClearDepositsParams = { deposits: DepositTable; body: number } // M32

export type SwapParams = {
	allowed: readonly string[]
	contents: SystemContents
	deposits: DepositTable
	body: number
	rng: SharedRng
}

export type AddCityParams = { city: number; add: number }

export type BaseSlotsParams = { size: number }

export type SlotsParams = BaseSlotsParams & { blockers: readonly string[] }

export type RollDepositsParams = {
	contents: SystemContents
	rng: SharedRng
}

export type DepositCandidate = {
	id: string
	weight: Weight
	potential: Predicate
	category: string
	blocker: boolean
	nullRow: boolean
	cityCapAdd: number
	districtMax: Record<string, number>
}

export type RollState = {
	ids: string[]
	blockers: string[]
	city: number
	rural: Record<string, number>
	categories: Set<string>
}

export type DrawParams = {
	candidates: readonly DepositCandidate[]
	context: PlanetContext
	state: RollState
	rng: SharedRng
}

export type ApplyParams = {
	candidate: DepositCandidate
	context: PlanetContext
	state: RollState
}

export type RollBodyParams = {
	contents: SystemContents
	body: number
	rng: SharedRng
}

export type RollIntoParams = {
	contents: SystemContents
	deposits: DepositTable
	body: number
	rng: SharedRng
}

export type BodyDeposits = {
	deposits: string[]
	blockers: string[]
	city: number
	generator: number
	mining: number
	farming: number
}

export type ColonizableRollParams = {
	context: PlanetContext
	noBlockers: boolean
	homeworld: boolean
	size: number
	rng: SharedRng
}

export type OrbitalRollParams = {
	context: PlanetContext
	size: number
	rng: SharedRng
}
