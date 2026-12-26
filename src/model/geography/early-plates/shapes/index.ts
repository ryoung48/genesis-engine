import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { Range, Strand } from "@/model/geography/distributed/bodies/types"
import { PLATE_CURVES } from "@/model/geography/distributed/lines"
import { CHAINS } from "@/model/geography/early-plates/chains"
import type {
	Continent,
	Spot,
} from "@/model/geography/early-plates/continents/types"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type {
	DrawFrontedParams,
	DrawMainParams,
	DrawParams,
	InletsParams,
	PlaceParams,
	RayParams,
	ThroughParams,
} from "@/model/geography/early-plates/shapes/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Walker } from "@/model/geography/lid/walks/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const C = EARLY_CONFIG.continents
const G = EARLY_CONFIG.ranges
const RAD = Math.PI / 180

function drawer(rng: () => number) {
	return (range: Spot) => MATH.within({ range, at: rng() })
}

function wide(sizeKm: number) {
	return (shares: readonly number[]) =>
		shares.map((share) => Math.max(C.leastHalfKm, share * sizeKm))
}

function place({ front, at, depthKm }: PlaceParams): Vec3 {
	const { chain, fromKm, lengthKm, flipped, seas } = front
	return DISTRIBUTED_BODIES.offset({
		track: chain,
		km: fromKm + (flipped ? 1 - at : at) * lengthKm,
		offKm: C.insetKm + (seas ? -depthKm : depthKm),
	})
}

function ashore({ front, at, depthKm }: PlaceParams): Vec3 {
	return place({ front: { ...front, seas: false }, at, depthKm })
}

function through({ front, sizeKm, at }: ThroughParams): Track {
	return PLATE_CURVES.through({
		points: at.map(([along, depth]) =>
			place({ front, at: along, depthKm: depth * sizeKm }),
		),
		smoothKm: 0.22 * sizeKm,
	})
}

function ray({ rng, track, sizeKm, shape }: RayParams): Strand {
	const draw = drawer(rng)
	const lengthKm = sizeKm * draw(shape.length)
	const bend = RAD * draw(shape.bendDeg)
	return {
		strip: false,
		track: TRACKS.trace({
			start: TRACKS.turned({
				walker: TRACKS.at({ track, km: track.lengthKm * draw(shape.at) }),
				angle: RAD * draw(shape.deg),
			}),
			lengthKm,
			bendAt: (km) => (bend * km) / lengthKm,
		}),
		halfKm: wide(sizeKm)(shape.half),
	}
}

function back({ at, along }: Walker): Walker {
	return { at, along: [-along[0], -along[1], -along[2]] }
}

function reversed({ points, lengthKm }: Track): Track {
	return { points: [...points].reverse().map(back), lengthKm }
}

function inlets({ rng, strands, sizeKm }: InletsParams): Strand[] {
	const I = C.inlets
	const draw = drawer(rng)
	const wanted = Math.min(I.most, Math.round((I.perSize * sizeKm) / 1000))
	return Array.from({ length: wanted }, (): Strand | null => {
		const { track, halfKm } = strands[Math.floor(rng() * strands.length)]
		const at = 0.15 + 0.7 * rng()
		const reachKm = DISTRIBUTED_BODIES.valueAt({ values: halfKm, at })
		const side = rng() < 0.5 ? -1 : 1
		const slant = draw(I.slant) * reachKm
		const lengthKm = draw(I.lengthShare) * reachKm
		const half = draw(I.halfKm)
		if (reachKm < I.leastHalfKm) return null
		return {
			strip: false,
			track: PLATE_CURVES.through({
				points: [0, 0.35, 0.7, 1].map((share) =>
					DISTRIBUTED_BODIES.offset({
						track,
						km: at * track.lengthKm + share ** 1.5 * slant,
						offKm: side * (1.5 * reachKm - share * lengthKm),
					}),
				),
				smoothKm: 240,
			}),
			halfKm: I.taper.map((share) => share * half),
		}
	}).filter((inlet) => inlet !== null)
}

