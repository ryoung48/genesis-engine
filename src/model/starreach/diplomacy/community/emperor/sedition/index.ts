import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import type { AllowedRef, OperationRef, StalledRef } from "@/model/starreach/diplomacy/community/emperor/sedition/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.community().constants[0]
const NOT_FIRED = -1

function rivals({ state, a, b }: { state: AllowedRef["state"]; a: number; b: number }): boolean {
	return RELATIONS.holds({ state, kind: "rival", from: a, to: b }) || RELATIONS.holds({ state, kind: "rival", from: b, to: a })
}

function allowed({ state, empire, target, kind }: AllowedRef): boolean {
	const { emperor, members } = state.community
	if (kind === "weaken-galactic-empire") return emperor.empire !== EMPEROR.NONE && target === emperor.empire && members.includes(empire) && empire !== emperor.empire // operations.txt:988-995
	if (kind === "target-seditionists") return emperor.empire === empire && members.includes(target) && rivals({ state, a: empire, b: target }) // operations.txt:1047-1076; the third alternative (a leader undermining imperial authority) has no envoy task to read
	return true
}

function aborted({ state, operation }: OperationRef): boolean {
	if (operation.kind !== "target-seditionists") return false
	return state.community.emperor.empire !== operation.empire || !state.community.members.includes(operation.target) // operations.txt:1078-1084
}

function weakened({ state, operation }: OperationRef): void {
	EMPEROR.addAuthority({ state, amount: CONSTANTS.weakenAuthority })
	const network = SPY_NETWORKS.networkOf({ state, empire: operation.empire, target: operation.target })
	if (network !== undefined) network.level = Math.max(0, network.level - CONSTANTS.weakenNetworkLoss)
}

function stalled({ state, operation }: OperationRef): void {
	const from = state.day + CONSTANTS.stalledDelayDays
	state.community.stalled.push({ empire: operation.target, from, until: from + CONSTANTS.stalledDays })
}

function isStalled({ state, empire }: StalledRef): boolean {
	return state.community.stalled.some((entry) => entry.empire === empire && entry.from <= state.day && state.day < entry.until)
}

function succeeded({ state, operation }: OperationRef): void {
	if (operation.kind === "weaken-galactic-empire") weakened({ state, operation })
	else if (operation.kind === "target-seditionists") stalled({ state, operation })
}

function rollFailed({ state, operation }: OperationRef): boolean {
	if (operation.kind !== "target-seditionists") return false
	if (operation.fired !== NOT_FIRED && state.day - operation.fired < CONSTANTS.randomEventCooldownDays) return false
	const rng = STATE.rng({ state })
	if (rng.randint(1, CONSTANTS.randomEventNone + 1) !== 1) return false
	operation.fired = state.day
	if (rng.randint(1, CONSTANTS.seditionCriticalWeight + CONSTANTS.seditionGenericWeight) > CONSTANTS.seditionCriticalWeight) return false
	EMPEROR.addAuthority({ state, amount: CONSTANTS.seditionAuthority })
	return true
}

function month({ state }: { state: AllowedRef["state"] }): void {
	state.community.stalled = state.community.stalled.filter((entry) => entry.until > state.day)
}

export const SEDITION = { NOT_FIRED, allowed, aborted, succeeded, rollFailed, isStalled, month }
