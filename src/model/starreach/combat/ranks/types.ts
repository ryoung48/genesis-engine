import type { Ship } from "@/model/starreach/fleets/ships/types"

export type RankName = "regular" | "experienced" | "veteran" | "elite"

export type RankRow = {
	name: RankName
	xp: number
	damage: number
	hull: number
	evasion: number
}

export type AwardParams = {
	ship: Ship
	xp: number
}

export type RankOfShip = {
	ship: Ship
}
