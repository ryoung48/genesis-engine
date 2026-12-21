import type { PrivilegeRef, StateRef } from "@/model/starreach/diplomacy/community/emperor/privileges/types"
import { FLAGS } from "@/model/starreach/flags"
import type { ModifierEntry } from "@/model/starreach/tables/types"
import { TABLES } from "@/model/starreach/tables"

const MODIFIERS_TABLE = TABLES.community().emperorModifiers
const PORT = "imperial-concession-port"
const ISD_FLAG = "imperial_security_directorate" // resolution_emperor_isd effect add_modifier on gal_emperor, never removed (common/resolutions/01_resolutions_nemesis.txt:4352)
const PORTS_PER_TIER = 2 // emperor.65 tiers 1-2, 3-4, ... 17-18 (events/nemesis_emperor_events.txt:766-905)
const TOP_TIER = MODIFIERS_TABLE.concessions.length

function ports({ state }: StateRef): number {
	const { charter } = state.community.emperor
	if (charter < 0) return 0
	return state.branchOffices.offices.filter((office) => office.owner === charter && office.building === PORT && office.buildLeft <= 0).length
}

function tier({ state }: StateRef): number {
	return Math.min(TOP_TIER, Math.ceil(ports({ state }) / PORTS_PER_TIER))
}

function grantIsd({ state, empire }: PrivilegeRef): void {
	FLAGS.raise({ state, empire, flag: ISD_FLAG })
}

function heightened({ state, empire }: PrivilegeRef): boolean {
	return FLAGS.value({ state, empire, flag: ISD_FLAG }) > 0
}

function modifiersOf({ state, empire }: PrivilegeRef): ModifierEntry[][] {
	const { emperor } = state.community
	const found: ModifierEntry[][] = []
	if (emperor.charter === empire) found.push(MODIFIERS_TABLE.charter)
	if (heightened({ state, empire })) found.push(MODIFIERS_TABLE.isd)
	if (emperor.empire === empire && tier({ state }) > 0) found.push(MODIFIERS_TABLE.concessions[tier({ state }) - 1]!)
	return found
}

export const PRIVILEGES = { ports, tier, grantIsd, heightened, modifiersOf }
