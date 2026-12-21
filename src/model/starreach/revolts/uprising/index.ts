import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { BREAKAWAY } from "@/model/starreach/revolts/breakaway"
import type { CreateParams } from "@/model/starreach/revolts/breakaway/types"
import type { FleetParams } from "@/model/starreach/revolts/uprising/types"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { TABLES } from "@/model/starreach/tables"
import { WAR } from "@/model/starreach/war"

const FLEET_SHARE = TABLES.unrest().constants[0].revoltFleetShare
const FLEET_HULL = "corvette"

function defenseFleet({ state, from, empire, system }: FleetParams): void {
	const design = SHIPS.currentDesign({ state, empire, kind: FLEET_HULL })
	if (design < 0) return
	const first = SHIPS.create({ state, empire, kind: FLEET_HULL, design })
	const count = Math.max(1, Math.floor((FLEET_SHARE * NAVAL.cap({ state, empire: from })) / Math.max(1, SHIPS.navalSize({ state, empire, ship: first }))))
	const ships = [first, ...Array.from({ length: count - 1 }, () => SHIPS.create({ state, empire, kind: FLEET_HULL, design }))]
	FLEETS.spawn({ state, empire, system, role: "military", ships })
	SHIPS.refreshUpkeep({ state, empire })
}

function rise(params: CreateParams): number {
	const { state, from, systems } = params
	const empire = BREAKAWAY.create(params)
	defenseFleet({ state, from, empire, system: systems[0]! })
	WAR.apply({ state, command: { kind: "declare-war", empire, target: from, goal: "independence" } })
	return empire
}

export const UPRISING = { rise }
