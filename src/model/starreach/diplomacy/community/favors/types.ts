import type { GameState } from "@/model/starreach/state/types"

export type HeldRef = {
	state: GameState
	holder: number
	from: number
}

export type ChangeRef = HeldRef & {
	amount: number
}

export type CallRef = HeldRef & {
	resolution: string
	count: number
}

export type EntryRef = {
	state: GameState
	resolution: string
}

export type BorrowRef = {
	state: GameState
	calls: { from: number; count: number }[]
}

export type UsedRef = EntryRef & {
	empire: number
}

