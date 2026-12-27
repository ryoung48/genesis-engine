import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { Strand } from "@/model/geography/distributed/bodies/types"
import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import type {
	ArmParams,
	DrawLandParams,
	DrawParams,
	Land,
	LandForm,
	PlanLandsParams,
	Role,
	RolesParams,
	VariedParams,
} from "@/model/geography/heat-pipe/lands/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const C = HEAT_PIPE_CONFIG.lands
const B = HEAT_PIPE_CONFIG.belt
const LAND_SALT = 0xf101
const ROLE_SALT = 0xf102
const RAD = Math.PI / 180

function varied({ rng, shares, vary, km }: VariedParams): number[] {
	return shares.map(
		(share) => km * share * MATH.within({ range: vary, at: rng() }),
	)
}

function arm({ rng, root, turnDeg, lengthKm, bend }: ArmParams): Track {
	const side = rng() < 0.5 ? -1 : 1
	const curl = bend * (2 * rng() - 1)
	return TRACKS.trace({
		start: TRACKS.turned({
			walker: root,
			angle: side * RAD * MATH.within({ range: turnDeg, at: rng() }),
		}),
		lengthKm,
		bendAt: (km) => (curl * km) / lengthKm,
	})
}

function strand(shape: Pick<Strand, "track" | "halfKm">): Strand {
	return { strip: false, ...shape }
}

function shield({ rng, start, sizeKm }: DrawParams): LandForm {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const lengthKm = sizeKm * draw(C.core.length)
	const swing = RAD * draw(C.core.swingDeg) * (rng() < 0.5 ? -1 : 1)
	const core = TRACKS.trace({
		start: WALKS.stride({ ...start, km: -0.5 * lengthKm }),
		lengthKm,
		bendAt: (km) => swing * Math.sin((2 * Math.PI * km) / lengthKm),
	})
	const rootAt = () =>
		TRACKS.at({ track: core, km: lengthKm * draw(C.lobes.at) })
	const lobes = Array.from({ length: Math.round(draw(C.lobes.count)) }, () =>
		strand({
			track: arm({
				rng,
				root: rootAt(),
				turnDeg: C.lobes.turnDeg,
				lengthKm: sizeKm * draw(C.lobes.length),
				bend: C.lobes.bend,
			}),
			halfKm: varied({
				rng,
				shares: C.lobes.half,
				vary: C.core.vary,
				km: sizeKm,
			}),
		}),
	)
	const capes = Array.from(
		{
			length:
				sizeKm < C.capes.leastKm
					? 0
					: C.capes.counts[Math.floor(rng() * C.capes.counts.length)],
		},
		() =>
			strand({
				track: arm({
					rng,
					root: rootAt(),
					turnDeg: C.capes.turnDeg,
					lengthKm: sizeKm * draw(C.capes.length),
					bend: C.capes.bend,
				}),
				halfKm: varied({
					rng,
					shares: C.capes.half,
					vary: C.core.vary,
					km: sizeKm,
				}),
			}),
	)
	return {
		strands: [
			strand({
				track: core,
				halfKm: varied({
					rng,
					shares: C.core.half,
					vary: C.core.vary,
					km: sizeKm,
				}),
			}),
			...lobes,
			...capes,
		],
		belts: [],
		capes: capes.map(({ track: { points } }) => points[points.length - 1].at),
	}
}

function belt({ rng, start, sizeKm }: DrawParams): LandForm {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const lengthKm = MATH.clamp({
		value: sizeKm * draw(B.length),
		lo: Math.min(B.lengthKm[0], 2 * sizeKm),
		hi: B.lengthKm[1],
	})
	const bow = RAD * draw(B.bowDeg)
	const waves = B.waves.map(({ km, deg }) => ({
		km: km * (0.8 + 0.4 * rng()),
		amp: Math.SQRT2 * deg * RAD,
		phase: 2 * Math.PI * rng(),
	}))
	const track = TRACKS.trace({
		start,
		lengthKm,
		bendAt: (km) =>
			waves.reduce(
				(sum, wave) =>
					sum + wave.amp * Math.sin((2 * Math.PI * km) / wave.km + wave.phase),
				bow * (km / lengthKm - 0.5),
			),
	})
	const halfKm = varied({
		rng,
		shares: B.half,
		vary: B.vary,
		km: (0.5 * sizeKm ** 2) / lengthKm,
	})
	return {
		strands: [
			strand({ track, halfKm: rng() < 0.5 ? halfKm : halfKm.reverse() }),
		],
		belts: [track],
		capes: [],
	}
}

