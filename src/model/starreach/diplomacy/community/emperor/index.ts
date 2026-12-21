import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { REGIME } from "@/model/starreach/diplomacy/community/emperor/regime"
import type { AuthorityRef, CharterRef, CrusadeRef, FallRef, HolderRef, RiseRef } from "@/model/starreach/diplomacy/community/emperor/types"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import type { StateRef } from "@/model/starreach/diplomacy/community/types"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.community().constants[0]
const NONE = -1
const CHARTER_FLAG = "imperial_charter_granted" // emperor.63 remove_global_flag when the charter country is destroyed (nemesis_emperor_events.txt:731)
const CORONATION_INFLUENCE = 250 // emperor.2.a add_resource influence 250 (events/nemesis_emperor_events.txt:304-306)
const FEDERATION_EXIT_DAYS = 5 // emperor.3 country_event emperor.5 days = 5 (nemesis_emperor_events.txt:398)

function holder({ state }: StateRef): number {
	return state.community.emperor.empire
}

function isEmperor({ state, empire }: HolderRef): boolean {
	return holder({ state }) === empire
}

function addAuthority({ state, amount }: AuthorityRef): void {
	const { emperor } = state.community
	if (emperor.empire === NONE) return
	emperor.authority = Math.max(0, Math.min(CONSTANTS.galacticEmpireMaxAuthority, emperor.authority + amount))
}

function vassalsLeave({ state }: StateRef): void {
	const emperor = holder({ state })
	for (const empire of [...state.community.members]) {
		const overlord = SUBJECT_RECORDS.overlordOf({ state, subject: empire })
		if (empire !== emperor && overlord >= 0 && !state.community.members.includes(overlord)) MEMBERSHIP.depart({ state, empire })
	}
}

function leaveFederations({ state }: StateRef): void {
	const { emperor, members } = state.community
	if (emperor.empire === NONE || emperor.exitsDone || state.day < emperor.since + FEDERATION_EXIT_DAYS) return
	emperor.exitsDone = true
	for (const empire of members) {
		const federation = empire === emperor.empire ? undefined : FEDERATIONS.of({ state, empire })
		if (federation !== undefined) FEDERATIONS.depart({ state, federation, empire, how: "left" })
	}
}

function rise({ state, empire }: RiseRef): void {
	const { community } = state
	if (community.emperor.empire !== NONE) return
	OFFICES.end({ state })
	const federation = FEDERATIONS.of({ state, empire })
	if (federation !== undefined) FEDERATIONS.depart({ state, federation, empire, how: "left" })
	community.emperor = { empire, since: state.day, authority: CONSTANTS.galacticEmpireBaseAuthority, charter: NONE, backup: REGIME.backup({ state, empire }), exitsDone: false }
	REGIME.adopt({ state, empire })
	state.stockpiles[empire]!.resources.influence += CORONATION_INFLUENCE
	vassalsLeave({ state })
	community.revision += 1
}

function fall({ state, restore }: FallRef): void {
	const { community } = state
	const { empire, backup } = community.emperor
	if (empire === NONE) return
	if (restore && backup !== null) REGIME.restore({ state, empire, backup })
	community.emperor = { empire: NONE, since: 0, authority: 0, charter: NONE, backup: null, exitsDone: false }
	community.councilSize = 0
	community.revision += 1
}

function charter({ state, empire, granted }: CharterRef): void {
	state.community.emperor.charter = granted ? empire : NONE
	state.community.revision += 1
}

function crusade({ state, target }: CrusadeRef): void {
	state.community.declarations.push({ target, kind: "crusade" })
}

function charterLost({ state }: StateRef): void {
	const { charter } = state.community.emperor
	if (charter === NONE || !state.wars.eliminated.includes(charter)) return
	state.community.emperor.charter = NONE
	GALACTIC_FLAGS.clear({ state, flag: CHARTER_FLAG })
	state.community.revision += 1
}

function month({ state }: StateRef): void {
	if (state.wars.eliminated.includes(holder({ state }))) fall({ state, restore: false }) // emperor.400 on_country_destroyed (nemesis_emperor_events.txt:2280-2301)
	leaveFederations({ state })
	charterLost({ state })
}

export const EMPEROR = { NONE, holder, isEmperor, addAuthority, rise, fall, charter, crusade, month }
