import type { MoonBody } from "@/model/celestial/moons/types"
import type { SystemBody } from "@/model/celestial/system/types"

export type TectonicSetting =
	| "cooled"
	| "warmIce"
	| "forming"
	| "overheated"
	| "smallActive"
	| "fadingWet"
	| "fadingDry"
	| "hotInterior"
	| "weakCrust"
	| "wetEarly"
	| "wetMature"
	| "dry"

export interface TectonicSettingInput {
	body: SystemBody | MoonBody
	starAgeGyr: number
}

export interface RollTectonicTypeInput extends TectonicSettingInput {
	rollSeed: string
}

export interface PlanetTectonicTypeInput {
	body: SystemBody
	starAgeGyr: number
}

export interface AssignTectonicTypesInput {
	bodies: SystemBody[]
	starAgeGyr: number
}
