import { MATH } from "@/model/shared/math/core"
import type {
	SettlementLevelParams,
	SettlementTuning,
} from "@/model/society/settlement-tuning/types"

const TUNING_LEVELS = [3.15, 4.404, 5.403, 7.8]

const TOWN_MIN = [1_000, 2_000, 5_000, 8_553]

const CITY_MIN = [8_000, 12_000, 20_000, 41_319]

function at({ leaderLevel }: SettlementLevelParams): SettlementTuning {
	return {
		townMin: Math.round(
			MATH.piecewise({
				domain: TUNING_LEVELS,
				range: TOWN_MIN,
				x: leaderLevel,
			}),
		),
		cityMin: Math.round(
			MATH.piecewise({
				domain: TUNING_LEVELS,
				range: CITY_MIN,
				x: leaderLevel,
			}),
		),
	}
}

function getSettlementRenderThresholds({
	leaderLevel,
}: SettlementLevelParams): readonly [
	number,
	number,
	number,
	number,
	number,
	number,
] {
	const { townMin } = at({ leaderLevel })
	return [townMin, 10_000, 20_000, 50_000, 200_000, 1_000_000] as const
}

export const SETTLEMENT_TUNING = {
	at,
	getSettlementRenderThresholds,
}
