import type { BuildParams, ImportedDesign, RowParams } from "@/model/starreach/actors/fleet/designs/types"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import type { Layout } from "@/model/starreach/designs/layout/types"
import { TABLES } from "@/model/starreach/tables"

const PERCENT = 100
const ROWS = new Map(TABLES.actors().actorDesigns.map((row) => [row.id, row]))

function layoutOf({ row, ship }: BuildParams): Layout {
	return {
		hull: ship.hull,
		role: "gunship",
		computer: row.computer,
		line: "laser",
		sections: [{ section: row.section, weapons: row.weapons, craft: row.craft, utilities: row.utilities }],
		reactor: row.reactor === "" ? `reactor-${ship.hull}-5` : row.reactor, // fallen-insular-glory lists no reactor (fallen_empire_ship_designs.txt:3598-3601); only the unused power budget depends on it
		thruster: row.thruster,
		sensor: row.sensor,
		ftl: row.ftl === "" ? null : row.ftl,
		aura: "",
		growth: "",
	}
}

function build({ row, ship }: BuildParams): ImportedDesign {
	const layout = layoutOf({ row, ship })
	const stats = DESIGN_STATS.of({ layout })
	const hull = COMPONENTS.hull({ id: ship.hull })
	const thruster = COMPONENTS.utility({ id: row.thruster })
	const computer = COMPONENTS.computer({ id: row.computer })
	const evasionBase = hull.evasion + thruster.evasion
	const evasionMult = evasionBase === 0 ? 1 : stats.evasion / evasionBase
	stats.evasion = (ship.evasionAdd / PERCENT + thruster.evasion) * evasionMult
	stats.hull = ship.hp
	stats.speed = (ship.speed * stats.speed) / hull.speed
	stats.navalSize = ship.navalSize
	stats.hullRegen += row.hullRegen
	stats.armorRegen += row.armorRegen
	if (computer.range !== "fixed") stats.holdRange *= (1 + computer.rangeMult + row.rangeMult) / (1 + computer.rangeMult)
	stats.rangeMult += row.rangeMult
	return { weapons: DESIGN_STATS.weapons({ layout }), craft: DESIGN_STATS.craft({ layout }), stats }
}

function rowOf({ id }: RowParams) {
	return ROWS.get(id)
}

export const ACTOR_DESIGNS = { build, rowOf }
