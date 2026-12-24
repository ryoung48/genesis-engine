import type { MoonBody } from "@/model/celestial/moons/types"
import type { SeismologyContext } from "@/model/celestial/planet/seismology/types"
import type { SystemBody } from "@/model/celestial/system/types"

export interface SettleHomeworldInput {
	homeworld: SystemBody
	starMassSol: number
	starMassKg: number
	minimumAU: number
	maximumAU: number
	seismologyContext: SeismologyContext
}

export interface HomeworldAtDistanceInput {
	homeworld: SystemBody
	starMassSol: number
	starMassKg: number
	orbitalDistanceAU: number
}

export interface HomeworldTemperatureInput {
	homeworld: SystemBody
	seismologyContext: SeismologyContext
}

export interface HomeworldMoonsInput {
	homeworld: SystemBody
	moons: MoonBody[]
}