function range(params: Omit<Range, "strip">): Range {
	return { strip: false, ...params }
}

function main({
	rng,
	weight,
	sizeKm,
	seas,
	front,
	docked,
}: DrawMainParams): Continent {
	const draw = drawer(rng)
	const T = C.terrane
	const half = wide(sizeKm)
	const stray = (at: readonly Spot[], by: number) =>
		at.map(
			([along, depth]): Spot => [
				along + by * (2 * rng() - 1),
				depth + by * (2 * rng() - 1),
			],
		)
	const line = (at: readonly Spot[]) => through({ front, sizeKm, at })
	const lobe = line(stray(C.lobe.at, 0.04))
	const strands: Strand[] = [
		{ strip: false, track: line(C.trunk.at), halfKm: half(C.trunk.half) },
		{ strip: false, track: lobe, halfKm: half(C.lobe.half) },
	]
	const scale = Math.min(1, sizeKm / G.fullKm)
	const own: Continent = {
		role: "main",
		weight,
		sizeKm,
		front,
		strands,
		cuts: [],
		inlets: seas ? [] : inlets({ rng, strands, sizeKm }),
		spots: DISTRIBUTED_BODIES.spotsOf(strands),
		ranges: [
			range({
				coastal: true,
				track: PLATE_CURVES.through({
					points: Array.from({ length: 9 }, (_, i) =>
						ashore({
							front,
							at: 0.01 + (0.98 * i) / 8,
							depthKm: scale * draw(G.coastal.depthKm),
						}),
					),
					smoothKm: 900,
				}),
				halfKm: G.coastal.half.map(
					(share) => scale * share * draw(G.coastal.halfKm),
				),
				topKm: G.coastal.half.map(() => draw(G.coastal.topKm)),
			}),
			range({
				coastal: false,
				track: PLATE_CURVES.through({
					points: G.uplift.at.map((at) =>
						DISTRIBUTED_BODIES.offset({
							track: lobe,
							km: at * lobe.lengthKm,
							offKm: 0.03 * sizeKm * (2 * rng() - 1),
						}),
					),
					smoothKm: 0.1 * sizeKm,
				}),
				halfKm: half(G.uplift.half),
				topKm: [...G.uplift.topKm],
			}),
		],
		collision: null,
		stripKm: null,
		rift: null,
	}
	if (seas || !docked || sizeKm < T.fromSizeKm) return own
	const [root, tip] = stray([T.root, T.tip], 0.05)
	const suture = line([
		root,
		[
			0.5 * (root[0] + tip[0]) + T.bow * (2 * rng() - 1),
			0.5 * (root[1] + tip[1]) + T.bow * (2 * rng() - 1),
		],
		tip,
	])
	const over = front.flipped ? 1 : -1
	const ahead = suture.points[suture.points.length - 1]
	const outward = CHAINS.trace({
		rng,
		start: ahead,
		legs: [
			{ km: T.away.km, turn: -over * RAD * draw(T.away.deg) },
			(() => {
				const km = draw(T.round.km)
				return { km, turn: over * RAD * draw(T.round.deg) }
			})(),
		],
		waves: C.front.waves,
	})
	const behind = TRACKS.trace({
		start: back(suture.points[0]),
		lengthKm: draw(T.nearKm),
		bendAt: (km) => (over * 0.35 * km) / 1000,
	})
	const whole = PLATE_CURVES.through({
		points: [
			...reversed(behind).points,
			...suture.points.slice(1),
			...outward.points.slice(1),
		].map(({ at }) => at),
		smoothKm: 700,
	})
	const block: Strand = {
		strip: false,
		track: PLATE_CURVES.through({
			points: Array.from({ length: 7 }, (_, i) =>
				DISTRIBUTED_BODIES.offset({
					track: suture,
					km: (suture.lengthKm * i) / 6,
					offKm: over * T.over * sizeKm,
				}),
			),
			smoothKm: 0.1 * sizeKm,
		}),
		halfKm: half(T.block),
	}
	const hanging = (shape: typeof T.hanging | typeof T.finger) =>
		ray({
			rng,
			track: block.track,
			sizeKm,
			shape: {
				...shape,
				deg: [over * shape.deg[0], over * shape.deg[1]],
			},
		})
	const bridgeFrom = TRACKS.at({
		track: lobe,
		km: lobe.lengthKm * draw(T.bridge.from),
	}).at
	const bridgeTo = TRACKS.at({
		track: suture,
		km: suture.lengthKm * T.bridge.to,
	}).at
	const terrane: Strand[] = [
		block,
		hanging(T.hanging),
		hanging(T.finger),
		{
			strip: false,
			track: PLATE_CURVES.through({
				points: [bridgeFrom, bridgeTo],
				smoothKm: 0,
			}),
			halfKm: half([T.bridge.half, T.bridge.half]),
		},
	]
	strands.push(...terrane)
	return {
		...own,
		spots: DISTRIBUTED_BODIES.spotsOf(strands),
		inlets: inlets({ rng, strands, sizeKm }),
		cuts: [
			{
				strip: false,
				track: line(T.seaway.at),
				halfKm: half(T.seaway.half),
			},
		],
		collision: over < 0 ? reversed(whole) : whole,
	}
}

