import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	RoughenShoreParams,
	TextureParams,
} from "@/model/geography/episodic-lid/texture/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"

const X = EPISODIC_CONFIG.texture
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
		X.bend * noise.fbm(x, y, z, X.bendOctaves)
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
	margins,
	inlandKm,
}: RoughenShoreParams): void {
	const shore = field({
		mesh,
		seed: (seed ^ SHORE_SALT) >>> 0,
		layer: X.shore.layer,
	})
	const stretch = SWELLS.waves({ mesh, seed: (seed ^ STRETCH_SALT) >>> 0 })
	for (let r = 0; r < mesh.numRegions; r++) {
		const front = margins.reduce(
			(most, { alongKm, acrossKm, track, insetKm }) =>
				Math.max(
					most,
					MATH.ramp({
						range: X.shore.frontEndKm,
						x: Math.min(alongKm[r], track.lengthKm - alongKm[r]),
					}) *
						(1 -
							MATH.ramp({
								range: X.shore.frontReachKm,
								x: acrossKm[r] - insetKm,
							})),
				),
			0,
		)
		const ampKm = MATH.lerp({
			start: MATH.within({
				range: X.shore.ampKm,
				at: MATH.clamp01(
					0.5 + stretch({ r, km: X.shore.stretchKm, octaves: 1 }),
				),
			}),
			end: X.shore.frontAmpKm,
			position: front,
		})
		inlandKm[r] += rough * ampKm * shore[r]
	}
}

export const TEXTURE = { field, roughenShore }
