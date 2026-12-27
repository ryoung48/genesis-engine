import type { LayParams } from "@/model/geography/tectonics/geologic-record/facies/types"
import { PRESENT_CONFIG } from "@/model/geography/tectonics/present-config"
import { MATH } from "@/model/shared/math/core"

const G = PRESENT_CONFIG.geology

function warmShare(lat: number): number {
	return (
		1 - MATH.smoothstep({ edge0: G.warmLat[0], edge1: G.warmLat[1], x: lat })
	)
}

function aridShare(lat: number): number {
	return (
		MATH.smoothstep({ edge0: G.aridLat[0], edge1: G.aridLat[1], x: lat }) *
		(1 - MATH.smoothstep({ edge0: G.aridLat[2], edge1: G.aridLat[3], x: lat }))
	)
}

function wetShare(lat: number): number {
	return Math.max(
		1 - MATH.smoothstep({ edge0: G.wetLat[0], edge1: G.wetLat[1], x: lat }),
		MATH.smoothstep({ edge0: G.wetLat[2], edge1: G.wetLat[3], x: lat }) *
			(1 - MATH.smoothstep({ edge0: G.wetLat[4], edge1: G.wetLat[5], x: lat })),
	)
}

function lay({ mix, km, carb, salt, coal, organic }: LayParams): void {
	if (!(km > 0)) return
	const sum = carb + salt + coal + organic
	const f = sum > 1 ? 1 / sum : 1
	const w = km / (km + G.faciesMixKm)
	mix.carb += (carb * f - mix.carb) * w
	mix.salt += (salt * f - mix.salt) * w
	mix.coal += (coal * f - mix.coal) * w
	mix.organic += (organic * f - mix.organic) * w
	mix.km += km
}

export const FACIES = { warmShare, aridShare, wetShare, lay }