function backarc({
	rng,
	weight,
	sizeKm,
	seas,
	front,
}: DrawFrontedParams): Continent {
	const draw = drawer(rng)
	const A = C.backarc
	const half = wide(sizeKm)
	const backKm = seas ? 0 : Math.min(draw(A.backKm), A.backShare * sizeKm)
	const points = A.at.map(([along, depth, share]) =>
		place({ front, at: along, depthKm: depth * sizeKm + share * backKm }),
	)
	const strands: Strand[] = [
		{
			strip: false,
			track: PLATE_CURVES.through({ points, smoothKm: 0.16 * sizeKm }),
			halfKm: half(A.half),
		},
		...A.lobes.map(
			(lobe): Strand => ({
				strip: false,
				track: PLATE_CURVES.through({
					points: lobe.at.map(([along, depth], i) =>
						place({
							front,
							at: along + i * A.stray * (2 * rng() - 1),
							depthKm:
								(depth + i * A.stray * (2 * rng() - 1)) * sizeKm +
								(along > A.joined ? 1 : 0.6) * backKm,
						}),
					),
					smoothKm: 0.1 * sizeKm,
				}),
				halfKm: half(lobe.half),
			}),
		),
	]
	const scale = Math.min(1, sizeKm / G.fullKm)
	const kmAt = (at: number) =>
		front.fromKm + (front.flipped ? 1 - at : at) * front.lengthKm
	const strip = [kmAt(A.joined), kmAt(A.channelPast)].sort((a, b) => a - b)
	return {
		role: "backarc",
		weight,
		sizeKm,
		front,
		strands,
		inlets: seas ? [] : inlets({ rng, strands, sizeKm }),
		cuts: seas
			? []
			: [
					{
						strip: false,
						track: PLATE_CURVES.through({
							points: [A.channelFrom, 0.6, 0.85, 1.05, A.channelPast].map(
								(at, i) =>
									place({
										front,
										at,
										depthKm: (i === 0 ? 0.42 : 0.52) * backKm,
									}),
							),
							smoothKm: 600,
						}),
						halfKm: [0.12, 0.42, 0.46, 0.46, 0.5].map((share) =>
							Math.max(C.leastHalfKm, share * backKm),
						),
					},
					...A.bays.map(
						(bay): Strand => ({
							strip: false,
							track: PLATE_CURVES.through({
								points: bay.at.map(([along, depth]) =>
									place({
										front,
										at: along + 0.5 * A.stray * (2 * rng() - 1),
										depthKm: depth * sizeKm + backKm,
									}),
								),
								smoothKm: 0.08 * sizeKm,
							}),
							halfKm: half(bay.half),
						}),
					),
				],
		spots: DISTRIBUTED_BODIES.spotsOf(strands),
		ranges: [
			range({
				coastal: true,
				track: PLATE_CURVES.through({
					points: G.joined.at.map((at) =>
						ashore({
							front,
							at: at * (seas ? 1 : A.joined),
							depthKm: scale * G.joined.depthKm,
						}),
					),
					smoothKm: 500,
				}),
				halfKm: G.joined.halfKm.map((km) => scale * km),
				topKm: [...G.joined.topKm],
			}),
			range({
				coastal: false,
				track: PLATE_CURVES.through({
					points: G.inner.at.map((at) =>
						place({
							front,
							at,
							depthKm: 0.22 * sizeKm + backKm,
						}),
					),
					smoothKm: 0.1 * sizeKm,
				}),
				halfKm: half(G.inner.half),
				topKm: [...G.inner.topKm],
			}),
		],
		collision: null,
		stripKm: seas ? null : [strip[0], strip[1]],
		rift: null,
	}
}

