import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { BodySpot } from "@/model/geography/distributed/bodies/types"
import { CHAINS } from "@/model/geography/early-plates/chains"
import type { Leg } from "@/model/geography/early-plates/chains/types"
import type {
	Continent,
	DrawMarginParams,
	FreeKmParams,
	Front,
	Layout,
	MarginDraft,
	MissParams,
	PlanContinentsParams,
	ShyParams,
	Sized,
} from "@/model/geography/early-plates/continents/types"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import { SHAPES } from "@/model/geography/early-plates/shapes"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const C = EARLY_CONFIG.continents
const F = C.front
const MARGIN_SALT = 0xe101
const RAD = Math.PI / 180
const STRIDE = 8
const SPOT_KM = 480

function spotsOf({ points }: Track): Vec3[] {
	return points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at)
}

function chainSpots(chain: Track): BodySpot[] {
	return spotsOf(chain).map((at) => ({ at, halfKm: 0 }))
}

function drawMargin({
	rng,
	sizes,
	gapKm,
	solo,
	seas,
	flipped,
	mirrored,
}: DrawMarginParams): MarginDraft {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const frontKm = sizes.map(({ sizeKm }, i) =>
		MATH.clamp({
			value: (i > 0 ? F.lengthShare.backarc : F.lengthShare.main) * sizeKm,
			lo: F.lengthKm[0],
			hi: F.lengthKm[1],
		}),
	)
	const tailKm = [0, 1].map(() => draw(solo ? F.soloTailKm : F.tailKm))
	const bent = (km: number) =>
		RAD * Math.min(F.mostTurnDeg, (draw(F.turnDeg) * km) / 1000)
	const arc = ([a, b]: [number, number]): Leg[] => {
		const turn = bent(a + b)
		return [
			{ km: a, turn: (turn * a) / (a + b) },
			{ km: b, turn: (turn * b) / (a + b) },
		]
	}
	const legs = [...arc([tailKm[0], frontKm[0]])]
	if (solo) legs.push({ km: tailKm[1], turn: bent(tailKm[1]) })
	else {
		legs.push({ km: gapKm, turn: -RAD * draw(F.syntaxisDeg) })
		legs.push(
			...(frontKm.length > 1
				? arc([frontKm[1], tailKm[1]])
				: [{ km: tailKm[1], turn: bent(tailKm[1]) }]),
		)
	}
	if (mirrored) legs.reverse()
	const at = SWELLS.randomPoint(rng)
	const chain = CHAINS.trace({
		rng,
		start: {
			at,
			along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
		},
		legs,
		waves: F.waves,
	})
	const starts = [tailKm[0], tailKm[0] + frontKm[0] + gapKm]
	return {
		chain,
		continents: sizes.map((size, i) => {
			const front: Front = {
				chain,
				fromKm: mirrored ? chain.lengthKm - starts[i] - frontKm[i] : starts[i],
				lengthKm: frontKm[i],
				flipped: i > 0 ? mirrored : flipped,
				seas,
			}
			return i > 0
				? SHAPES.backarc({ rng, ...size, seas, front })
				: SHAPES.main({ rng, ...size, seas, front, docked: !solo })
		}),
	}
}

function polarMiss({ spots }: Continent): number {
	const sum = spots.reduce(
		(total, { at, halfKm }): Vec3 => [
			total[0] + halfKm * at[0],
			total[1] + halfKm * at[1],
			total[2] + halfKm * at[2],
		],
		[0, 0, 0] as Vec3,
	)
	const { latDeg } = VEC3.lonLatDeg(VEC3.unit(sum))
	return C.polarWeight * Math.max(0, Math.abs(latDeg) - C.polarFromDeg)
}

function selfMiss(chain: Track): number {
	const spots = spotsOf(chain)
	const apart = Math.round(C.selfFromKm / SPOT_KM)
	let least = Infinity
	for (let i = 0; i < spots.length; i++)
		for (let j = i + apart; j < spots.length; j++)
			least = Math.min(least, SWELLS.apartKm({ a: spots[i], b: spots[j] }))
	return 6 * Math.max(0, C.selfClearKm - least)
}

function shy({ gap, wantedKm }: ShyParams): number {
	return gap === Infinity
		? 0
		: Math.abs(gap - wantedKm) + 10 * Math.max(0, C.leastApartKm - gap)
}

function chainsOf({ continents }: Pick<Layout, "continents">): Track[] {
	return continents.flatMap(({ collision }) => (collision ? [collision] : []))
}

function seaward(collision: Track): BodySpot[] {
	const spots = chainSpots(collision)
	const clear = Math.round(
		(C.terrane.away.km + C.terrane.round.km[0]) / SPOT_KM,
	)
	return [...spots.slice(0, clear - 4), ...spots.slice(-clear + 4)]
}

