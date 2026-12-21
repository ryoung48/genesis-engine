import type { FlagRef, StateRef, TimedFlagRef } from "@/model/starreach/diplomacy/community/flags/types"
import type { CrisisRecord } from "@/model/starreach/actors/types"

const PERMANENT = -1
const MARKET_FORM = "galactic-market-form"
const CRISIS_FLAGS: Record<string, { ongoing: string; defeated: string }> = {
	swarm: { ongoing: "ongoing_prethoryn_invasion", defeated: "prethoryn_invasion_defeated" },
	machine: { ongoing: "ai_invasion_ongoing", defeated: "ai_invasion_defeated" },
	dimensional: { ongoing: "extradimensional_invasion_happened", defeated: "extradimensional_invasion_defeated" },
	"gray-goo": { ongoing: "gray_goo_crisis_active", defeated: "graygoo_defeated" },
	"synth-queen": { ongoing: "synth_queen_ongoing", defeated: "synth_queen_defeated" },
}

function crisisFlags({ record }: { record: CrisisRecord }): string[] {
	const names = CRISIS_FLAGS[record.type]
	if (record.empire < 0 || names === undefined) return []
	return record.defeated ? [names.defeated] : [names.ongoing]
}

function derived({ state }: StateRef): string[] {
	const { actors, community } = state
	const found = [actors.crisis, ...actors.midCrises].flatMap((record) => crisisFlags({ record }))
	const khan = actors.khan.status
	if (khan === "alive" || khan === "exiled") found.push("great_khan_announcement", "marauder_crisis_ongoing")
	if (khan === "dead" || khan === "over") found.push("great_khan_dead")
	if (actors.warInHeaven.status === "ongoing") found.push("war_in_heaven_ongoing")
	if (actors.warInHeaven.status === "ended") found.push("war_in_heaven_ended")
	if (community.active.some((entry) => entry.id === MARKET_FORM)) found.push("galactic_market_founded")
	const { stats } = state.voidworms
	if (stats.crisisStartDay >= 0) found.push("voidworms_plague_crisis_started")
	if (stats.crisisEndDay >= 0) found.push("voidworms_plague_crisis_ended")
	if (community.councilSize > 0) found.push("galactic_council_formed")
	if (community.councilVeto) found.push("galactic_council_veto")
	return found
}

function list({ state }: StateRef): string[] {
	return [...state.community.globalFlags.map((entry) => entry.flag), ...derived({ state })]
}

function has({ state, flag }: FlagRef): boolean {
	return list({ state }).includes(flag)
}

function set({ state, flag, days }: TimedFlagRef): void {
	const until = days === 0 ? PERMANENT : state.day + days
	const found = state.community.globalFlags.find((entry) => entry.flag === flag)
	if (found === undefined) state.community.globalFlags.push({ flag, until })
	else found.until = found.until === PERMANENT || until === PERMANENT ? PERMANENT : Math.max(found.until, until)
	state.community.revision += 1
}

function clear({ state, flag }: FlagRef): void {
	state.community.globalFlags = state.community.globalFlags.filter((entry) => entry.flag !== flag)
	state.community.revision += 1
}

function expire({ state }: StateRef): void {
	const before = state.community.globalFlags.length
	state.community.globalFlags = state.community.globalFlags.filter((entry) => entry.until === PERMANENT || entry.until > state.day)
	if (state.community.globalFlags.length !== before) state.community.revision += 1
}

export const GALACTIC_FLAGS = { list, has, set, clear, expire }
