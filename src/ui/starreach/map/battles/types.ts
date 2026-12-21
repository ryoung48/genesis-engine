export type RingKind = "space" | "ground" | "bombard"

export type BattleEntry = {
	system: number
	kind: RingKind
	lastDay: number
}

export type BattleLedger = Map<string, BattleEntry>

export type UpdateParams = {
	ledger: BattleLedger
	marks: Int32Array
	day: number
}

export type RingParams = {
	ledger: BattleLedger
	day: number
	nowMs: number
}

export type Ring = {
	system: number
	kind: RingKind
	scale: number
	alpha: number
}
