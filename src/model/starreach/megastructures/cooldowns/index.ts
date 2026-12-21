import type { ReadyParams, StartParams } from "@/model/starreach/megastructures/cooldowns/types"

function ready({ state, kind, id }: ReadyParams): boolean {
	return !state.megastructures.cooldowns.some((entry) => entry.kind === kind && entry.id === id && entry.until > state.day)
}

function start({ state, kind, id, days }: StartParams): void {
	const { megastructures, day } = state
	megastructures.cooldowns = megastructures.cooldowns.filter((entry) => entry.until > day && !(entry.kind === kind && entry.id === id))
	megastructures.cooldowns.push({ kind, id, until: day + days })
}

export const MEGASTRUCTURE_COOLDOWNS = { ready, start }
