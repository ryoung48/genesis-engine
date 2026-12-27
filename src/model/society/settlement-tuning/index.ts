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

export const SETTLEMENT_TUNING = { at }