function miss({ draft, placed, wantedKm }: MissParams): number {
	const { chain, continents } = draft
	const own = chainsOf({ continents })
	const chains = [...(chain ? [chain] : []), ...own]
	let sum = chain ? selfMiss(chain) : 0
	for (const continent of continents) {
		sum +=
			polarMiss(continent) +
			shy({
				gap: DISTRIBUTED_BODIES.gapKm({
					body: continent,
					bodies: placed.continents,
				}),
				wantedKm,
			}) +
			C.coveredWeight *
				DISTRIBUTED_BODIES.coveredKm({
					body: continent,
					spots: [
						...(chain ? spotsOf(chain) : []),
						...placed.chains.flatMap(spotsOf),
					],
				})
	}
	if (continents.length > 1)
		sum +=
			10 *
			Math.max(
				0,
				C.leastApartKm -
					DISTRIBUTED_BODIES.gapKm({
						body: continents[0],
						bodies: continents.slice(1),
					}),
			)
	for (const line of chains) {
		for (const at of spotsOf(line))
			sum +=
				C.chainPolar.weight *
				Math.max(0, Math.abs(VEC3.lonLatDeg(at).latDeg) - C.chainPolar.fromDeg)
		const body = { spots: chainSpots(line) }
		const others = [
			...placed.chains.map((other) => ({ spots: chainSpots(other) })),
			...(line === chain ? [] : chain ? [{ spots: chainSpots(chain) }] : []),
		]
		sum +=
			3 *
				Math.max(
					0,
					C.chainClearKm - DISTRIBUTED_BODIES.gapKm({ body, bodies: others }),
				) +
			C.coveredWeight *
				placed.continents.reduce(
					(total, other) =>
						total +
						DISTRIBUTED_BODIES.coveredKm({ body: other, spots: spotsOf(line) }),
					0,
				)
	}
	for (const line of own)
		for (const other of continents.slice(1))
			sum +=
				C.coveredWeight *
				DISTRIBUTED_BODIES.coveredKm({
					body: other,
					spots: seaward(line).map(({ at }) => at),
				})
	return sum
}

function freeKm({ rift, fromKm, placed }: FreeKmParams): number {
	const lines = placed.chains.flatMap(spotsOf)
	const bodies = placed.continents.flatMap(({ spots }) => spots)
	const first = Math.round(fromKm / (STRIDE * 60))
	const spots = spotsOf(rift)
	const blocked = spots.findIndex(
		(at, i) =>
			i > first &&
			(lines.some(
				(line) => SWELLS.apartKm({ a: at, b: line }) < C.riftClearKm,
			) ||
				bodies.some(
					(body) =>
						SWELLS.apartKm({ a: at, b: body.at }) <
						body.halfKm + 0.5 * C.riftClearKm,
				)),
	)
	return SPOT_KM * ((blocked < 0 ? spots.length : blocked) - first)
}

function plan({ seed, shape }: PlanContinentsParams): Layout {
	const { landCoverage, landDistribution } = shape
	const scarceKm2 =
		4 * Math.PI * SWELLS.earthKm ** 2 * Math.min(landCoverage, 1 - landCoverage)
	const placed: Layout = { continents: [], chains: [] }
	if (scarceKm2 <= 0) return placed
	const seas = landCoverage > 0.5
	const { weights, total } = DISTRIBUTED_BODIES.weigh({ seed, shape })
	const roleOf = (i: number) => C.roles[i] ?? "rifted"
	const sizes = weights.map(
		(weight, i): Sized => ({
			weight: weight / total,
			sizeKm: Math.sqrt(
				(C.share * scarceKm2 * weight) / total / C.fill[roleOf(i)],
			),
		}),
	)
	const wantedKm = MATH.within({ range: C.apartKm, at: landDistribution })
	const gapKm = MATH.within({ range: C.gapKm, at: landDistribution })
	for (let i = 0; i < sizes.length; ) {
		const role = roleOf(i)
		const taken = sizes.slice(i, i === 0 ? 2 : i + 1)
		const rng = RNG.makeRng((seed ^ (MARGIN_SALT + 97 * i)) >>> 0)
		const flipped = rng() < 0.5
		const mirrored = rng() < 0.5
		let best: MarginDraft | null = null
		let least = Infinity
		for (let k = 0; k < C.tries; k++) {
			const draft: MarginDraft =
				role === "rifted"
					? {
							chain: null,
							continents: [SHAPES.rifted({ rng, ...taken[0], seas })],
						}
					: drawMargin({
							rng,
							sizes: taken,
							gapKm,
							solo: i > 0,
							seas,
							flipped,
							mirrored,
						})
			const [{ rift, sizeKm }] = draft.continents
			const cost =
				miss({ draft, placed, wantedKm }) +
				(rift
					? C.rifted.freeWeight *
						Math.max(
							0,
							C.rifted.wantedKm -
								freeKm({ rift, fromKm: 0.6 * sizeKm, placed }),
						)
					: 0)
			if (cost >= least) continue
			best = draft
			least = cost
		}
		if (best) {
			placed.continents.push(...best.continents)
			if (best.chain) placed.chains.push(best.chain)
			placed.chains.push(...chainsOf(best))
		}
		i += taken.length
	}
	return placed
}

export const EARLY_CONTINENTS = { plan }
