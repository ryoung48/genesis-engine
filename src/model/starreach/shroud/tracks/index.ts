import { HASH } from "@/model/shared/random/hash"
import { RNG } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import type { EmpireRef, PatronRef, PickParams } from "@/model/starreach/shroud/tracks/types"
import type { PatronTrack } from "@/model/starreach/shroud/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const DEEDS = new Map(TABLE.deeds.map((row) => [row.id, row]))
const CALLINGS = new Map(TABLE.callings.map((row) => [row.id, row]))
const OBJECTIVE_PATRONS = TABLE.patrons.filter((row) => row.deeds.length > 0 || row.callings.length > 0)
const NO_CALLING = { id: "", tier: 0, base: 0 }

function context({ state, empire }: EmpireRef) {
	return EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
}

function pick({ state, empire, key, size }: PickParams): number {
	return Math.floor(HASH.unit({ seed: HASH.keyed({ seed: RNG.seedStringToNumber(state.seed), key }), channel: empire, salt: state.day }) * size)
}

function eligibleDeeds({ state, empire, patron }: PatronRef): string[] {
	const ctx = context({ state, empire })
	const held = trackOf({ state, empire, patron }).deeds.map((deed) => deed.id)
	const ids = SHROUD_ATTUNEMENT.row({ patron })!.deeds
	return ids.filter((id) => {
		const row = DEEDS.get(id)
		return row !== undefined && !held.includes(id) && SHROUD_OBJECTIVES.supported({ objective: row.objective }) && CONDITIONS.evaluate({ predicate: row.potential, context: ctx })
	})
}

function eligibleCallings({ state, empire, patron }: PatronRef): string[] {
	const ctx = context({ state, empire })
	return SHROUD_ATTUNEMENT.row({ patron })!.callings.filter((id) => {
		const row = CALLINGS.get(id)
		return row !== undefined && row.tiers.every((tier) => SHROUD_OBJECTIVES.supported({ objective: tier.objective })) && CONDITIONS.evaluate({ predicate: row.potential, context: ctx })
	})
}

function trackOf({ state, empire, patron }: PatronRef): PatronTrack {
	const tracks = state.shroud[empire]!.tracks
	tracks[patron] ??= { deeds: [], calling: { ...NO_CALLING }, callingReadyDay: 0 }
	return tracks[patron]!
}

function fillDeeds({ state, empire, patron }: PatronRef): void {
	const track = trackOf({ state, empire, patron })
	while (track.deeds.length < C.deedsPerPatron) {
		const open = eligibleDeeds({ state, empire, patron })
		if (open.length === 0) return
		const id = open[pick({ state, empire, key: `shroud-deed:${patron}:${track.deeds.length}`, size: open.length })]!
		track.deeds.push({ id, base: SHROUD_OBJECTIVES.stat({ state, empire, objective: DEEDS.get(id)!.objective }) })
	}
}

function settleDeeds({ state, empire, patron }: PatronRef): void {
	const track = trackOf({ state, empire, patron })
	track.deeds = track.deeds.filter((deed) => {
		const row = DEEDS.get(deed.id)!
		if (SHROUD_OBJECTIVES.stat({ state, empire, objective: row.objective }) - deed.base < row.max) return true
		SHROUD_ATTUNEMENT.add({ state, empire, patron, amount: row.attunement })
		SHROUD_AURAS.onAttunementGained({ state, empire })
		return false
	})
	fillDeeds({ state, empire, patron })
}

function startCalling({ state, empire, patron }: PatronRef): void {
	const track = trackOf({ state, empire, patron })
	const open = eligibleCallings({ state, empire, patron })
	if (open.length === 0 || state.day < track.callingReadyDay) return
	const id = open[pick({ state, empire, key: `shroud-calling:${patron}`, size: open.length })]!
	const first = CALLINGS.get(id)!.tiers[0]!
	track.calling = { id, tier: 0, base: SHROUD_OBJECTIVES.stat({ state, empire, objective: first.objective }) }
}

function settleCalling({ state, empire, patron }: PatronRef): void {
	const track = trackOf({ state, empire, patron })
	const row = CALLINGS.get(track.calling.id)
	if (row === undefined) return startCalling({ state, empire, patron })
	const tier = row.tiers[track.calling.tier]!
	if (SHROUD_OBJECTIVES.stat({ state, empire, objective: tier.objective }) - track.calling.base < tier.max) return
	SHROUD_ATTUNEMENT.add({ state, empire, patron, amount: tier.attunement })
	SHROUD_AURAS.onAttunementGained({ state, empire })
	const next = row.tiers[track.calling.tier + 1]
	if (next === undefined) {
		track.calling = { ...NO_CALLING }
		track.callingReadyDay = state.day + C.callingRefreshDays
		return
	}
	track.calling = { id: row.id, tier: track.calling.tier + 1, base: SHROUD_OBJECTIVES.stat({ state, empire, objective: next.objective }) }
}

function rolled({ state, empire }: EmpireRef): string {
	const held = state.shroud[empire]!
	if (held.preferred === "") {
		const ids = SHROUD_ATTUNEMENT.ids()
		held.preferred = EVENT_ROLLS.rng({ state, key: `shroud-preferred:${empire}` }).choice(ids)
	}
	return held.preferred
}

function advance({ state, empire }: EmpireRef): void {
	for (const row of OBJECTIVE_PATRONS) {
		if (SHROUD_CONTACT.relation({ state, empire, patron: row.id }) === "none") continue
		settleDeeds({ state, empire, patron: row.id })
		settleCalling({ state, empire, patron: row.id })
	}
}

export const SHROUD_TRACKS = { advance, preferred: rolled, rolled, eligibleDeeds, eligibleCallings, trackOf }
