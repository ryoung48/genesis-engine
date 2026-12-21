import { FAUNA_EVENTS } from "@/model/starreach/actors/fauna/events"
import { FAUNA_HOSTILITY } from "@/model/starreach/actors/fauna/hostility"
import { FAUNA_SALVAGE } from "@/model/starreach/actors/fauna/salvage"
import { FAUNA_SITES } from "@/model/starreach/actors/fauna/sites"
import type { StateRef } from "@/model/starreach/actors/fauna/types"
import { FAUNA_WANDER } from "@/model/starreach/actors/fauna/wander"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.fauna().constants[0]

function place({ state }: StateRef): void {
	state.actors.fauna.nextDecade = C.decadeDays
	FAUNA_SITES.place({ state })
	FAUNA_HOSTILITY.sync({ state })
}

function month({ state }: StateRef): void {
	FAUNA_SALVAGE.month({ state })
	FAUNA_HOSTILITY.sync({ state })
	FAUNA_WANDER.month({ state })
	FAUNA_EVENTS.month({ state })
}

export const FAUNA = { place, month }
