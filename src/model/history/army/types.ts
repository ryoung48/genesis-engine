import type { Service, UnitEntry } from "@/model/history/army/catalog/types"
import type {
	ArmyConditions,
	Signal,
} from "@/model/history/army/conditions/types"

export interface ArmyUnit {
	key: string
	name: string
	soldiers: number
	// What in the realm calls for it, or null when every realm of its time has it.
	reason: string | null
}

export interface ArmyService {
	key: Service
	name: string
	soldiers: number
	// What in the realm calls for it, or null when every realm of its time has it.
	reason: string | null
	units: ArmyUnit[]
}

export interface ArmyMakeup {
	soldiers: number
	services: ArmyService[]
}

export interface WeighParams {
	base: number
	drivers: UnitEntry["drivers"]
	signals: ReadonlyMap<string, Signal>
}

export interface Weighed {
	weight: number
	reason: string | null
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
