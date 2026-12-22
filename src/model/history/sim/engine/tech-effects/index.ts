import type {
	LogisticsScaleParams,
	MarchDaysParams,
	SiegeEdgeParams,
	TechEffectParams,
} from "@/model/history/sim/engine/tech-effects/types"
import { MATH } from "@/model/shared/math/core"

const LEADER_LEVELS = [0, 0.5, 1.4, 2, 2.5, 3.15, 4.1, 5, 6.1, 7, 7.15, 7.8]

const GROWTH_CURVE = {
	domain: LEADER_LEVELS,
	range: [
		0.00045, 0.00045, 0.0005, 0.0005, 0.0005, 0.0009, 0.0012, 0.004, 0.0055,
		0.015, 0.023, 0.01,
	],
}

const PRODUCTIVITY_CURVE = {
	domain: LEADER_LEVELS,
	range: [1, 1, 1, 1, 1, 1, 1, 1.79, 4.3, 6.5, 8.6, 23.7],
}

const EXTRACTION_CURVE = {
	domain: LEADER_LEVELS,
	range: [
		0.015, 0.015, 0.02, 0.03, 0.033, 0.033, 0.033, 0.1, 0.13, 0.3, 0.32, 0.34,
	],
}

const FUNDING_CURVE = {
	domain: LEADER_LEVELS,
	range: [0.1, 0.1, 0.2, 0.55, 0.55, 0.55, 0.55, 0.9, 0.6, 0.4, 0.35, 0.16],
}

const CREW_CURVE = {
	domain: LEADER_LEVELS,
	range: [12, 25, 50, 100, 130, 130, 200, 800, 800, 2730, 2730, 2730],
}

// Foraging area grows with army size, so the distance a foraging army can
// sustain grows with the square root of its numbers (van Creveld, Supplying
// War, 1977, ch. 1): beyond the knee, extra troops add force as their square
// root. A design value, not a measured one.
const FIELD_ARMY_RETURNS = 0.5

const FIELD_ARMY_CURVE = {
	domain: LEADER_LEVELS,
	range: [
		500, 2_000, 10_000, 20_000, 40_000, 40_000, 40_000, 170_000, 600_000,
		1_250_000, 1_250_000, 1_250_000,
	],
}

// Overland strategic speed relative to marching: walking pace to TL 5.0,
// then rail (Moscow to Liaodong in about a month, 1904).
const MOBILITY_CURVE = {
	domain: LEADER_LEVELS,
	range: [1, 1, 1, 1, 1, 1, 1, 1, 9, 9, 9, 9],
}

// Speed of a fleet with troops aboard relative to sail: convoys under steam
// from TL 6.1.
const SEA_MOBILITY_CURVE = {
	domain: LEADER_LEVELS,
	range: [1, 1, 1, 1, 1, 1, 1, 1, 4, 6, 6, 6],
}

// A full TL lead over the walls is worth the largest force-ratio modifier.
const BATTLE_QUALITY_BASE = 2
const MARCH_KM_PER_DAY = 30
const SAIL_KM_PER_DAY = 90
const LOADING_DAYS = 5
const LANDING_DAYS = 5
const SIEGE_EDGE_PER_LEVEL = 3

const SIEGE_EDGE_CAP = 3

function growthRate({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({
		domain: GROWTH_CURVE.domain,
		range: GROWTH_CURVE.range,
		x: techLevel,
	})
}

function productivity({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({
		domain: PRODUCTIVITY_CURVE.domain,
		range: PRODUCTIVITY_CURVE.range,
		x: techLevel,
	})
}

function extractionRate({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({
		domain: EXTRACTION_CURVE.domain,
		range: EXTRACTION_CURVE.range,
		x: techLevel,
	})
}

function fieldArmyKnee({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({
		domain: FIELD_ARMY_CURVE.domain,
		range: FIELD_ARMY_CURVE.range,
		x: techLevel,
	})
}

function funding({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({ ...FUNDING_CURVE, x: techLevel })
}

function crew({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({ ...CREW_CURVE, x: techLevel })
}

function mobility({ techLevel }: TechEffectParams): number {
	return MATH.piecewise({ ...MOBILITY_CURVE, x: techLevel })
}

function marchDays({ distanceKm, techLevel }: MarchDaysParams): number {
	return distanceKm / (MARCH_KM_PER_DAY * mobility({ techLevel }))
}

function sailDays({ distanceKm, techLevel }: MarchDaysParams): number {
	return (
		distanceKm /
		(SAIL_KM_PER_DAY * MATH.piecewise({ ...SEA_MOBILITY_CURVE, x: techLevel }))
	)
}

function battleQuality({ techLevel }: TechEffectParams): number {
	return BATTLE_QUALITY_BASE ** techLevel
}

function siegeEdge({ besieger, site }: SiegeEdgeParams): number {
	return MATH.clamp({
		value: Math.round(SIEGE_EDGE_PER_LEVEL * (besieger - site)),
		lo: -SIEGE_EDGE_CAP,
		hi: SIEGE_EDGE_CAP,
	})
}

function logisticsScale({ knee, troops }: LogisticsScaleParams): number {
	if (troops <= knee) return 1
	return (knee / troops) ** (1 - FIELD_ARMY_RETURNS)
}

export const TECH_EFFECTS = {
	growthRate,
	productivity,
	extractionRate,
	fieldArmyKnee,
	logisticsScale,
	funding,
	crew,
	mobility,
	siegeEdge,
	battleQuality,
	marchDays,
	sailDays,
	loadingDays: LOADING_DAYS,
	landingDays: LANDING_DAYS,
}
