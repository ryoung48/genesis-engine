import type {
	DiseaseArchetype,
	DiseaseTier,
	OutbreakScaleParams,
} from "@/model/society/disease/types"

const ARCHETYPES: readonly DiseaseArchetype[] = [
	{
		key: "plague",
		name: "Plague",
		color: [160, 30, 45],
		meanIntervalYears: 120,
		durationMonths: 6,
		mortality: 0.25,
		adjacentTransmission: 0.06,
		routeTransmission: 0.12,
		immunityYears: 10,
	},
	{
		key: "pox",
		name: "Pox",
		color: [214, 160, 40],
		meanIntervalYears: 40,
		durationMonths: 4,
		mortality: 0.08,
		adjacentTransmission: 0.07,
		routeTransmission: 0.07,
		immunityYears: 20,
	},
	{
		key: "flux",
		name: "Flux",
		color: [120, 150, 60],
		meanIntervalYears: 15,
		durationMonths: 3,
		mortality: 0.03,
		adjacentTransmission: 0.035,
		routeTransmission: 0.035,
		immunityYears: 2,
	},
]

const TIERS: readonly DiseaseTier[] = [
	{
		name: "minor",
		label: "Minor",
		weight: 0.6,
		mortality: 0.4,
		transmission: 0.6,
		duration: 0.75,
		peakStrength: 0.6,
	},
	{
		name: "major",
		label: "Major",
		weight: 0.3,
		mortality: 1,
		transmission: 1,
		duration: 1,
		peakStrength: 0.8,
	},
	{
		name: "apocalyptic",
		label: "Apocalyptic",
		weight: 0.1,
		mortality: 1.6,
		transmission: 1.4,
		duration: 1.25,
		peakStrength: 1,
	},
]

function outbreakMonths({ disease, tier }: OutbreakScaleParams): number {
	return Math.max(
		1,
		Math.round(ARCHETYPES[disease].durationMonths * TIERS[tier].duration),
	)
}

function outbreakMortality({ disease, tier }: OutbreakScaleParams): number {
	return ARCHETYPES[disease].mortality * TIERS[tier].mortality
}

export const DISEASE_CATALOG = {
	archetypes: ARCHETYPES,
	tiers: TIERS,
	outbreakMonths,
	outbreakMortality,
}
