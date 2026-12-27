type DiseaseKey = "plague" | "pox" | "flux"

type DiseaseTierName = "minor" | "major" | "apocalyptic"

export interface DiseaseArchetype {
	key: DiseaseKey
	name: string
	color: readonly [number, number, number]
	meanIntervalYears: number
	durationMonths: number
	mortality: number
	adjacentTransmission: number
	routeTransmission: number
	immunityYears: number
}

export interface DiseaseTier {
	name: DiseaseTierName
	label: string
	weight: number
	mortality: number
	transmission: number
	duration: number
	peakStrength: number
}

export interface OutbreakScaleParams {
	disease: number
	tier: number
}
