import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { BankRef, CompleteRef, RewardRef, StateRef } from "@/model/starreach/crisis-paths/objectives/types"
import { TABLES } from "@/model/starreach/tables"
import type { CrisisObjectiveRow } from "@/model/starreach/tables/types"

const PATHS = TABLES.crisisPaths().paths
const ROWS = new Map<string, CrisisObjectiveRow>(TABLES.crisisPaths().objectives.map((row) => [row.id, row]))

function playable({ state }: StateRef): number {
	let count = 0
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire)) count += 1
	return count
}

function reward({ state, id }: RewardRef): number {
	const row = ROWS.get(id)!
	const base = row.divideSystems ? row.base / state.galaxy.systemCount : row.base
	const raw = (base + row.perPlayable * playable({ state }) + row.perCommunityMember * state.community.members.length) * row.mult
	return Math.max(row.minimum, Math.round(raw / row.roundTo) * row.roundTo)
}

function bank({ state, record, id, amount }: BankRef): void {
	record.earned += amount
	record.counters[id] = (record.counters[id] ?? 0) + amount
	const currency = PATHS.find((path) => path.id === record.path)!.currency
	if (currency === "advanced-logic" || currency === "entropy-crystals") state.stockpiles[record.empire]!.resources[currency] += amount
}

function complete({ state, record, id, times }: CompleteRef): void {
	if (times > 0) bank({ state, record, id, amount: reward({ state, id }) * times })
}

export const OBJECTIVES = { reward, complete, bank, playable }
