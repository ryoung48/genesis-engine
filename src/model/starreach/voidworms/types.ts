import type { GameState } from "@/model/starreach/state/types"

export type VoidwormPhase = "dormant" | "crisis" | "ended"

export type VoidwormShip = {
	ship: number
	stage: number
	age: number
	system: number
	breedAfter: number
}

export type FrenziedRecord = {
	empire: number
	system: number
	hostility: number
	monthsSinceWave: number
	strength: number
	startDay: number
	outcome: "running" | "enraged" | "pacified"
}

export type VoidwormVictim = {
	empire: number
	system: number
	units: number
}

export type CutholoidSite = {
	system: number
	fleet: number
}

export type VoidwormStats = {
	crisisStartDay: number
	crisisEndDay: number
	popsKilled: number
	shipsKilled: number
	bombardments: number
	peakShipUnits: number
	nymphsFromBombardment: number
	nestsLost: number
	plaguesCompleted: number
	cutholoidsSpawned: number
	cutholoidsKilled: number
	frenziedWaves: number
}

export type VoidwormsState = {
	empire: number
	systems: number[]
	phase: VoidwormPhase
	elapsedMonths: number
	nextCrisisRespawn: number
	ships: VoidwormShip[]
	victims: VoidwormVictim[]
	immune: number[]
	stagesSeen: Record<number, number>
	frenzied: FrenziedRecord[]
	cutholoids: CutholoidSite[]
	nextCutholoidCheck: number
	stats: VoidwormStats
}

export type SystemsParams = {
	state: GameState
}

export type SystemRef = {
	state: GameState
	system: number
}
