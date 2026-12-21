import { DESIGNER } from "@/model/starreach/designs"
import type { OffspringDesignParams } from "@/model/starreach/offspring/types"
import { TABLES } from "@/model/starreach/tables"

const ROWS = new Map(TABLES.bioShips().offspring.map((row) => [row.hull, row]))

function design({ state, empire, hull }: OffspringDesignParams): number {
	const base = DESIGNER.current({ state, empire, hull })
	if (base === undefined) return -1
	const known = state.designs[empire]!.designs.find((entry) => entry.stats.offspring && entry.hull === hull && entry.weapons === base.weapons)
	if (known !== undefined) return known.id
	const row = ROWS.get(hull)!
	return DESIGNER.custom({
		state,
		empire,
		hull,
		weapons: base.weapons,
		craft: base.craft,
		stats: {
			sizeHullMult: row.hullMult,
			sizeArmorMult: row.armorMult,
			sizeShieldMult: row.shieldMult,
			rangeMult: base.stats.rangeMult + row.rangeMult,
			upkeepEnergy: base.stats.upkeepEnergy * row.upkeepMult,
			upkeepAlloys: base.stats.upkeepAlloys * row.upkeepMult,
			upkeepFood: base.stats.upkeepFood * row.upkeepMult,
			offspring: true,
		},
	})
}

export const OFFSPRING = { design }
