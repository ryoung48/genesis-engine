import type { EmpireShroud } from "@/model/starreach/shroud/types"
import type { StateRef } from "@/model/starreach/shroud/records/types"

function empty(): EmpireShroud {
	return { readyDay: 0, patron: "", patronDay: 0, accessed: false, breached: false, base: {}, delta: {}, tracks: {}, envoys: [], bonusDay: 0, accords: {}, greatRolled: false, greatDone: false, preferred: "", timed: {}, cooldownCut: 0, contacts: {}, contactProgress: {}, log: [], exiled: {}, later: [], replaced: "", greatPending: "", cycle: false }
}

function seed({ state }: StateRef): void {
	state.shroud = state.species.map(() => empty())
}

function addEmpire({ state }: StateRef): void {
	state.shroud.push(empty())
}

export const SHROUD_RECORDS = { seed, addEmpire }
