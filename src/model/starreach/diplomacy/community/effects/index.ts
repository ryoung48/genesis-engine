import { COUNCIL } from "@/model/starreach/diplomacy/community/council"
import type { EnactRef, RunAllRef } from "@/model/starreach/diplomacy/community/effects/types"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { PRIVILEGES } from "@/model/starreach/diplomacy/community/emperor/privileges"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import type { ResolutionEffect } from "@/model/starreach/tables/types"

const FOCUS_PREFIX = "galactic-focus-"
const NO_TARGET = -1
const CARRYOVER: Record<string, string> = {
	"custodian-united-front": "emperor-united-front",
	"custodian-ina": "emperor-ina",
	"custodian-gto": "emperor-gto",
	"custodian-galpol": "emperor-isd",
	"custodian-gdf": "emperor-imperial-armada",
	"custodian-expand-gdf": "emperor-expand-ia",
}
const ISD_RESOLUTION = "emperor-isd"
const CORONATION_RESOLUTION = "emperor-by-election"

function crown({ state, proposer }: { state: EnactRef["state"]; proposer: number }): void {
	const { community } = state
	const empire = community.custodian.empire === NO_TARGET ? proposer : community.custodian.empire
	if (empire === NO_TARGET) return
	const carried = community.active.filter((entry) => CARRYOVER[entry.id] !== undefined)
	EMPEROR.rise({ state, empire })
	community.active = community.active.filter((entry) => CARRYOVER[entry.id] === undefined)
	for (const entry of carried) community.active.push({ id: CARRYOVER[entry.id]!, proposer: entry.proposer, day: state.day, target: entry.target })
	if (carried.some((entry) => CARRYOVER[entry.id] === ISD_RESOLUTION)) PRIVILEGES.grantIsd({ state, empire }) // emperor.71 pass_resolution_no_cooldown = resolution_emperor_isd runs its effect
	community.active.push({ id: CORONATION_RESOLUTION, proposer: empire, day: state.day, target: NO_TARGET })
}

function seatCouncil({ state, permanent }: { state: EnactRef["state"]; permanent: boolean }): void {
	const { community } = state
	const seated = community.council.filter((empire) => community.members.includes(empire) && empire !== community.emperor.empire) // every_playable_country, member, on the council, not the emperor (01_resolutions_nemesis.txt:5543-5553, :5600-5611)
	community.permanent = permanent ? [...new Set([...community.permanent, ...seated])] : community.permanent.filter((empire) => !seated.includes(empire))
}

function run({ state, effect, target }: { state: EnactRef["state"]; effect: ResolutionEffect; target: number }): void {
	const { community } = state
	switch (effect.kind) {
		case "set-flag":
			GALACTIC_FLAGS.set({ state, flag: effect.flag, days: effect.days })
			return
		case "clear-flag":
			GALACTIC_FLAGS.clear({ state, flag: effect.flag })
			return
		case "council-size":
			community.councilSize = effect.value
			return
		case "council-veto":
			community.councilVeto = effect.value
			return
		case "focus-reset":
			community.active = community.active.filter((entry) => !entry.id.startsWith(FOCUS_PREFIX))
			return
		case "permanent-seat":
			if (target === NO_TARGET) seatCouncil({ state, permanent: effect.value })
			else community.permanent = effect.value ? [...community.permanent.filter((empire) => empire !== target), target] : community.permanent.filter((empire) => empire !== target)
			return
		case "denounce":
			community.denounced.push({ empire: target, until: state.day + effect.days })
			return
		case "immunity":
			community.immune = effect.value ? target : NO_TARGET
			return
		case "set-custodian":
			OFFICES.appoint({ state, empire: target })
			return
		case "end-custodian":
			OFFICES.end({ state })
			return
		case "extend-term":
			OFFICES.extend({ state, days: effect.value })
			return
		case "perpetual-term":
			OFFICES.perpetual({ state })
			return
		case "form-empire":
			crown({ state, proposer: community.floor?.proposer ?? NO_TARGET })
			return
		case "charter":
			EMPEROR.charter({ state, empire: target, granted: effect.value })
			return
		case "isd":
			if (community.emperor.empire !== NO_TARGET) PRIVILEGES.grantIsd({ state, empire: community.emperor.empire })
			return
		case "pax":
			community.paxPending = true
			return
		case "crusade":
			EMPEROR.crusade({ state, target })
			return
		case "declare-crisis":
			community.declarations.push({ target, kind: "declare" })
			return
		case "repeal-crisis":
			community.declarations.push({ target, kind: "repeal" })
			return
	}
}

function runAll({ state, effects, target }: RunAllRef): void {
	for (const effect of effects) run({ state, effect, target })
	COUNCIL.refresh({ state })
}

function enact({ state, row, target }: EnactRef): void {
	runAll({ state, effects: row.effects, target })
}

function expire({ state }: { state: EnactRef["state"] }): void {
	state.community.denounced = state.community.denounced.filter((entry) => entry.until > state.day)
}

export const ENACTMENT = { enact, run: runAll, expire }