function draw({ role, seas, ...params }: DrawLandParams): LandForm {
	const { rng, sizeKm } = params
	if (role === "shield") {
		const drawn = shield(params)
		return seas ? { ...drawn, capes: [] } : drawn
	}
	if (role === "belt") return belt(params)
	if (role === "headed") {
		const drawn = belt(params)
		const [track] = drawn.belts
		const { at, along } = TRACKS.at({
			track,
			km: rng() < 0.5 ? 0 : track.lengthKm,
		})
		const head = shield({ rng, start: { at, along }, sizeKm: 0.5 * sizeKm })
		return {
			...drawn,
			strands: [
				...drawn.strands,
				...head.strands.slice(0, head.strands.length - head.capes.length),
			],
		}
	}
	const body = shield({ ...params, sizeKm: C.joined.shield * sizeKm })
	const { track } = body.strands[0]
	const end = TRACKS.at({ track, km: track.lengthKm })
	const tail = belt({
		rng,
		start: TRACKS.turned({
			walker: end,
			angle: RAD * MATH.within({ range: C.joined.turnDeg, at: rng() }),
		}),
		sizeKm: C.joined.belt * sizeKm,
	})
	const [line] = tail.belts
	const points = line.points.slice(
		Math.round(C.joined.inside * line.points.length),
	)
	return {
		strands: [...body.strands, ...tail.strands],
		belts: [{ points, lengthKm: (points.length - 1) * TRACKS.stepKm }],
		capes: body.capes,
	}
}

function roles({ rng, count, seas }: RolesParams): Role[] {
	if (seas) return Array.from({ length: count }, () => "shield")
	if (count === 1) return ["joined"]
	const first = Math.min(
		count - 1,
		C.beltRanks[Math.floor(rng() * C.beltRanks.length)],
	)
	return Array.from({ length: count }, (_, i) =>
		i < first || (i - first) % C.beltEvery > 0
			? "shield"
			: rng() < C.headShare
				? "headed"
				: "belt",
	)
}

function plan({ seed, shape }: PlanLandsParams): Land[] {
	const { landCoverage } = shape
	const seas = landCoverage > 0.5
	const scarceKm2 =
		4 * Math.PI * SWELLS.earthKm ** 2 * Math.min(landCoverage, 1 - landCoverage)
	if (scarceKm2 <= 0) return []
	const { weights, total } = DISTRIBUTED_BODIES.weigh({
		seed,
		shape,
		spread: HEAT_PIPE_CONFIG.sizes,
	})
	const kinds = roles({
		rng: RNG.makeRng((seed ^ ROLE_SALT) >>> 0),
		count: weights.length,
		seas,
	})
	const lands: Land[] = []
	weights.forEach((weight, i) => {
		const rng = RNG.makeRng((seed ^ (LAND_SALT + 97 * i)) >>> 0)
		const sizeKm = Math.sqrt((scarceKm2 * weight) / total)
		const wantedKm = MATH.within({ range: C.apartKm, at: rng() })
		let best: Land | null = null
		let least = Infinity
		for (let k = 0; k < (i === 0 ? 1 : C.tries); k++) {
			const at = SWELLS.randomPoint(rng)
			const form = draw({
				rng,
				start: {
					at,
					along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
				},
				sizeKm,
				role: kinds[i],
				seas,
			})
			const body: Land = {
				...form,
				role: kinds[i],
				weight: weight / total,
				sizeKm,
				spots: DISTRIBUTED_BODIES.spotsOf(form.strands),
			}
			const gap = DISTRIBUTED_BODIES.gapKm({ body, bodies: lands })
			const miss =
				Math.abs(gap - wantedKm) + 10 * Math.max(0, C.leastApartKm - gap)
			if (best && miss >= least) continue
			best = body
			least = miss
		}
		if (best) lands.push(best)
	})
	return lands
}

export const HEAT_PIPE_LANDS = { plan }
