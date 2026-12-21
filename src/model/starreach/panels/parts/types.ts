import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { Design } from "@/model/starreach/designs/types"

export type PartLine = { label: string; value: string }

export type PartEntry = readonly [string, string] | false

export type Part = {
	id: string
	name: string
	slot: string
	count: number
	lines: PartLine[]
	modifiers: Record<string, number>
}

export type Condition = { layer: "hull" | "armor" | "shield"; current: number; max: number }

export type PartGroup = WeaponGroup

export type DesignParts = { design: Design }

export type FieldRow = { field: string; label: string; unit: "plain" | "bonus" }

export type FieldParams = { row: object; fields: readonly FieldRow[] }
