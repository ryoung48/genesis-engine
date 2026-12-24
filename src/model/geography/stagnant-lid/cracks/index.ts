import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Walker } from "@/model/geography/lid/walks/types"
import type {
	CarveCracksParams,
	CarvedCracks,
	CrackPoint,
	CrackSite,
	CutRiftParams,
	GrowForkParams,
	PlanCracksParams,
	RiftRoute,
	SeedValleysParams,
	ShieldGapParams,
	TurnedParams,
	UphillParams,
	WindParams,
} from "@/model/geography/stagnant-lid/cracks/types"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const C = STAGNANT_CONFIG.cracks
const CRACK_SALT = 0x4c21
const WANDER_SALT = 0x4c22
const RAD = Math.PI / 180
const BEARINGS = 12

function turned({ at, along, angle }: TurnedParams): Walker {
	return { at, along: VEC3.rotateAbout({ p: along, axis: at, angle }) }
}

function wind({ walker, bend }: WindParams): Walker {
	const angle = ((C.wanderDeg * RAD * C.stepKm) / C.wanderKm) * bend
	return WALKS.stride({ ...turned({ ...walker, angle }), km: C.stepKm })
}

function growFork({
	site,
	start,
	kind,
	lengthKm,
	halfKm,
	floorKm,
	depth,
}: GrowForkParams): void {
	const { rng, ground, regionAt, points, wander } = site
	const lane = 1000 * rng()
	const steps = Math.round(lengthKm / C.stepKm)
	let walker = start
	let forkKm = MATH.within({ range: C.fork.spacingKm, at: rng() })
	let side = rng() < 0.5 ? -1 : 1
	for (let i = 0; i <= steps; i++) {
		const km = i * C.stepKm
		if (i > 2 && ground.inlandKm[regionAt(walker.at)] <= 0) return
		const floor = floorKm + km * C.climbPerKm
		points.push({
			...walker,
			kind,
			halfKm: halfKm * (1 - 0.5 * (km / lengthKm)),
			floorKm: floor,
		})
		if (depth > 0 && km > forkKm) {
			forkKm = km + MATH.within({ range: C.fork.spacingKm, at: rng() })
			side = -side
			const left =
				(lengthKm - km) * MATH.within({ range: C.fork.shrink, at: rng() })
			if (left > C.fork.leastKm)
				growFork({
					site,
					start: turned({
						...walker,
						angle:
							side * RAD * MATH.within({ range: C.fork.turnDeg, at: rng() }),
					}),
					kind,
					lengthKm: left,
					halfKm: 0.8 * halfKm,
					floorKm: floor,
					depth: depth - 1,
				})
		}
		walker = wind({ walker, bend: wander(km, lane) })
	}
}

function shieldGapKm({ bulge, at }: ShieldGapParams): number {
	return bulge.shields.reduce(
		(least, shield) =>
			Math.min(
				least,
				SWELLS.apartKm({ a: at, b: shield.at }) -
					C.rift.keepOut * shield.radiusKm,
			),
		Infinity,
	)
}

function routeRift({ site, bulge }: CutRiftParams): RiftRoute {
	const { rng, shore } = site
	const R = C.rift
	const near = shore.filter((at) => {
		const km = SWELLS.apartKm({ a: at, b: bulge.at })
		return km > 1.15 * bulge.reachKm && km < R.farthestShoreKm
	})
	const dry = () =>
		WALKS.move({
			from: bulge.at,
			bearing: 2 * Math.PI * rng(),
			km: R.dryStart * bulge.reachKm,
		})
	const draw = (): RiftRoute => {
		const start = near.length ? near[Math.floor(rng() * near.length)] : dry()
		const pole = VEC3.unit(VEC3.cross({ a: bulge.at, b: start }))
		const side = rng() < 0.5 ? -1 : 1
		const gate = WALKS.stride({
			at: bulge.at,
			along: [side * pole[0], side * pole[1], side * pole[2]],
			km: bulge.reachKm * MATH.within({ range: R.pass, at: rng() }),
		}).at
		const gapKm = Math.min(
			...R.checkAt.map((fraction) =>
				shieldGapKm({
					bulge,
					at: VEC3.slerp({ from: start, to: gate, fraction }),
				}),
			),
		)
		return {
			start,
			gate,
			score: 2 * gapKm - SWELLS.apartKm({ a: start, b: gate }),
		}
	}
	return Array.from({ length: R.tries }, draw).reduce((best, route) =>
		route.score > best.score ? route : best,
	)
}

