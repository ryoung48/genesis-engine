import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	Arm,
	ArmedBody,
	ArmShape,
	CountArmsParams,
	DrawArmsParams,
	PlanArmsParams,
	TurnsParams,
} from "@/model/geography/ridge-only/arms/types"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const B = RIDGE_ONLY_CONFIG.bodies
const SHAPES: Record<number, ArmShape> = B.shapes
const BODY_SALT = 0xa101
const COUNT_SALT = 0xa102
const RAD = Math.PI / 180

function countArms({ rng, sizeKm }: CountArmsParams): number {
	const at = rng()
	const drawn = B.armOdds.find(({ upTo }) => at <= upTo)?.arms ?? 3
	return sizeKm < B.smallKm ? Math.min(B.mostSmallArms, drawn) : drawn
}

function turns({ rng, count, sea }: TurnsParams): number[] {
	const first = 2 * Math.PI * rng()
	if (count === 2)
		return [
			first,
			first +
				RAD *
					MATH.within({ range: sea ? B.sea.pairDeg : B.pairDeg, at: rng() }),
		]
	const gaps = Array.from(
		{ length: count },
		() => 1 + B.gapJitter * (2 * rng() - 1),
	)
	const total = gaps.reduce((sum, gap) => sum + gap, 0)
	let angle = first
	return gaps.map((gap) => {
		angle += (2 * Math.PI * gap) / total
		return angle
	})
}

function draw({ rng, sizeKm, weight, count, sea }: DrawArmsParams): ArmedBody {
	const core = SWELLS.randomPoint(rng)
	const north = VEC3.unit(VEC3.cross({ a: core, b: SWELLS.randomPoint(rng) }))
	const shape = sea ? B.sea : SHAPES[count]
	const pinwheel = RAD * B.pinwheelDeg * (2 * rng() - 1)
	const arms = turns({ rng, count, sea }).map((angle): Arm => {
		const lengthKm =
			sizeKm * shape.length * MATH.within({ range: B.lengthJitter, at: rng() })
		const bend = pinwheel + RAD * B.bendDeg * (2 * rng() - 1)
		const wide = sizeKm * MATH.within({ range: B.halfJitter, at: rng() })
		return {
			track: TRACKS.trace({
				start: TRACKS.turned({ walker: { at: core, along: north }, angle }),
				lengthKm,
				bendAt: (km) => (bend * km) / lengthKm,
			}),
			halfKm: shape.half.map((share, i) =>
				i === 0 ? share * sizeKm : share * wide,
			),
		}
	})
	return {
		sizeKm,
		weight,
		core,
		arms,
		spots: DISTRIBUTED_BODIES.spotsOf(
			arms.map((arm) => ({ strip: false, ...arm })),
		),
	}
}

function plan({ seed, shape }: PlanArmsParams): ArmedBody[] {
	const { landCoverage, landDistribution } = shape
	const scarceKm2 =
		4 * Math.PI * SWELLS.earthKm ** 2 * Math.min(landCoverage, 1 - landCoverage)
	if (scarceKm2 <= 0) return []
	const sea = landCoverage > 0.5
	const { weights, total } = DISTRIBUTED_BODIES.weigh({
		seed,
		shape,
		spread: DISTRIBUTED_CONFIG.bodies,
	})
	const wantedKm = MATH.within({ range: B.apartKm, at: landDistribution })
	const countRng = RNG.makeRng((seed ^ COUNT_SALT) >>> 0)
	const bodies: ArmedBody[] = []
	for (const [i, weight] of weights.entries()) {
		const rng = RNG.makeRng((seed ^ (BODY_SALT + 97 * i)) >>> 0)
		const sizeKm = Math.sqrt((scarceKm2 * weight) / total)
		const count = countArms({ rng: countRng, sizeKm })
		let best: ArmedBody | null = null
		let least = Infinity
		for (let k = 0; k < (i === 0 ? 1 : B.tries); k++) {
			const body = draw({
				rng,
				sizeKm,
				weight: weight / total,
				count: sea ? 2 : count,
				sea,
			})
			const gap = DISTRIBUTED_BODIES.gapKm({ body, bodies })
			const miss =
				Math.abs(gap - wantedKm) +
				(gap < B.leastApartKm ? 10 * (B.leastApartKm - gap) : 0)
			if (best && miss >= least) continue
			best = body
			least = miss
		}
		if (best) bodies.push(best)
	}
	return bodies
}

export const RIDGE_ARMS = { plan }
