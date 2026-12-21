import { MODIFIERS } from "@/model/starreach/modifiers"
import { MUTATION } from "@/model/starreach/mutation"
import { TABLES } from "@/model/starreach/tables"
import { TERRAFORM } from "@/model/starreach/terraform"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WORLDS } from "@/model/starreach/worlds"
import type { GameState } from "@/model/starreach/state/types"
import type { EmpireRef } from "@/model/starreach/evolutionary-predators/apex/types"

const ORIGIN = "evolutionary-predators"
const HIVE = "hive"
const DAYS_PER_MONTH = 30
const LINKS = new Map(TABLES.evopred().hiveLinks.map((row) => [row.from, row.days]))

function eligible({ state, empire }: EmpireRef): boolean {
	return state.empireTypes[empire]?.origin === ORIGIN && MUTATION.active({ state, empire }) && state.empireTypes[empire]!.kind === HIVE
}

function convertible({ state, empire, body }: EmpireRef & { body: number }): boolean {
	const classId = state.worlds.bodies.classId[body]!
	return LINKS.has(classId) && !TERRAFORM.active({ state, body }) && !state.evopred.hive.projects.some((project) => project.body === body) && state.galaxy.systemOwner[state.worlds.bodies.system[body]!] === empire
}

function target({ state, empire }: EmpireRef): number {
	const colonies = state.colonies.filter((colony) => colony.empire === empire)
	const capital = colonies.find((colony) => (state.worlds.bodies.homeEmpire[colony.body] ?? -1) === empire)
	if (capital !== undefined && convertible({ state, empire, body: capital.body })) return capital.body
	let best = -1
	let most = -1
	for (const colony of colonies) {
		const pops = colony.groups.reduce((sum, group) => sum + group.count, 0)
		if (pops > most && convertible({ state, empire, body: colony.body })) {
			best = colony.body
			most = pops
		}
	}
	return best
}

function start({ state, empire }: EmpireRef): void {
	const body = target({ state, empire })
	if (body >= 0) state.evopred.hive.projects.push({ empire, body, remaining: LINKS.get(state.worlds.bodies.classId[body]!)! })
}

function speed({ state, empire }: EmpireRef): number {
	return Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["terraform-speed"] ?? 0))
}

function advance({ state }: { state: GameState }): void {
	const running = []
	for (const project of state.evopred.hive.projects) {
		project.remaining -= DAYS_PER_MONTH * speed({ state, empire: project.empire })
		if (project.remaining > 0) running.push(project)
		else WORLDS.changeClass({ state, body: project.body, to: "hive", clearBlockers: false, rerollDeposits: false })
	}
	state.evopred.hive.projects = running
}

function month({ state }: StepParams): void {
	advance({ state })
	state.evopred.records.forEach((record) => {
		const { next } = state.evopred.hive
		const entry = next.find((row) => row.empire === record.empire)
		if (!eligible({ state, empire: record.empire }) || (entry !== undefined && entry.day > state.day)) return
		start({ state, empire: record.empire })
		if (entry === undefined) next.push({ empire: record.empire, day: state.day + TABLES.evopred().hivePeriod })
		else entry.day = state.day + TABLES.evopred().hivePeriod
	})
}

export const HIVE_WORLDS = { month }
