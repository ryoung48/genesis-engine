import type { GameState } from "@/model/starreach/state/types"
import type { War, WarSide } from "@/model/starreach/war/types"

export type TermsRef = {
	state: GameState
	war: War
	winner: WarSide | null
}

export type TermsTally = {
	systemsTransferred: number
	systemsReturned: number
	coloniesTransferred: number
	subjugated: boolean
	released: boolean
}

export type MoveRef = {
	state: GameState
	system: number
	to: number
}

export type SideRef = {
	state: GameState
	war: War
	side: WarSide
}

export type WinnerRef = {
	state: GameState
	war: War
	winner: WarSide
}

export type ClaimantRef = {
	state: GameState
	system: number
	members: readonly number[]
	occupier: number
	claimless: boolean
}

export type TargetsRef = {
	state: GameState
	war: War
	winner: WarSide
}

export type ReleaseSeizedRef = Omit<TermsRef, "winner"> & { tally: TermsTally }

export type AnnexRef = {
	state: GameState
	targets: Target[]
	multiplier: number
	tally: TermsTally
}

export type Target = {
	system: number
	to: number
}

export type GoalThreatRef = TermsRef

export type RealmRef = {
	state: GameState
	empire: number
}

export type StakesRef = {
	state: GameState
	targets: Target[]
}

export type Stake = {
	victim: number
	source: number
	worth: number
}
