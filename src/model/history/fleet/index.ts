import { FLEET_CATALOG } from "@/model/history/fleet/catalog"
import type {
	FleetService,
	ShipEntry,
} from "@/model/history/fleet/catalog/types"
import { FLEET_CONDITIONS } from "@/model/history/fleet/conditions"
import type { FleetRealmParams } from "@/model/history/fleet/conditions/types"
import type {
	ComposeFleetParams,
	StyledUnitParams,
} from "@/model/history/fleet/types"
import { FORCE } from "@/model/history/force"
import type { ForceMakeup } from "@/model/history/force/types"

// A kind of a foreign style keeps only the weight the realm gives that style.
function styled({ unit, signals }: StyledUnitParams): ShipEntry[] {
	const share = unit.style ? (signals.get(`style:${unit.style}`) ?? 0) : 1
	if (share <= 0) return []
	const drivers = Object.fromEntries(
		Object.entries(unit.drivers).map(([key, gain]) => [key, gain * share]),
	)
	return [{ ...unit, base: unit.base * share, drivers }]
}

function compose({
	conditions,
	ships,
}: ComposeFleetParams): ForceMakeup<FleetService> {
	const units = FLEET_CATALOG.units.flatMap((unit) =>
		styled({ unit, signals: conditions.signals }),
	)
	return FORCE.compose({
		catalog: { ...FLEET_CATALOG, units },
		conditions,
		total: ships,
	})
}

function makeup(realm: FleetRealmParams): ForceMakeup<FleetService> | null {
	const { ships } = realm.economy
	if (ships <= 0 || realm.provinces.length === 0) return null
	return compose({ conditions: FLEET_CONDITIONS.of(realm), ships })
}

export const FLEET = { makeup, compose }
