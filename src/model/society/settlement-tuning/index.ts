import { MATH } from "@/model/shared/math/core"
import type {
	SettlementLevelParams,
	SettlementTuning,
} from "@/model/society/settlement-tuning/types"

const TUNING_LEVELS = [2.35, 3.27, 4.24, 7.78]

const TOWN_MIN = [1_000, 2_000, 5_000, 10_000]

const CITY_MIN = [8_000, 12_000, 20_000, 50_000]

function at({ techLevel }: SettlementLevelParams): SettlementTuning {
	return {
		townMin: Math.round(
			MATH.piecewise({ domain: TUNING_LEVELS, range: TOWN_MIN, x: techLevel }),
		),
		cityMin: Math.round(
			MATH.piecewise({ domain: TUNING_LEVELS, range: CITY_MIN, x: techLevel }),
		),
	}
}

function getSettlementRenderThresholds({
	techLevel,
}: SettlementLevelParams): readonly [
	number,
	number,
	number,
	number,
	number,
	number,
] {
	const { townMin } = at({ techLevel })
	return [townMin, 10_000, 20_000, 50_000, 200_000, 1_000_000] as const
}

export const SETTLEMENT_TUNING = {
	at,
	getSettlementRenderThresholds,
}
