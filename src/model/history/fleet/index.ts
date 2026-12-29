import { FLEET_CATALOG } from "@/model/history/fleet/catalog"
import type { FleetService } from "@/model/history/fleet/catalog/types"
import { FLEET_CONDITIONS } from "@/model/history/fleet/conditions"
import type { FleetRealmParams } from "@/model/history/fleet/conditions/types"
import type { ComposeFleetParams } from "@/model/history/fleet/types"
import { FORCE } from "@/model/history/force"
import type { ForceMakeup } from "@/model/history/force/types"

function compose({
	conditions,
	ships,
}: ComposeFleetParams): ForceMakeup<FleetService> {
	return FORCE.compose({ catalog: FLEET_CATALOG, conditions, total: ships })
}

function makeup(realm: FleetRealmParams): ForceMakeup<FleetService> | null {
	const { ships } = realm.economy
	if (ships <= 0 || realm.provinces.length === 0) return null
	return compose({ conditions: FLEET_CONDITIONS.of(realm), ships })
}

export const FLEET = { makeup, compose }
