import type { GameState } from "@/model/starreach/state/types"

export type LegendTier = "renowned" | "legendary"

export type Legend = {
	empire: number
	leader: number
	id: string
	tier: LegendTier
	immortal: boolean
}

export type ParagonTimer = {
	empire: number
	event: string
	day: number
}

export type ParagonState = {
	timers: ParagonTimer[]
	legends: Legend[]
	taken: string[]
	dismissed: string[]
	negative: Record<number, number>
	cooldownUntil: Record<number, number>
	nextLottery: Record<number, number>
	rolledGates: number[]
	skrandFound: boolean
	nextFollowup: Record<number, number> // M42b
	nextAzaryn: Record<number, number>
	rolledPresapients: number[]
	beholderFound: boolean
	azarynFound: boolean
	exakeides: ExakeidesState
	legendaryOrigin: number[]
}

export type ExakeidesState = {
	empire: number
	system: number
	sites: number[]
	crashed: boolean
	visited: number
}

export type StateRef = { state: GameState }

export type EmpireRef = StateRef & { empire: number }
