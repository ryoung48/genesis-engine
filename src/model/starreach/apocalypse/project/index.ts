import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import { PLANET_KILLERS } from "@/model/starreach/apocalypse/weapons"
import type { ApocalypseResult, ChooseParams, ColossusProject, EmpireRef, ProjectRef, StateRef } from "@/model/starreach/apocalypse/types"

const TABLE = TABLES.apocalypse()
const ROW = TABLE.project[0]
const CONSTANTS = TABLE.constants[0]
const DAYS_PER_MONTH = 30
const PROJECT_FLAG = "colossus_project"

function projectOf({ state, empire }: EmpireRef): ColossusProject | undefined {
	return state.apocalypse.projects.find((entry) => entry.empire === empire)
}

function holdsPerk({ state, empire }: EmpireRef): boolean {
	return OFFERS.context({ state, empire }).ascensionPerks.includes(ROW.perk)
}

function pickWeapon({ state, empire, project }: ProjectRef): void {
	if (project.weapon === "") project.weapon = PLANET_KILLERS.favourite({ state, empire }) ?? ""
	project.chose = true
}

function grant({ state, empire, project }: ProjectRef): void {
	const techs = state.techs[empire]!
	const chosen = project.weapon === "" ? undefined : PLANET_KILLERS.row({ weapon: project.weapon })
	for (const tech of [ROW.colossusTech, chosen?.tech ?? ""]) if (tech !== "" && !techs.includes(tech)) techs.push(tech)
	FLAGS.raise({ state, empire, flag: PROJECT_FLAG })
	project.done = true
	MODIFIERS.invalidate()
}

function advance({ state, empire, project }: ProjectRef): void {
	project.progress += EVENT_PROJECTS.costRate({ state, empire, department: ROW.department, cost: ROW.cost }) * DAYS_PER_MONTH
	if (!project.chose && project.progress >= CONSTANTS.projectProgressPoint) pickWeapon({ state, empire, project })
	if (project.progress >= 1) {
		pickWeapon({ state, empire, project })
		grant({ state, empire, project })
	}
}

function month({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || !holdsPerk({ state, empire })) continue
		let project = projectOf({ state, empire })
		if (project === undefined) {
			project = { empire, progress: 0, weapon: "", chose: false, done: false }
			state.apocalypse.projects.push(project)
		}
		if (!project.done) advance({ state, empire, project })
	}
}

function validate({ state, command }: ChooseParams): ApocalypseResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const project = projectOf({ state, empire: command.empire })
	if (project === undefined || project.done) return { accepted: false, reason: "no-project" }
	const row = PLANET_KILLERS.row({ weapon: command.weapon })
	const offered = row !== undefined && PLANET_KILLERS.choices({ state, empire: command.empire }).some((entry) => entry.weapon === row.weapon)
	return offered ? { accepted: true } : { accepted: false, reason: "weapon-unavailable" }
}

function apply({ state, command }: ChooseParams): void {
	const project = projectOf({ state, empire: command.empire })!
	project.weapon = command.weapon
	project.chose = true
}

export const COLOSSUS_PROJECT = { PROJECT_FLAG, projectOf, month, validate, apply }
