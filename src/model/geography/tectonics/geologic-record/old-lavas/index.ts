import { CRUST } from "@/model/geography/tectonics/crust"
import type {
	OldFloodBasalts,
	OldFloodParams,
} from "@/model/geography/tectonics/geologic-record/old-lavas/types"
import { PRESENT_CONFIG } from "@/model/geography/tectonics/present-config"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const P = PRESENT_CONFIG

function build({
	space,
	crust,
	isLand,
	toSea,
	seed,
	count: [least, most],
}: OldFloodParams): OldFloodBasalts {
	const n = crust.numCells
	const { r_xyz } = space.mesh
	const R = space.radiusKm
	const rng = RNG.makeRng((seed ^ 0x01d1) >>> 0)
	const noise = new SimplexNoise((seed ^ 0x01d2) >>> 0)
	const age = new Float32Array(n)
	const worn = new Float32Array(n)
	const inland = (c: number) =>
		isLand(c) &&
		toSea[c] > P.recOldLipCoastKm &&
		crust.volcType[c] === CRUST.VOLCANIC.NONE
	const count = Math.round(MATH.within({ range: [least, most], at: rng() }))
	let cells = 0
	let provinces = 0
	for (let i = 0; i < count; i++) {
		const pr = RNG.makeRng(((seed ^ 0x01d3) + i * 7919) >>> 0)
		let c0 = -1
		for (let t = 0; t < 400 && c0 < 0; t++) {
			const z = 2 * pr() - 1
			const th = 2 * Math.PI * pr()
			const r = Math.sqrt(1 - z * z)
			const c = space.nearest({ x: r * Math.cos(th), y: r * Math.sin(th), z })
			if (inland(c)) c0 = c
		}
		if (c0 < 0) continue
		provinces++
		const a = MATH.within({ range: P.recOldLipAgeMyr, at: pr() })
		const r0 = Math.sqrt(
			(P.recOldLipAreaKm2[0] *
				Math.exp(
					Math.log(P.recOldLipAreaKm2[1] / P.recOldLipAreaKm2[0]) * pr(),
				)) /
				Math.PI,
		)
		const w = Math.min(
			1,
			MATH.within({ range: P.recOldLipWornShare, at: pr() }),
		)
		const off = 10 * pr()
		const centre = VEC3.at({ xyz: r_xyz, cell: c0 })
		for (let c = 0; c < n; c++) {
			if (!isLand(c) || crust.volcType[c] !== CRUST.VOLCANIC.NONE || age[c] > 0)
				continue
			const d = VEC3.greatCircleKm({
				a: VEC3.at({ xyz: r_xyz, cell: c }),
				b: centre,
				radiusKm: R,
			})
			if (d > 1.6 * r0) continue
			const f = R / (0.6 * r0)
			const edge =
				r0 *
				(0.8 +
					0.45 *
						noise.noise3D(
							r_xyz[3 * c] * f + off,
							r_xyz[3 * c + 1] * f,
							r_xyz[3 * c + 2] * f - off,
						))
			if (d > edge) continue
			age[c] = a
			worn[c] = w
			cells++
		}
	}
	return { age, worn, cells, provinces }
}

export const OLD_LAVAS = { build }
