import type { Subject } from "@/model/starreach/diplomacy/subjects/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SubjectPresetRow } from "@/model/starreach/tables/types"

export type ChangeRef = {
	state: GameState
	overlord: number
	subject: number
	preset: string
}

export type CostRef = {
	from: SubjectPresetRow
	to: SubjectPresetRow
}

export type ApplyRef = {
	state: GameState
	record: Subject
	to: SubjectPresetRow
}

export type DayRef = {
	day: number
}