function cutRift({ site, bulge }: CutRiftParams): void {
	const { rng, ground, regionAt, points, wander } = site
	const R = C.rift
	const { start, gate } = routeRift({ site, bulge })
	const heading = WALKS.toward({ from: start, to: gate })
	const gateKm = SWELLS.apartKm({ a: start, b: gate })
	const lengthKm = MATH.clamp({
		value: gateKm + bulge.reachKm * MATH.within({ range: R.beyond, at: rng() }),
		lo: R.lengthKm[0],
		hi: R.lengthKm[1],
	})
	const lane = 1000 * rng()
	let walker: Walker = { at: start, along: heading }
	let forkKm = 0.4 * MATH.within({ range: R.spacingKm, at: rng() })
	let turn = rng() < 0.5 ? -1 : 1
	for (let km = 0; km <= lengthKm; km += C.stepKm) {
		if (km > R.mouthKm && ground.inlandKm[regionAt(walker.at)] <= 0) return
		if (shieldGapKm({ bulge, at: walker.at }) < 0) return
		const t = km / lengthKm
		const floorKm = MATH.within({ range: R.floorKm, at: t })
		points.push({
			...walker,
			kind: "rift",
			halfKm:
				MATH.within({ range: R.halfKm, at: t }) *
				(1 + R.mouthGain * Math.exp(-((km / R.mouthKm) ** 2))),
			floorKm,
		})
		if (km > forkKm) {
			forkKm = km + MATH.within({ range: R.spacingKm, at: rng() })
			turn = -turn
			growFork({
				site,
				start: turned({
					...walker,
					angle: turn * RAD * MATH.within({ range: R.turnDeg, at: rng() }),
				}),
				kind: "rift",
				lengthKm:
					MATH.within({ range: R.branchKm, at: rng() ** 1.6 }) * (1 - 0.4 * t),
				halfKm: R.halfKm[1],
				floorKm,
				depth: 1,
			})
		}
		const next = wind({ walker, bend: wander(km, lane) })
		const pull = WALKS.toward({ from: next.at, to: gate })
		walker =
			km < gateKm - bulge.reachKm * 0.3
				? {
						at: next.at,
						along: VEC3.unit([
							next.along[0] + C.steer * pull[0],
							next.along[1] + C.steer * pull[1],
							next.along[2] + C.steer * pull[2],
						]),
					}
				: next
	}
}

function uphill({ site, from, field }: UphillParams): Walker {
	let best = -Infinity
	let to = from
	for (let i = 0; i < BEARINGS; i++) {
		const at = WALKS.move({
			from,
			bearing: (2 * Math.PI * i) / BEARINGS,
			km: C.valley.sightKm,
		})
		const value = field[site.regionAt(at)]
		if (value <= best) continue
		best = value
		to = at
	}
	return { at: from, along: WALKS.toward({ from, to }) }
}

