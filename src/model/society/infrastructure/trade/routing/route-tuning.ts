import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"

export const ROUTE_TUNING = {
	batchIntervalYears: 10,
	membership: {
		releaseShare: 0.7,
		minDwellBatches: 2,
		spacing: {
			referenceTechLevel: 2.93,
			maxTechLevel: 7.8,
			minorKm: 60,
			techGrowth: Math.SQRT2,
			majorRatio: 2,
		},
	},
	search: {
		costScale: 4,
		landBucketCount: 5,
		seaBucketCount: 45,
		straightenReach: 8,
	},
	land: {
		minBodyShare: 0.001,
		majorMaxLengthKm: 3_000,
		majorStretch: 2,
		minorStretch: 3,
		minorMaxLengthKm: 1_000,
		newEdgeCost: 1,
		existingEdgeCost: 0.25,
	},
	sea: {
		maxLengthKm: 5_000,
		shortRouteMaxLengthKm: 2_500,
		majorStretch: 2,
		minBodyShare: 0.001,
		coastalPenalty: 10,
		nearCoastPenalty: 1,
		clearanceKm: 150,
		openWater: {
			nearLandKm: 100,
			levels: [2, 3.15],
			limitsKm: [350, 1_000],
			stepKm: 50,
			oceanLevel: 4.09,
		},
		newEdgeCost: 1,
		existingEdgeCost: 0.25,
	},
} as const

export function routePopulationThresholds(leaderLevel: number) {
	const tuning = SETTLEMENT_TUNING.at({ leaderLevel })
	return {
		majorSettlementMin: tuning.cityMin * 2,
		minorSettlementMin: tuning.townMin,
		portSettlementMin: tuning.townMin,
		shortRouteMaxPop: tuning.cityMin,
	}
}
