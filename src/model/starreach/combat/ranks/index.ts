import type { AwardParams, RankOfShip, RankRow } from "@/model/starreach/combat/ranks/types"

const SHIP_XP_PER_DAMAGE = 0.01
const SHIP_XP_PER_BATTLE = 10
const RANKS: readonly RankRow[] = [
	{ name: "regular", xp: 0, damage: 0, hull: 0, evasion: 0 },
	{ name: "experienced", xp: 100, damage: 0.1, hull: 0, evasion: 0 },
	{ name: "veteran", xp: 300, damage: 0.2, hull: 0.05, evasion: 0.05 },
	{ name: "elite", xp: 900, damage: 0.4, hull: 0.1, evasion: 0.1 },
]

function rankFor(xp: number): number {
	let rank = 0
	for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i]!.xp) rank = i
	return rank
}

function rowOf({ ship }: RankOfShip): RankRow {
	return RANKS[ship.rank]!
}

function award({ ship, xp }: AwardParams): void {
	ship.xp += xp
	const next = rankFor(ship.xp)
	if (next === ship.rank) return
	const scale = (1 + RANKS[next]!.hull) / (1 + RANKS[ship.rank]!.hull)
	ship.max.hull *= scale
	ship.layers.hull *= scale
	ship.rank = next
}

export const SHIP_RANKS = { SHIP_XP_PER_DAMAGE, SHIP_XP_PER_BATTLE, RANKS, rankFor, rowOf, award }
