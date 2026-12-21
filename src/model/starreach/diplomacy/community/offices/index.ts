import type { HolderRef, OfficeRef } from "@/model/starreach/diplomacy/community/offices/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.community()
const CONSTANTS = TABLE.constants[0]
const NOMINATION = "galacticreforms-nominate-custodian"
const NONE = -1

function custodian({ state }: OfficeRef): number {
	return state.community.custodian.empire
}

function isCustodian({ state, empire }: HolderRef): boolean {
	return custodian({ state }) === empire
}

function appoint({ state, empire }: HolderRef): void {
	state.community.custodian = { empire, since: state.day, termEnd: state.day + CONSTANTS.custodianTermDays, extended: false }
	state.community.revision += 1
}

function end({ state }: OfficeRef): void {
	const { community } = state
	community.custodian = { empire: NONE, since: 0, termEnd: NONE, extended: false }
	community.active = community.active.filter((entry) => entry.id !== NOMINATION)
	community.revision += 1
}

function extend({ state, days }: OfficeRef & { days: number }): void {
	const held = state.community.custodian
	if (held.empire === NONE) return
	held.termEnd += days
	held.extended = true
}

function perpetual({ state }: OfficeRef): void {
	if (state.community.custodian.empire !== NONE) state.community.custodian.termEnd = NONE
}

function month({ state }: OfficeRef): void {
	const held = state.community.custodian
	if (held.empire !== NONE && held.termEnd !== NONE && state.day >= held.termEnd) end({ state })
}

export const OFFICES = { NONE, custodian, isCustodian, appoint, end, extend, perpetual, month, modifiers: TABLE.custodian }
