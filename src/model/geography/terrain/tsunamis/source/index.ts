import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import type {
	EruptionSourceParams,
	QuakeSourceParams,
	TsunamiSource,
} from "@/model/geography/terrain/tsunamis/source/types"

const C = TSUNAMI_CONFIG
const KM2_TO_M2 = 1e6

function fromQuake({ magnitude, edgeKm }: QuakeSourceParams): TsunamiSource {
	const momentNm = 10 ** (1.5 * magnitude + 9.1)
	const areaKm2 = 10 ** (C.areaIntercept + C.areaSlope * magnitude)
	const slipM = momentNm / (C.rigidityPa * areaKm2 * KM2_TO_M2)
	return {
		amplitudeM: slipM * C.upliftPerSlip * C.splitFactor,
		radiusKm: Math.max(Math.sqrt(areaKm2 / Math.PI), edgeKm / 2),
	}
}

function fromEruption({ vei, edgeKm }: EruptionSourceParams): TsunamiSource {
	return {
		amplitudeM: C.eruptionAmplitudeM[Math.min(vei, 8)],
		radiusKm: Math.max(C.eruptionRadiusKm, edgeKm / 2),
	}
}

export const TSUNAMI_SOURCE = { fromQuake, fromEruption }
