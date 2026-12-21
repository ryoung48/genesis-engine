import type { ColonyContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { TerraformLink } from "@/model/starreach/tables/types"

export type TerraformProject = {
	empire: number
	body: number
	link: string
	remaining: number
}

export type TerraformState = {
	projects: TerraformProject[]
}

export type TerraformCommand = {
	kind: "terraform"
	empire: number
	body: number
	toClass: string
}

export type TerraformRejection =
	| "unknown-body"
	| "not-owner"
	| "no-link"
	| "missing-tech"
	| "not-available"
	| "terraforming"
	| "unaffordable"

export type TerraformParams = {
	state: GameState
	command: TerraformCommand
}

export type TerraformResult = { accepted: true } | { accepted: false; reason: TerraformRejection }

export type BodyLinksParams = {
	state: GameState
	empire: number
	body: number
}

export type BodyParams = {
	state: GameState
	body: number
}

export type DayParams = {
	state: GameState
}

export type PermitParams = {
	link: TerraformLink
	context: () => ColonyContext
}

export type LinkCostParams = {
	state: GameState
	empire: number
	link: TerraformLink
}

export type LinkTechParams = {
	state: GameState
	empire: number
	body: number
	link: TerraformLink
}
