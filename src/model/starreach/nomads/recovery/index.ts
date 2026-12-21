import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import { NOMAD_STATIONS } from "@/model/starreach/nomads/stations"
import type { EmpireParams, SubjectParams, WarEndParams } from "@/model/starreach/nomads/recovery/types"
import type { StateRef } from "@/model/starreach/nomads/types"

const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const PROJECT_DAYS = 90 // common/special_projects/06_projects_nomads.txt:45 RECOVER_DISABLED_NOMAD_VESSEL days_to_research
const PROJECT_TIME_LIMIT = 1800 // 06_projects_nomads.txt:46 timelimit
const PROJECT_DEPARTMENT = "engineering" // 06_projects_nomads.txt:47 tech_department = engineering_technology

function nomadic({ state, empire }: EmpireParams): boolean {
	return state.governments[empire]?.nomadic === true
}

function reenable({ state, empire }: EmpireParams): void {
	for (const arkship of state.actors.nomads.arkships) if (arkship.empire === empire) NOMAD_ARMS.reenable({ state, arkship }) // nomads.96 repair_amount = 1000, set_disabled = no
	for (const station of state.actors.nomads.waystations) if (station.empire === empire) NOMAD_STATIONS.reenable({ station }) // nomads.96 second block
}

function warEnded({ state, loser, winner }: WarEndParams): void {
	if (!nomadic({ state, empire: loser }) && !nomadic({ state, empire: winner })) return // nomads.94 on_war_ended: ROOT = loser, FROM = main winner
	reenable({ state, empire: loser })
	reenable({ state, empire: winner })
}

function subjected({ state, subject, overlord }: SubjectParams): void {
	if (!nomadic({ state, empire: subject }) && !nomadic({ state, empire: overlord })) return // nomads.94 on_becoming_subject
	reenable({ state, empire: subject })
	reenable({ state, empire: overlord })
}

function atWar({ state, empire }: EmpireParams): boolean {
	return state.wars.active.some((war) => war.participants.some((entry) => entry.empire === empire))
}

function rescuer({ state, empire, system, skip }: EmpireParams & { system: number; skip: number }): boolean {
	return state.actors.nomads.arkships.some((arkship) => arkship.id !== skip && arkship.empire === empire && arkship.system === system && !arkship.disabled && arkship.destination < 0) // triggered_requirement: an arkship alongside (logistic ships are not modelled)
}

function month({ state }: StateRef): void {
	const { nomads } = state.actors
	nomads.recoveries = nomads.recoveries.filter((entry) => {
		const arkship = nomads.arkships.find((candidate) => candidate.id === entry.arkship)
		return arkship?.disabled === true && state.day - entry.start < PROJECT_TIME_LIMIT // abort_trigger: no longer disabled; timelimit
	})
	for (const arkship of nomads.arkships) {
		if (!arkship.disabled || nomads.recoveries.some((entry) => entry.arkship === arkship.id)) continue
		if (nomadic({ state, empire: arkship.empire }) && atWar({ state, empire: arkship.empire })) nomads.recoveries.push({ arkship: arkship.id, start: state.day, progress: 0 }) // arkship.1027: offered while the nomadic owner is at war
	}
	for (const entry of [...nomads.recoveries]) {
		const arkship = nomads.arkships.find((candidate) => candidate.id === entry.arkship)!
		if (!rescuer({ state, empire: arkship.empire, system: arkship.system, skip: arkship.id })) continue
		entry.progress += (EVENT_PROJECTS.speedOf({ state, empire: arkship.empire, department: PROJECT_DEPARTMENT }) * DAYS_PER_MONTH) / PROJECT_DAYS
		if (entry.progress < 1) continue
		NOMAD_ARMS.reenable({ state, arkship }) // arkship.1026 on_success
		nomads.recoveries = nomads.recoveries.filter((other) => other !== entry)
	}
}

export const NOMAD_RECOVERY = { warEnded, subjected, month }