function rifted({ rng, weight, sizeKm, seas }: DrawParams): Continent {
	const draw = drawer(rng)
	const R = C.rifted
	const half = wide(sizeKm)
	const at = SWELLS.randomPoint(rng)
	const root: Walker = {
		at,
		along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
	}
	const rift = CHAINS.trace({
		rng,
		start: root,
		legs: [{ km: R.ridgeKm, turn: 0 }],
		waves: R.bends,
	})
	const behind = WALKS.stride({ ...back(root), km: R.head.back * sizeKm })
	const across = VEC3.cross({ a: behind.at, b: behind.along })
	const bow = 0.3 * (2 * rng() - 1)
	const lengthKm = R.head.length * sizeKm
	const head = TRACKS.trace({
		start: back(
			WALKS.stride({ at: behind.at, along: across, km: 0.5 * lengthKm }),
		),
		lengthKm,
		bendAt: (km) => bow * (km / lengthKm - 0.5),
	})
	const first = rng() < 0.5 ? 1 : -1
	const strands: Strand[] = [
		{ strip: false, track: head, halfKm: half(R.head.half) },
		...R.prongs.map((prong, i): Strand => {
			const reachKm = draw(prong.length) * sizeKm
			return {
				strip: false,
				track: PLATE_CURVES.through({
					points: [
						TRACKS.at({
							track: head,
							km: lengthKm * (0.5 + (i ? -1 : 1) * first * R.head.prongAt),
						}).at,
						...prong.offs.map((off, k) =>
							DISTRIBUTED_BODIES.offset({
								track: rift,
								km: (reachKm * k) / (prong.offs.length - 1),
								offKm:
									(i ? -1 : 1) *
									first *
									sizeKm *
									(off + 0.03 * (2 * rng() - 1)),
							}),
						),
					],
					smoothKm: 0.16 * sizeKm,
				}),
				halfKm: half(prong.half),
			}
		}),
		ray({
			rng,
			track: head,
			sizeKm,
			shape: R.spur,
		}),
	]
	const gulfFrom = WALKS.stride({ ...back(root), km: -R.gulf.from * sizeKm })
	return {
		role: "rifted",
		weight,
		sizeKm,
		front: null,
		strands,
		inlets: seas ? [] : inlets({ rng, strands, sizeKm }),
		cuts: seas
			? []
			: [
					{
						strip: false,
						track: PLATE_CURVES.through({
							points: [
								gulfFrom.at,
								...Array.from(
									{ length: 9 },
									(_, i) =>
										TRACKS.at({
											track: rift,
											km: (R.gulf.to * sizeKm * i) / 8,
										}).at,
								),
							],
							smoothKm: 300,
						}),
						halfKm: R.gulf.half.map((share) => Math.max(45, share * sizeKm)),
					},
				],
		spots: DISTRIBUTED_BODIES.spotsOf(strands),
		ranges: strands.slice(1, 1 + G.shoulders.length).map(({ track }, i) =>
			range({
				coastal: false,
				track,
				halfKm: half(G.shoulders[i].half),
				topKm: [...G.shoulders[i].topKm],
			}),
		),
		collision: null,
		stripKm: null,
		rift: seas ? null : rift,
	}
}

export const SHAPES = { main, backarc, rifted, back }
