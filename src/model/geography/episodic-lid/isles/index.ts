import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	DrawIsleParams,
	Isle,
	IslesShoreParams,
} from "@/model/geography/episodic-lid/isles/types"
import { STROKES } from "@/model/geography/episodic-lid/strokes"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const I = EPISODIC_CONFIG.isles
const ISLE_SALT = 0x7e79
const EDGE_SALT = 0x7e7a

function draw({ rng, radiusKm }: DrawIsleParams): Isle {
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const lengthKm = radiusKm * pick(I.length)
	const halfKm = (Math.PI * radiusKm ** 2) / (2.6 * lengthKm)
	const body = STROKES.bent({
		rng,
		from: [-0.5 * lengthKm, 0],
		heading: 0,
		lengthKm,
		halfKm: [
			I.tip * halfKm,
			halfKm * pick(I.vary),
			halfKm * pick(I.vary),
			I.tip * halfKm,
		],
		bend: I.bend,
	})
	const arms = Array.from({ length: Math.round(pick(I.arms)) }, () =>
		STROKES.bent({
			rng,
			from: body.points[1 + Math.floor(2 * rng())],
			heading: (rng() < 0.5 ? -1 : 1) * pick(I.armTurn),
			lengthKm: lengthKm * pick(I.armLength),
			halfKm: [0.8 * halfKm, 0.45 * halfKm, 0.15 * halfKm],
			bend: I.bend,
		}),
	)
	const [x, y] = body.points[Math.floor(4 * rng())]
	const side = rng() < 0.5 ? -1 : 1
	const satellite = STROKES.bent({
		rng,
		from: [x, y + side * (1.7 * halfKm + I.satelliteGapKm)],
		heading: Math.PI * rng(),
		lengthKm: lengthKm * pick(I.satelliteLength),
		halfKm: [0.12 * halfKm, 0.42 * halfKm, 0.12 * halfKm],
		bend: I.bend,
	})
	return rng() < I.satelliteChance
		? [body, ...arms, satellite]
		: [body, ...arms]
}

function shoreKm({ mesh, seed, islands }: IslesShoreParams): Float32Array {
	const rng = RNG.makeRng((seed ^ ISLE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const edge = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (const { at: centre, radiusKm } of islands) {
		const isle = draw({ rng, radiusKm })
		const flat = STROKES.plane({ mesh, centre, turn: 2 * Math.PI * rng() })
		for (const { region } of DISCS.gather({
			mesh,
			region: nearest(centre),
			reachKm: I.reach * radiusKm + I.reachKm,
		})) {
			const at = flat(region)
			const inside = isle.reduce(
				(most, stroke) => Math.max(most, STROKES.insideKm({ stroke, at })),
				-Infinity,
			)
			out[region] = Math.max(
				out[region],
				inside +
					I.edgeShare *
						radiusKm *
						edge({ r: region, km: 0.9 * radiusKm, octaves: 3 }),
			)
		}
	}
	return out
}

export const ISLES = { shoreKm }
