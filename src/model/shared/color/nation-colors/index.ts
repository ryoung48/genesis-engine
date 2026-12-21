import { HSL } from "@/model/shared/color/hsl"
import type { BuildNationColorsParams, GenerateNationColorsParams } from "@/model/shared/color/nation-colors/types"
import { RNG } from "@/model/shared/random/rng"

const NATION_COLOR_SEED_MIX = 0x5bd1e995

function generate({
	count,
	rng,
}: GenerateNationColorsParams): Float32Array {
	const colors = new Float32Array(count * 3)
	const goldenRatio = 0.618033988749895
	let hue = rng.random()
	for (let i = 0; i < count; i++) {
		hue = (hue + goldenRatio) % 1
		const sat = 0.45 + rng.random() * 0.3
		const lit = 0.4 + rng.random() * 0.25
		const [r, g, b] = HSL.toRgb({ h: hue * 360, s: sat, l: lit })
		colors[3 * i] = r
		colors[3 * i + 1] = g
		colors[3 * i + 2] = b
	}
	return colors
}

function build({ count, seed }: BuildNationColorsParams): Float32Array {
	return generate({ count, rng: RNG.createRng({ seed: seed ^ NATION_COLOR_SEED_MIX }) })
}

export const NATION_COLORS = { build, generate }
