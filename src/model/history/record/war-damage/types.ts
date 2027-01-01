import type { RaidRecord, WarRecord } from "@/model/history/record/types"

/** 1 where the outskirts burned, 2 where much of a town did, 3 where it was sacked. */
export type Harm = 1 | 2 | 3

export type DamageStage = "burning" | "mending"

export interface WarDamage {
	harm: Harm
	stage: DamageStage
}

export interface WarDamageParams {
	wars: readonly WarRecord[]
	raids: readonly RaidRecord[]
	timeMs: number
}

/** How long after the blow a place smokes, and how long until it is whole again, in years. */
export interface Recovery {
	burning: number
	whole: number
}
