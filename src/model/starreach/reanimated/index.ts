import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { ReanimatedShipParams } from "@/model/starreach/reanimated/types"
import { TABLES } from "@/model/starreach/tables"

const ROW = TABLES.bioShips().reanimated[0]!

function ship({ state, empire }: ReanimatedShipParams): Ship {
	const design = ACTOR_FLEETS.designOf({ state, empire, ship: ROW.id })
	const { stats } = state.designs[empire]!.designs[design]!
	stats.upkeepEnergy = 0
	stats.upkeepAlloys = 0
	stats.upkeepFood = ROW.upkeepFood
	return SHIPS.create({ state, empire, kind: ROW.hull, design })
}

export const REANIMATED = { ship }
