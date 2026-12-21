import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { RivalryRef } from "@/model/starreach/diplomacy/relations/rivalry/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.diplomacy().constants[0]

function slots({ state, empire }: RivalryRef): number {
	return CONSTANTS.maxRivalriesBase + Math.floor(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["max-rivalries"] ?? 0)
}

function full({ state, empire }: RivalryRef): boolean {
	return RELATIONS.rivalsOf({ state, empire }).length >= slots({ state, empire })
}

export const RIVALRY = { slots, full }
