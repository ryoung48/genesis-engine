import type { FlagRef, RaiseParams, StateRef } from "@/model/starreach/actors/marauders/flags/types"

function has({ state, holder, kind }: FlagRef): boolean {
	return state.actors.marauderFlags.some((flag) => flag.holder === holder && flag.kind === kind && flag.until > state.day)
}

function raise({ state, holder, kind, days }: RaiseParams): void {
	state.actors.marauderFlags = state.actors.marauderFlags.filter((flag) => flag.holder !== holder || flag.kind !== kind)
	state.actors.marauderFlags.push({ holder, kind, until: state.day + days })
}

function clear({ state, holder, kind }: FlagRef): void {
	state.actors.marauderFlags = state.actors.marauderFlags.filter((flag) => flag.holder !== holder || flag.kind !== kind)
}

function expire({ state }: StateRef): void {
	state.actors.marauderFlags = state.actors.marauderFlags.filter((flag) => flag.until > state.day)
}

export const MARAUDER_FLAGS = { has, raise, clear, expire }
