import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { StrideParams, Walker } from "@/model/geography/lid/walks/types"
import type {
	CarveCracksParams,
	CarvedCracks,
	CrackPoint,
	CrackSite,
	CutRiftParams,
	GrowForkParams,
	InlandShareParams,
	PlanCracksParams,
	RiftRoute,
	SeedValleysParams,
	ShieldGapParams,
	TraceRiftParams,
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
	leadKm,
	depth,
	spacingKm,
}: GrowForkParams): void {
	const { rng, ground, regionAt, points, wander } = site
	const lane = 1000 * rng()
	const steps = Math.round(lengthKm / C.stepKm)
	let walker = start
	let forkKm = MATH.within({ range: spacingKm, at: rng() })
	let side = rng() < 0.5 ? -1 : 1
	for (let i = 0; i <= steps; i++) {
		const km = i * C.stepKm
		if (
			km > leadKm + 2 * C.stepKm &&
			ground.plannedKm[regionAt(walker.at)] <= 0
		)
			return
		if (
			kind === "rift" &&
			ground.bulges.some((bulge) => shieldGapKm({ bulge, at: walker.at }) < 0)
		)
			return
		const floor = floorKm + Math.max(0, km - leadKm) * C.climbPerKm
		points.push({
			...walker,
			kind,
			halfKm: halfKm * (1 - 0.5 * (km / lengthKm)),
			floorKm: floor,
		})
		if (depth > 0 && km > leadKm + forkKm) {
			forkKm = km - leadKm + MATH.within({ range: spacingKm, at: rng() })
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
					leadKm: 0,
					depth: depth - 1,
					spacingKm,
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

function behind({ at, along, km }: StrideParams): Walker {
	const back = WALKS.stride({
		at,
		along: [-along[0], -along[1], -along[2]],
		km,
	})
	return {
		at: back.at,
		along: [-back.along[0], -back.along[1], -back.along[2]],
	}
}

function sum(values: number[]): number {
	return values.reduce((total, value) => total + value, 0)
}

function routeRift({ site, bulge }: CutRiftParams): RiftRoute {
	const { rng, shore, ground, regionAt } = site
	const R = C.rift
	const inlandAt = (at: Vec3) => ground.plannedKm[regionAt(at)]
	const near = shore.filter((at) => {
		const km = SWELLS.apartKm({ a: at, b: bulge.at })
		return km > 1.15 * bulge.reachKm && km < R.farthestShoreKm
	})
	const draw = (): RiftRoute => {
		const start = near.length
			? near[Math.floor(rng() * near.length)]
			: WALKS.move({
					from: bulge.at,
					bearing: 2 * Math.PI * rng(),
					km: R.dryStart * bulge.reachKm,
				})
		const pole = VEC3.unit(VEC3.cross({ a: bulge.at, b: start }))
		const side = rng() < 0.5 ? -1 : 1
		const gate = WALKS.stride({
			at: bulge.at,
			along: [side * pole[0], side * pole[1], side * pole[2]],
			km: bulge.reachKm * MATH.within({ range: R.pass, at: rng() }),
		}).at
		const walker = { at: start, along: WALKS.toward({ from: start, to: gate }) }
		const gapKm = Math.min(
			R.clearKm,
			...R.checkAt.map((fraction) =>
				shieldGapKm({
					bulge,
					at: VEC3.slerp({ from: start, to: gate, fraction }),
				}),
			),
		)
		const landKm = sum(
			R.seaAtKm.map((km) =>
				Math.max(0, inlandAt(behind({ ...walker, km }).at) + R.seaSlope * km),
			),
		)
		const coastKm = sum(
			R.inlandAtKm.map((km) =>
				Math.max(
					0,
					R.inlandSlope * km - inlandAt(WALKS.stride({ ...walker, km }).at),
				),
			),
		)
		return {
			walker,
			gate,
			opens: landKm === 0,
			score:
				2 * gapKm -
				SWELLS.apartKm({ a: start, b: gate }) -
				R.seaWeight * landKm -
				R.inlandWeight * coastKm,
		}
	}
	return Array.from({ length: R.tries }, draw).reduce((best, route) =>
		route.score > best.score ? route : best,
	)
}

function traceRift({ site, bulge, route }: TraceRiftParams): Walker[] {
	const { rng, ground, regionAt, wander } = site
	const R = C.rift
	const { gate, opens } = route
	const gateKm = SWELLS.apartKm({ a: route.walker.at, b: gate })
	const lengthKm = MATH.clamp({
		value: gateKm + bulge.reachKm * MATH.within({ range: R.beyond, at: rng() }),
		lo: R.lengthKm[0],
		hi: R.lengthKm[1],
	})
	const lane = 1000 * rng()
	const inlandAt = (at: Vec3) => ground.plannedKm[regionAt(at)]
	const path: Walker[] = []
	let heading = route.walker
	for (let km = 0; km <= lengthKm; km += C.stepKm) {
		if ((!opens || km > R.mouthKm) && inlandAt(heading.at) <= 0) break
		if (shieldGapKm({ bulge, at: heading.at }) < 0) break
		const angle =
			R.bendDeg *
			RAD *
			MATH.smoothstep({ edge0: 0, edge1: R.mouthKm, x: km }) *
			wander((km * C.wanderKm) / R.bendKm, lane)
		const walker = turned({ ...heading, angle })
		path.push(walker)
		const next = turned({
			...WALKS.stride({ ...walker, km: C.stepKm }),
			angle: -angle,
		})
		const pull = WALKS.toward({ from: next.at, to: gate })
		heading =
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
	while (path.length > 1 && inlandAt(path[path.length - 1].at) < R.endInlandKm)
		path.pop()
	return path
}

function inlandShare({ site, path }: InlandShareParams): number {
	const { ground, regionAt } = site
	return (
		path.filter(({ at }) => ground.plannedKm[regionAt(at)] > C.rift.endInlandKm)
			.length / Math.max(path.length, C.rift.lengthKm[0] / C.stepKm)
	)
}

function cutRift({ site, bulge }: CutRiftParams): void {
	const { rng, points, wander } = site
	const R = C.rift
	const route = routeRift({ site, bulge })
	const path = Array.from({ length: R.traces }, () =>
		traceRift({ site, bulge, route }),
	).reduce((best, trace) =>
		inlandShare({ site, path: trace }) > inlandShare({ site, path: best })
			? trace
			: best,
	)
	const lengthKm = path.length * C.stepKm
	if (lengthKm < R.lengthKm[0] / 2) return
	const lane = 1000 * rng()
	const swellLane = 1000 * rng()
	const halfAt = (km: number) =>
		MATH.within({ range: R.halfKm, at: km / lengthKm }) *
			(1 + R.swell * wander((km * C.wanderKm) / R.swellKm, swellLane)) +
		(route.opens
			? R.mouthHalfKm *
				Math.exp(-km / R.mouthKm) *
				(1 + R.fray * wander((km * C.wanderKm) / R.frayKm, lane))
			: 0)
	const floors = route.opens ? R.floorKm : R.dryFloorKm
	if (route.opens)
		for (let km = C.stepKm; km <= R.leadKm; km += C.stepKm)
			points.push({
				...behind({ ...path[0], km }),
				kind: "rift",
				halfKm: halfAt(0),
				floorKm: floors[0],
			})
	let forkKm = R.firstForkKm
	path.forEach((walker, i) => {
		const km = i * C.stepKm
		const t = km / lengthKm
		const floorKm = MATH.within({ range: floors, at: t })
		points.push({ ...walker, kind: "rift", halfKm: halfAt(km), floorKm })
		if (km <= forkKm) return
		forkKm =
			km +
			MATH.within({ range: R.spacingKm, at: rng() }) *
				(1 - R.crowd * Math.abs(2 * t - 1))
		const turn = rng() < 0.5 ? -1 : 1
		growFork({
			site,
			start: turned({
				...walker,
				angle: turn * RAD * MATH.within({ range: R.turnDeg, at: rng() }),
			}),
			kind: "rift",
			lengthKm: MATH.within({ range: R.branchKm, at: rng() ** 1.6 }),
			halfKm: R.halfKm[1],
			floorKm,
			leadKm: 0,
			depth: 1,
			spacingKm: R.splitKm,
		})
	})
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

function openRoot(site: CrackSite): Walker | null {
	const { rng, ground, regionAt, shore } = site
	for (let i = 0; i < C.creek.tries; i++) {
		const root = uphill({
			site,
			from: shore[Math.floor(rng() * shore.length)],
			field: ground.plannedKm,
		})
		const sea = behind({ ...root, km: C.creek.seaAtKm }).at
		if (ground.plannedKm[regionAt(sea)] < -0.4 * C.creek.seaAtKm) return root
	}
	return null
}

function seedValleys({ site, landCoverage }: SeedValleysParams): void {
	const { rng, ground, regionAt, shore } = site
	const { uplandEdge, plannedKm: inlandKm } = ground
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
				leadKm: 0,
				depth: C.fork.depth,
				spacingKm: C.fork.spacingKm,
			})
			grown++
			if (grown >= wanted) break
		}
	}
	const creeks = Math.min(
		shore.length,
		Math.round(C.creek.perShare * Math.min(landCoverage, 1 - landCoverage)),
	)
	for (let i = 0; i < creeks; i++) {
		const root = openRoot(site)
		if (!root) continue
		growFork({
			site,
			start: behind({ ...root, km: C.creek.leadKm }),
			kind: "valley",
			lengthKm:
				C.creek.leadKm + MATH.within({ range: C.creek.lengthKm, at: rng() }),
			halfKm: C.creek.halfKm,
			floorKm: C.creek.rootKm,
			leadKm: C.creek.leadKm,
			depth: 1,
			spacingKm: C.fork.spacingKm,
		})
	}
}

function plan({
	mesh,
	seed,
	landCoverage,
	ground,
}: PlanCracksParams): CrackPoint[] {
	const rng = RNG.makeRng((seed ^ CRACK_SALT) >>> 0)
	const bend = new SimplexNoise((seed ^ WANDER_SALT) >>> 0)
	const { plannedKm: inlandKm, bulges } = ground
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
	const touched = new Uint8Array(n)
	const marks: CarvedCracks = {
		touched,
		rift: new Uint8Array(n),
		valley: new Uint8Array(n),
	}
	for (const { at, halfKm, floorKm, kind } of cracks) {
		const half = Math.max(halfKm, C.minHalfEdges * edgeKm)
		const region = nearest(at)
		cut[region] = 1
		floor[region] = touched[region] ? Math.min(floor[region], floorKm) : floorKm
		touched[region] = 1
		marks[kind][region] = 1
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
			touched[r] = 1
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
