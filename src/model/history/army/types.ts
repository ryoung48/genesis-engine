import type { Service, UnitEntry } from "@/model/history/army/catalog/types"
import type { ArmyConditions } from "@/model/history/army/conditions/types"

export interface ArmyService {
	key: Service
	name: string
	soldiers: number
	// Unit names, largest first.
	units: string[]
}

export interface ArmyMakeup {
	soldiers: number
	services: ArmyService[]
}

export interface WeighParams {
	base: number
	drivers: UnitEntry["drivers"]
	signals: ReadonlyMap<string, number>
}

export interface Weighed {
	weight: number
	// Something about the realm calls for it, not only its time.
	caused: boolean
}

export interface ServiceWeightsParams {
	conditions: ArmyConditions
}

export interface PoolParams {
	conditions: ArmyConditions
	service: Service
	soldiers: number
}

export interface WeighedUnit extends Weighed {
	unit: UnitEntry
}

export interface ComposeParams {
	conditions: ArmyConditions
	soldiers: number
}
