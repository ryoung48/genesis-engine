import { FLEET_INFO } from "@/model/starreach/fleets/info"
import { CELLS } from "@/model/starreach/panels/cells"
import { NAMES } from "@/model/starreach/names"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { SHORTAGES } from "@/model/starreach/shortages"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import { TEXT } from "@/model/shared/text"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type { AssignmentParams, FleetMarkParams, GroupParams, Outliner, OutlinerGroup, OutlinerParams, OutlinerRow, PlaceParams, RowParams, RowSeed, ShipTaskParams } from "@/model/starreach/outliner/types"

const OUTLINER_SENT_ROWS_MAX = 200
const OUTLINER_GROUP_ROWS = 8
const NO_SYSTEM = -1
const CIVILIAN_ROLES: ReadonlySet<string> = new Set(["survey", "construction", "colony"])

function place({ state, system }: PlaceParams): { x: number; y: number } {
	if (system < 0) return { x: 0, y: 0 }
	return { x: state.galaxy.positions[system * 2]!, y: state.galaxy.positions[system * 2 + 1]! }
}

function row({ state, seed }: RowParams): OutlinerRow {
	return { ...seed, ...place({ state, system: seed.system }) }
}

function group({ id, label, rows }: GroupParams): OutlinerGroup {
	return { id, label, total: rows.length, rows: rows.slice(0, OUTLINER_SENT_ROWS_MAX) }
}

function colonyRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	const rows: OutlinerRow[] = []
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		const sector = SECTOR_RECORDS.ofSystem({ state, system: colony.system })
		rows.push(
			row({
				state,
				seed: {
					id: `colony:${colony.id}`,
			label: `${NAMES.body({ state, body: colony.body })} (${NAMES.planetClass(state.worlds.bodies.classId[colony.body]!)})`,
					section: sector === undefined ? "No sector" : `Sector ${sector.id}`,
					detail: `${Math.round(colony.report.pops)} pops, stability ${Math.round(colony.stability.value)}`,
					mark: colony.queue.length > 0 ? "queue" : "",
					system: colony.system,
				},
			}),
		)
	}
	return rows.sort((a, b) => a.section.localeCompare(b.section, undefined, { numeric: true }))
}

function fleetMark({ fleet }: FleetMarkParams): string {
	return fleet.route.length > 0 || fleet.travelLeft > 0 ? "moving" : "idle"
}

function fleetRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	const rows: OutlinerRow[] = []
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire || CIVILIAN_ROLES.has(fleet.role)) continue
		const army = fleet.role === "transport"
		rows.push(
			row({
				state,
				seed: {
					id: `fleet:${fleet.id}`,
					label: `${army ? "Army fleet" : "Fleet"} ${fleet.id} at ${NAMES.system({ state, system: fleet.system })}`,
					section: army ? "Army fleets" : "Fleets",
					detail: army ? `${fleet.ships.length} ships` : `power ${Math.round(FLEET_POWER.of({ state, fleet }))}`,
					mark: fleetMark({ fleet }),
					system: fleet.system,
				},
			}),
		)
	}
	return rows
}

function starbaseRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	return state.starbases.bases
		.filter((base) => base.empire === empire)
		.sort((a, b) => b.level - a.level || a.system - b.system)
		.map((base) => row({ state, seed: { id: `starbase:${base.system}`, label: `Starbase: ${NAMES.system({ state, system: base.system })}`, section: `Level ${base.level}`, detail: `${base.modules.length} modules, ${base.buildings.length} buildings`, mark: base.queue.length > 0 ? "queue" : "", system: base.system } }))
}

function assignment({ leader }: AssignmentParams): string {
	const { assignment: target, council } = leader
	const posts = [...(council === "" ? [] : [`council ${TEXT.words(council)}`]), ...(target.kind === "none" ? [] : [`${target.kind} ${target.id}`])]
	return posts.length === 0 ? "unassigned" : posts.join(", ")
}

function leaderRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	const roster = state.leaders[empire]?.roster ?? []
	return [...roster]
		.sort((a, b) => a.class.localeCompare(b.class) || b.level - a.level || a.id - b.id)
		.map((leader) => {
			const { assignment: target } = leader
			const fleet = target.kind === "fleet" ? state.fleets.fleets.find((entry) => entry.id === target.id) : undefined
			return row({ state, seed: { id: `leader:${leader.id}`, label: leader.name, section: TEXT.words(leader.class), detail: `level ${leader.level}, ${assignment({ leader })}`, mark: leader.isRuler ? "ruler" : leader.isHeir ? "heir" : "", system: fleet?.system ?? NO_SYSTEM } })
		})
}

function shipTask({ state, fleet }: ShipTaskParams): string {
	const building = FLEET_INFO.project({state, fleet})
	if (building !== undefined) return `building ${building.kind}`
	if (fleet.role==="survey") return FLEET_INFO.details({state,fleet}).status
	return fleetMark({ fleet })
}

function shipRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	const rows: OutlinerRow[] = []
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire || !CIVILIAN_ROLES.has(fleet.role)) continue
		rows.push(row({ state, seed: { id: `fleet:${fleet.id}`, label: `${TEXT.words(fleet.role)} ship ${fleet.id} at ${NAMES.system({ state, system: fleet.system })}`, section: TEXT.words(fleet.role), detail: shipTask({ state, fleet }), mark: fleetMark({ fleet }), system: fleet.system } }))
	}
	return rows
}

function activityRows({ state, empire }: OutlinerParams): OutlinerRow[] {
	const rows: OutlinerRow[] = []
	const push = (seed: RowSeed) => rows.push(row({ state, seed }))
	for (const war of state.wars.active) {
		const member = war.participants.find((participant) => participant.empire === empire)
		if (member !== undefined) push({ id: `war:${war.id}`, label: `${state.galaxy.empireNames[war.attacker]} vs ${state.galaxy.empireNames[war.defender]}`, section: "Wars", detail: `${war.casusBelli}, ${member.side}`, mark: "", system: NO_SYSTEM })
	}
	for (const revolt of state.revolts.active) {
		if (revolt.empire === empire) push({ id: `revolt:${revolt.colony}`, label: `Revolt on colony ${revolt.colony}`, section: "Revolts", detail: `progress ${Math.round(revolt.progress)}`, mark: "", system: state.colonies[revolt.colony]!.system })
	}
	for (const shortage of state.shortages.active) {
		if (shortage.empire === empire) push({ id: `shortage:${shortage.resource}`, label: `${CELLS.resource(shortage.resource)} shortage`, section: "Shortages", detail: `stage ${SHORTAGES.stageOf({ shortage }) + 1}, progress ${Math.round(shortage.progress)}, ${TEXT.words(shortage.approach)}`, mark: "", system: NO_SYSTEM })
	}
	for (const uprising of state.robots.uprisings) {
		if (uprising.empire === empire && uprising.outcome === "active") push({ id: `uprising:${uprising.empire}`, label: "Machine uprising", section: "Uprisings", detail: `progress ${Math.round(uprising.progress)}`, mark: "", system: NO_SYSTEM })
	}
	for (const chain of state.events.chains) {
		if (chain.empire === empire) push({ id: `event:${chain.id}`, label: chain.kind==="archaeology"?"Dig "+(chain.step+1)+"/"+chain.stages:chain.kind==="anomaly"?"Anomaly":`${TEXT.words(chain.kind)} ${chain.template}`, section: "Events", detail: (chain.kind==="anomaly"||chain.kind==="archaeology"?"Difficulty "+chain.level+" · ":"")+chain.phase, mark: "", system: chain.system })
	}
	for (const project of state.territory.projects) {
		if (project.empire === empire) push({ id: `project:${project.kind}:${project.ship}`, label: `${TEXT.words(project.kind)} project`, section: "Special projects", detail: `${project.remaining} days left`, mark: "", system: project.system })
	}
	for (const site of state.megastructures.sites) {
		if (site.empire === empire && site.target !== "") push({ id: `site:${site.id}`, label: TEXT.words(site.family), section: "Special projects", detail: `${site.remaining} days left`, mark: "", system: site.system })
	}
	for (const project of state.terraform.projects) {
		if (project.empire === empire) push({ id: `terraform:${project.body}`, label: `Terraform body ${project.body}`, section: "Special projects", detail: `${project.remaining} days left`, mark: "", system: state.worlds.bodies.system[project.body]! })
	}
	for (const project of state.modification.projects) {
		if (project.empire === empire) push({ id: `modify:${project.species}`, label: `Modify species ${project.species}`, section: "Special projects", detail: `${Math.round(Math.max(0, -state.research[empire]!.areas[SPECIES_MODIFICATION.areaOf({ state, species: project.species })].progress))} research left`, mark: "", system: NO_SYSTEM })
	}
	return rows
}

function of({ state, empire }: OutlinerParams): Outliner {
	return {
		empire,
		day: state.day,
		groups: [
			group({ id: "colonies", label: "Settled worlds", rows: colonyRows({ state, empire }) }),
			group({ id: "fleets", label: "Fleets", rows: fleetRows({ state, empire }) }),
			group({ id: "starbases", label: "Starbases", rows: starbaseRows({ state, empire }) }),
			group({ id: "leaders", label: "Leaders", rows: leaderRows({ state, empire }) }),
			group({ id: "ships", label: "Science and construction", rows: shipRows({ state, empire }) }),
			group({ id: "activity", label: "In progress", rows: activityRows({ state, empire }) }),
		],
	}
}

export const OUTLINER = { OUTLINER_SENT_ROWS_MAX, OUTLINER_GROUP_ROWS, of, assignment, colonyRows }
