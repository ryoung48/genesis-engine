import { TABLES } from "@/model/starreach/tables"
import type { TitanAuraRow, WeaponLine } from "@/model/starreach/tables/types"
import type { AuraWeightParams, PickParams } from "@/model/starreach/apocalypse/aura-picks/types"

const ROWS = TABLES.apocalypse().auras
const BY_ID = new Map<string, TitanAuraRow>(ROWS.map((row) => [row.id, row]))
const ENERGY_LINES: readonly WeaponLine[] = ["laser", "plasma", "arc-emitter", "lance", "titan-beam", "energy-torpedo"]
const KINETIC_LINES: readonly WeaponLine[] = ["mass-driver", "autocannon", "kinetic-artillery", "mass-accelerator"]
const ENERGY_BONUS = { id: "shield-dampener", factor: 2 }
const KINETIC_BONUS = { id: "targeting-grid", factor: 2 }

function row({ id }: { id: string }): TitanAuraRow | undefined {
	return BY_ID.get(id)
}

function weight({ id, line }: AuraWeightParams): number {
	const base = BY_ID.get(id)!.weight
	if (id === ENERGY_BONUS.id && ENERGY_LINES.includes(line)) return base * ENERGY_BONUS.factor
	if (id === KINETIC_BONUS.id && KINETIC_LINES.includes(line)) return base * KINETIC_BONUS.factor
	return base
}

function pick({ line }: PickParams): string {
	return [...ROWS].sort((a, b) => weight({ id: b.id, line }) - weight({ id: a.id, line }) || a.id.localeCompare(b.id))[0]!.id
}

export const AURA_PICKS = { row, weight, pick }
