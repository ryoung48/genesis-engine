import { FLEET_INFO } from "@/model/starreach/fleets/info"
import { TEXT } from "@/model/shared/text"
import { NAMES } from "@/model/starreach/names"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { CELLS } from "@/model/starreach/panels/cells"
import type { PanelParams, PanelView } from "@/model/starreach/panels/types"

const DESIGN_COLUMNS = ["Hull", "Weapon line", "Hull points", "Armor", "Shield", "Damage per tick", "Speed", "Alloy cost", "Energy upkeep", "Alloy upkeep"]

function fleets(params: PanelParams): PanelView {
	const { state, empire } = params
	const mine = state.fleets.fleets.filter((fleet) => fleet.empire === empire)
	const military = mine
		.filter((fleet) => fleet.role === "military")
		.map((fleet) => {
			const destination = fleet.route.length > 0 ? NAMES.system({ state, system: fleet.route[fleet.route.length - 1]!.system }) : "idle"
			return CELLS.row({
				cells: [
					fleet.id,
					NAMES.system({ state, system: fleet.system }),
					FLEET_INFO.composition(fleet).map(({kind, count}) => `${count} ${kind}`).join(", "),
					CELLS.number(FLEET_POWER.of({ state, fleet })),
					FLEET_INFO.commander({state,fleet}),
					destination,
				],
			})
		})
	const other = mine
		.filter((fleet) => fleet.role !== "military")
		.map((fleet) => CELLS.row({ cells: [fleet.id, TEXT.words(fleet.role), NAMES.system({ state, system: fleet.system }), fleet.ships.length, fleet.route.length > 0 ? NAMES.system({ state, system: fleet.route[fleet.route.length - 1]!.system }) : "idle"] }))
	const sections = [
		CELLS.pairs({
			heading: "Total",
			pairs: [["Fleet power", CELLS.explained({ text: CELLS.number(state.relations.strength[empire]!), request: { scope: { kind: "empire", empire }, key: "fleet-power" } })]],
		}),
		CELLS.section({ heading: "Military fleets", columns: ["Fleet", "System", "Ships", "Power", "Commander", "Destination"], rows: military }),
		CELLS.section({ heading: "Civilian ships and army fleets", columns: ["Fleet", "Role", "System", "Ships", "Destination"], rows: other }),
	]
	return CELLS.view({ params, title: "Fleets", sections: sections })
}

function starbases(params: PanelParams): PanelView {
	const { state, empire } = params
	const rows = state.starbases.bases
		.filter((base) => base.empire === empire)
		.map((base) =>
			CELLS.row({
				cells: [
					NAMES.system({ state, system: base.system }),
					base.level,
					base.modules.map(TEXT.words).join(", "),
					base.buildings.map(TEXT.words).join(", "),
					base.platforms,
					base.queue.map((order) => `${TEXT.words(order.target)} (${order.remaining})`).join(", "),
				],
			}),
		)
	return CELLS.view({ params, title: "Starbases", sections: [CELLS.section({ heading: "Starbases", columns: ["System", "Level", "Modules", "Buildings", "Platforms", "Queue"], rows })] })
}

function designs(params: PanelParams): PanelView {
	const { state, empire } = params
	const held = state.designs[empire]!
	const rows = Object.entries(held.slots).flatMap(([hull, slots]) => {
		if (slots.length === 0) return [CELLS.row({ cells: [TEXT.words(hull), "none", ...DESIGN_COLUMNS.slice(2).map(() => "-")] })]
		return slots.map((slot) => {
			const design = held.designs[slot.design]!
			const { stats } = design
			return CELLS.row({
				cells: [`${TEXT.words(hull)} (${TEXT.words(slot.role)})`, TEXT.words(design.line), stats.hull, stats.armor, stats.shield, stats.damagePerTick, stats.speed, stats.cost["alloys"] ?? 0, stats.upkeepEnergy, stats.upkeepAlloys],
			})
		})
	})
	return CELLS.view({ params, title: "Ship designs", sections: [CELLS.section({ heading: "Current designs", columns: DESIGN_COLUMNS, rows })] })
}

export const PANEL_FLEETS = { fleets, starbases, designs }
