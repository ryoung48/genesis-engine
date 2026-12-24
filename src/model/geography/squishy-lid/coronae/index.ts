import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	BearingParams,
	ClearLandParams,
	Corona,
	PlanLargeCoronaeParams,
	PlanSmallCoronaeParams,
	RaiseCoronaeParams,
	SeatParams,
} from "@/model/geography/squishy-lid/coronae/types"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const C = SQUISHY_CONFIG.coronae
const LARGE_SALT = 0x5b21
const SMALL_SALT = 0x5b22
const WOBBLE_SALT = 0x5b23
const GRAIN_SALT = 0x5b24
const RAD = Math.PI / 180
const TAU = 2 * Math.PI

function seat({
	rng,
	nearest,
	at,
	radiusKm,
	rimVents,
	key,
}: SeatParams): Corona {
	const east = VEC3.unit(
		VEC3.cross({ a: Math.abs(at[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], b: at }),
	)
	const openAt = TAU * rng()
	const openHalf = RAD * MATH.within({ range: C.openDeg, at: rng() })
	const count = Math.round(MATH.within({ range: rimVents, at: rng() }))
	const islet =
		radiusKm < C.islet.minRadiusKm
			? null
			: {
					at: WALKS.move({
						from: at,
						bearing: TAU * rng(),
						km: radiusKm * MATH.within({ range: C.islet.at, at: rng() }),
					}),
					radiusKm: C.islet.sizeShare * radiusKm,
				}
	return {
		at,
		east,
		north: VEC3.cross({ a: at, b: east }),
		region: nearest(at),
		radiusKm,
		openAt,
		openHalf,
		vents: Array.from(
			{ length: count },
			(_, i) =>
				openAt +
				openHalf +
				((TAU - 2 * openHalf) * (i + 0.2 + 0.6 * rng())) / count,
		),
		islet,
		key,
	}
}

function planLarge({
	mesh,
	seed,
	inlandKm,
	bandKm,
}: PlanLargeCoronaeParams): Corona[] {
	const rng = RNG.makeRng((seed ^ LARGE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const coronae: Corona[] = []
	for (const kind of [C.great, C.middle]) {
		const wanted = Math.round(MATH.within({ range: kind.count, at: rng() }))
		for (let n = 0; n < wanted; n++) {
			let best = -Infinity
			let at: Vec3 | null = null
			for (let i = 0; i < kind.candidates; i++) {
				const candidate = SWELLS.randomPoint(rng)
				const region = nearest(candidate)
				const room = coronae.reduce(
					(least, corona) =>
						Math.min(
							least,
							SWELLS.apartKm({ a: candidate, b: corona.at }) -
								1.5 * corona.radiusKm,
						),
					Math.min(-inlandKm[region] - kind.shoreKm, -bandKm[region]),
				)
				if (room <= best) continue
				best = room
				at = candidate
			}
			const radiusKm = Math.min(
				best / 1.15,
				MATH.within({
					range: [0.75 * kind.radiusKm[1], kind.radiusKm[1]],
					at: rng(),
				}),
			)
			if (!at || radiusKm < kind.radiusKm[0]) continue
			coronae.push(
				seat({
					rng,
					nearest,
					at,
					radiusKm,
					rimVents: kind.rimVents,
					key: coronae.length + 1,
				}),
			)
		}
	}
	return coronae
}

function planSmall({
	mesh,
	seed,
	inlandKm,
	bandKm,
	coronae: placed,
}: PlanSmallCoronaeParams): Corona[] {
	const rng = RNG.makeRng((seed ^ SMALL_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const smallest = Math.max(
		C.small.radiusKm[0],
		C.small.minMeshEdges * DISCS.meshEdgeKm(mesh.numRegions),
	)
	const largest = Math.max(smallest, C.small.radiusKm[1])
	const wanted = Math.round(MATH.within({ range: C.small.count, at: rng() }))
	const coronae = placed.slice()
	for (
		let i = 0;
		i < C.small.tries && coronae.length < placed.length + wanted;
		i++
	) {
		const at = SWELLS.randomPoint(rng)
		const radiusKm = MATH.within({ range: [smallest, largest], at: rng() })
		const region = nearest(at)
		if (
			inlandKm[region] < C.small.inlandKm[0] ||
			inlandKm[region] > C.small.inlandKm[1] ||
			bandKm[region] > -1.5 * radiusKm ||
			coronae.some(
				(other) =>
					SWELLS.apartKm({ a: at, b: other.at }) <
					1.5 * (radiusKm + other.radiusKm),
			)
		)
			continue
		coronae.push(
			seat({
				rng,
				nearest,
				at,
				radiusKm,
				rimVents: C.small.rimVents,
				key: 40 + coronae.length,
			}),
		)
	}
	return coronae
}

function clearLand({ mesh, coronae, inlandKm }: ClearLandParams): void {
	for (const { region, at, radiusKm } of coronae) {
		const clearKm = C.clear * radiusKm
		for (const { region: r } of DISCS.gather({
			mesh,
			region,
			reachKm: clearKm,
		})) {
			const km = SWELLS.apartKm({
				a: at,
				b: VEC3.at({ xyz: mesh.r_xyz, cell: r }),
			})
			inlandKm[r] = Math.min(inlandKm[r], km - clearKm)
		}
	}
}

function bearingOf({ corona, p }: BearingParams): number {
	return Math.atan2(
		VEC3.dot({ a: p, b: corona.north }),
		VEC3.dot({ a: p, b: corona.east }),
	)
}

function arcGap(angle: number): number {
	const turn = ((angle % TAU) + TAU) % TAU
	return Math.min(turn, TAU - turn)
}

function raise({
	mesh,
	seed,
	heightKm,
	coronae,
}: RaiseCoronaeParams): Uint8Array {
	const mark = new Uint8Array(mesh.numRegions)
	const wobble = DISCS.wobbles({ mesh, seed: (seed ^ WOBBLE_SALT) >>> 0 })
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const edgeKm = DISCS.meshEdgeKm(mesh.numRegions)
	for (const corona of coronae) {
		const { region, radiusKm, openAt, openHalf, vents, islet, key } = corona
		const great = radiusKm > C.crest.minRadiusKm
		const least = (C.minWidthEdges * edgeKm) / radiusKm
		const rimWidth = Math.max(C.rimWidth, least)
		const moatWidth = Math.max(C.moatWidth, least)
		const moatAt = Math.max(C.moatAt, 1 + 1.5 * rimWidth + moatWidth)
		const swellAt = Math.max(C.swellAt, moatAt + 2.2 * moatWidth)
		for (const { region: r, km } of DISCS.gather({
			mesh,
			region,
			reachKm: C.reach * radiusKm,
		})) {
			const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			const angle = bearingOf({ corona, p })
			const t =
				km / radiusKm + C.wobble * wobble({ region: r, km: radiusKm, key })
			const closed = MATH.smoothstep({
				edge0: 0.55 * openHalf,
				edge1: 1.15 * openHalf,
				x: arcGap(angle - openAt),
			})
			const along = grain({
				alongKm: angle / C.breakAlong,
				acrossKm: 0,
				longKm: 1,
				wideKm: 1,
				lane: key + 0.5,
			})
			const streak = grain({
				alongKm: angle / C.streakLong,
				acrossKm: t / C.streakWide,
				longKm: 1,
				wideKm: 1,
				lane: key,
			})
			const vented = vents.reduce(
				(most, vent) =>
					Math.max(
						most,
						DISCS.bump({ t: arcGap(angle - vent), at: 0, width: 0.16 }),
					),
				0,
			)
			const force = closed * (0.5 + 1.2 * along + 0.3 * streak) + 0.6 * vented
			const strength = MATH.clamp01(force)
			const lift = (topKm: number, weight: number) =>
				Math.max(0, topKm - heightKm[r]) * weight
			const dry = heightKm[r] > 0
			const rim = DISCS.bump({ t, at: 1, width: rimWidth })
			const crest = great
				? C.crest.topKm *
					MATH.ramp({ range: C.crest.from, x: force }) *
					DISCS.bump({ t, at: 1, width: Math.max(C.crest.width, least) })
				: 0
			const moat = DISCS.bump({ t, at: moatAt, width: moatWidth })
			const swell = DISCS.bump({ t, at: swellAt, width: C.swellWidth })
			let add = 0
			if (dry)
				add =
					closed * (C.rimLandKm * (0.4 + strength) * rim - C.moatLandKm * moat)
			else
				add =
					lift(
						MATH.within({ range: C.rimTopKm, at: strength }) + crest,
						rim * Math.min(1, 0.25 + closed + vented),
					) +
					lift(
						MATH.within({
							range: C.swellTopKm,
							at: MATH.clamp01(closed * (0.45 + 0.9 * streak + 0.4 * along)),
						}),
						swell,
					) -
					C.moatKm * closed * (0.65 + 0.35 * Math.max(-1, along)) * moat
			if (islet) {
				const off =
					SWELLS.apartKm({ a: p, b: islet.at }) / islet.radiusKm +
					0.5 * wobble({ region: r, km: islet.radiusKm, key: key + 0.7 })
				if (off < 2.6)
					add = Math.max(
						add,
						lift(C.islet.topKm - 0.75 * off, MATH.clamp01(2.6 - off)),
					)
			}
			heightKm[r] += add
			if (t < 1 + rimWidth) mark[r] = 1
		}
	}
	return mark
}

export const LARGE_CORONAE = { planLarge, planSmall, clearLand, raise }
