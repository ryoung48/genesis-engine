import type { NativeStatus, Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { NativeAgeRow } from "@/model/starreach/tables/types"

export type StateRef = {
	state: GameState
}

export type NativeRef = {
	state: GameState
	primitive: number
}

export type EmpireNativeRef = NativeRef & {
	empire: number
}

export type NativeEntryRef = {
	native: Primitive
}

export type StateNativeRef = {
	state: GameState
	native: Primitive
}

export type AwarenessParams = StateNativeRef & {
	amount: number
}

export type AgeParams = {
	native: Primitive
}

export type AgeRowResult = NativeAgeRow

export type PlaceKind = {
	kind: "pre-ftl" | "pre-sapient"
	template: string
	hive: boolean
}

export type CreateNativeParams = StateRef & {
	system: number
	body: number
	kind: PlaceKind["kind"]
	template: string
	hive: boolean
}

export type SpeciesIdParams = StateNativeRef

export type InterferenceLevel = "not-allowed" | "subtle" | "active" | "aggressive"

export type InterferenceParams = {
	state: GameState
	empire: number
}

export type PostParams = EmpireNativeRef & {
	ship: number
	mission: string
}

export type ObserveCommand = {
	kind: "build-observation-post"
	empire: number
	ship: number
	primitive: number
	mission: string
}

export type UpliftCommand = {
	kind: "uplift-primitive"
	empire: number
	primitive: number
}

export type IntegrateCommand = {
	kind: "integrate-primitive"
	empire: number
	primitive: number
}

export type InvadePrimitiveCommand = {
	kind: "invade-primitive"
	empire: number
	fleet: number
	primitive: number
}

export type EnlightenCommand = {
	kind: "enlighten-primitive"
	empire: number
	primitive: number
}

export type NativeCommand = ObserveCommand | UpliftCommand | IntegrateCommand | InvadePrimitiveCommand | EnlightenCommand

export type NativeRejection =
	| "invalid-empire"
	| "unknown-native"
	| "native-gone"
	| "not-pre-ftl"
	| "not-pre-sapient"
	| "no-post"
	| "post-exists"
	| "wrong-mission"
	| "interference-too-low"
	| "not-early-space"
	| "unaffordable-research"
	| "missing-tech"
	| "not-owned-system"
	| "not-aware"
	| "wrong-system"
	| "no-armies"
	| "unknown-fleet"
	| "not-transport"
	| "not-owner"
	| "already-enlightened"
	| "unreachable"
	| "unaffordable"
	| "ship-busy"
	| "unknown-ship"
	| "unknown-system"

export type NativeResult = { accepted: true } | { accepted: false; reason: NativeRejection }

export type NativeParams = {
	state: GameState
	command: NativeCommand
}

export type EmbedParams = StateNativeRef & {
	empire: number
	status: NativeStatus
	share: number
}

export type EmergeParams = StateNativeRef

export type ArmyKindName = "primitive" | "industrial" | "postatomic" | ""