function seedValleys({ site, landCoverage }: SeedValleysParams): void {
	const { rng, ground, regionAt, shore } = site
	const { uplandEdge, inlandKm } = ground
	const wanted = Math.round(
		C.valley.trees * Math.min(1, 10 * landCoverage) +
			C.valley.treesPerShare * landCoverage,
	)
	const onEdge = (at: Vec3) => {
		const region = regionAt(at)
		return (
			inlandKm[region] > C.valley.inlandKm &&
			Math.abs(uplandEdge[region]) < C.valley.edge
		)
	}
	let grown = 0
	for (let i = 0; i < C.valley.tries && grown < wanted; i++) {
		const centre = SWELLS.randomPoint(rng)
		if (!onEdge(centre)) continue
		const size = Math.round(
			MATH.within({ range: C.valley.clusterSize, at: rng() }),
		)
		for (let k = 0; k < C.valley.triesPerTree * size; k++) {
			const at =
				k === 0
					? centre
					: WALKS.move({
							from: centre,
							bearing: 2 * Math.PI * rng(),
							km: C.valley.clusterKm * rng(),
						})
			if (!onEdge(at)) continue
			growFork({
				site,
				start: uphill({ site, from: at, field: uplandEdge }),
				kind: "valley",
				lengthKm: MATH.within({ range: C.valley.lengthKm, at: rng() }),
				halfKm: C.valley.halfKm,
				floorKm: C.valley.rootKm,
				depth: C.fork.depth,
			})
			grown++
			if (grown >= wanted) break
		}
	}
	const creeks = Math.min(
		shore.length,
		Math.round(C.creek.perShare * Math.min(landCoverage, 1 - landCoverage)),
	)
	for (let i = 0; i < creeks; i++)
		growFork({
			site,
			start: uphill({
				site,
				from: shore[Math.floor(rng() * shore.length)],
				field: inlandKm,
			}),
			kind: "valley",
			lengthKm: MATH.within({ range: C.creek.lengthKm, at: rng() }),
			halfKm: C.creek.halfKm,
			floorKm: C.creek.rootKm,
			depth: 1,
		})
}

function plan({
	mesh,
	seed,
	landCoverage,
	ground,
}: PlanCracksParams): CrackPoint[] {
	const rng = RNG.makeRng((seed ^ CRACK_SALT) >>> 0)
	const bend = new SimplexNoise((seed ^ WANDER_SALT) >>> 0)
	const { inlandKm, bulges } = ground
	const edgeKm = DISCS.meshEdgeKm(mesh.numRegions)
	const shore: Vec3[] = []
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0 && inlandKm[r] < edgeKm && rng() < C.shoreShare)
			shore.push(VEC3.at({ xyz: mesh.r_xyz, cell: r }))
	const site: CrackSite = {
		rng,
		ground,
		regionAt: DISCS.nearest(mesh),
		shore,
		wander: (alongKm, lane) =>
			bend.noise3D(alongKm / C.wanderKm, lane, 0.5) +
			0.8 * bend.noise3D(alongKm / (0.3 * C.wanderKm), lane, 7.5),
		points: [],
	}
	for (const bulge of bulges.slice(0, C.rift.most)) cutRift({ site, bulge })
	seedValleys({ site, landCoverage })
	return site.points
}

function carve({ mesh, heightKm, cracks }: CarveCracksParams): CarvedCracks {
	const n = mesh.numRegions
	const nearest = DISCS.nearest(mesh)
	const edgeKm = DISCS.meshEdgeKm(n)
	const cut = new Float32Array(n)
	const floor = new Float32Array(n)
	const marks: CarvedCracks = {
		rift: new Uint8Array(n),
		valley: new Uint8Array(n),
	}
	for (const { at, halfKm, floorKm, kind } of cracks) {
		const half = Math.max(halfKm, C.minHalfEdges * edgeKm)
		const region = nearest(at)
		for (const { region: r } of DISCS.gather({
			mesh,
			region,
			reachKm: half + edgeKm,
		})) {
			const km = SWELLS.apartKm({
				a: at,
				b: VEC3.at({ xyz: mesh.r_xyz, cell: r }),
			})
			const share = 1 - MATH.smoothstep({ edge0: 0.55, edge1: 1, x: km / half })
			if (share <= 0) continue
			if (share > cut[r]) {
				cut[r] = share
				floor[r] = floorKm
			}
			if (share > 0.5) marks[kind][r] = 1
		}
	}
	for (let r = 0; r < n; r++)
		if (heightKm[r] > floor[r] && cut[r] > 0)
			heightKm[r] += (floor[r] - heightKm[r]) * cut[r]
	return marks
}

export const CRACKS = { plan, carve }
