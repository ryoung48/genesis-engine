import type {
	TechEffectParams,
	LogisticsScaleParams,
} from "@/model/history/sim/engine/tech-effects/types"
import { MATH } from "@/model/shared/math/core"

const GROWTH_CURVE = {
	domain: [1.93, 2.93, 3.93, 4.43, 4.93, 5.43, 5.93],
	range: [0.0008, 0.001, 0.0025, 0.004, 0.008, 0.01, 0.005],
}

const PRODUCTIVITY_CURVE = {
	domain: [3.93, 4.93, 5.93],
	range: [1, 1.3, 3],
}

const EXTRACTION_CURVE = {
	domain: [2.93, 3.93, 4.93, 5.93],
	range: [0.015, 0.03, 0.1, 0.15],
}

// Foraging area grows with army size, so the distance a foraging army can
// sustain grows with the square root of its numbers (van Creveld, Supplying
// War, 1977, ch. 1): beyond the knee, extra troops add force as their square
// root. A design value, not a measured one.
const FIELD_ARMY_RETURNS = 0.5

const FIELD_ARMY_CURVE = {
	domain: [1.93, 2.93, 3.93, 4.93, 5.93],
	range: [25_000, 40_000, 120_000, 250_000, 600_000],
}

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
}
