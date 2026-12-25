import { SWELLS } from "@/model/geography/lid/swells"
import type {
	CoatParams,
	GrainsParams,
	GroundCoat,
	GroundGrains,
	RoughenShoreParams,
	TextureParams,
} from "@/model/geography/lid/texture/types"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"

const BEND = 0.4
const BEND_OCTAVES = 2
const SHORE_SALT = 0x7e7c
const STRETCH_SALT = 0x7e7d

function field({
	mesh: { numRegions, r_xyz },
	seed,
	layer: { km, octaves, persistence },
}: TextureParams): Float32Array {
	const noise = new SimplexNoise(seed)
	const f = SWELLS.earthKm / km
	const bend = (x: number, y: number, z: number) =>
		BEND * noise.fbm(x, y, z, BEND_OCTAVES)
	return Float32Array.from({ length: numRegions }, (_, r) => {
		const x = r_xyz[3 * r] * f
		const y = r_xyz[3 * r + 1] * f
		const z = r_xyz[3 * r + 2] * f
		return noise.fbm(
			x + bend(x + 5.3, y + 1.7, z + 3.1),
			y + bend(x + 8.1, y + 2.9, z + 7.3),
			z + bend(x + 1.4, y + 6.2, z + 4.8),
			octaves,
			persistence,
		)
	})
}

function roughenShore({
	mesh,
	seed,
	rough,
	shore: { layer, ampKm, stretchKm, heldAmpKm },
	held,
	inlandKm,
}: RoughenShoreParams): void {
	const grain = field({ mesh, seed: (seed ^ SHORE_SALT) >>> 0, layer })
	const stretch = SWELLS.waves({ mesh, seed: (seed ^ STRETCH_SALT) >>> 0 })
	for (let r = 0; r < mesh.numRegions; r++)
		inlandKm[r] +=
			rough *
			MATH.lerp({
				start: MATH.within({
					range: ampKm,
					at: MATH.clamp01(0.5 + stretch({ r, km: stretchKm, octaves: 1 })),
				}),
				end: heldAmpKm,
				position: held(r),
			}) *
			grain[r]
}

function grains({
	mesh,
	seeds,
	texture: { plain, highland, sea },
}: GrainsParams): GroundGrains {
	return {
		plain: field({ mesh, seed: seeds.plain, layer: plain.layer }),
		highland: field({ mesh, seed: seeds.highland, layer: highland.layer }),
		sea: field({ mesh, seed: seeds.sea, layer: sea.layer }),
	}
}

function coat({
	grains: { plain: plainGrain, highland: highGrain, sea: seaGrain },
	rough,
	texture: { plain, highland, sea },
}: CoatParams): GroundCoat {
	return {
		plainKm: ({ r, km }) =>
			km * Math.exp(rough * plain.gain * plainGrain[r]) +
			rough * plain.uplandKm * Math.max(0, plainGrain[r] - plain.uplandFrom),
		liftGain: (r) =>
			highland.share * Math.exp(rough * highland.gain * highGrain[r]),
		seaKm: ({ r, outKm }) =>
			rough *
			sea.ampKm *
			seaGrain[r] *
			MATH.ramp({ range: sea.fadeKm, x: outKm }),
	}
}

export const TEXTURE = { field, roughenShore, grains, coat }
