import { CLANS } from "@/model/starreach/actors/marauders/clans"
import { HIRING } from "@/model/starreach/actors/marauders/hiring"
import { KHAN } from "@/model/starreach/actors/marauders/khan"
import { RAIDS } from "@/model/starreach/actors/marauders/raids"
import type { StateRef } from "@/model/starreach/actors/marauders/types"

function month({ state }: StateRef): void {
	CLANS.spread({ state })
	RAIDS.pulse({ state })
	RAIDS.month({ state })
	HIRING.month({ state })
	KHAN.month({ state })
}

export const MARAUDERS = { month }
