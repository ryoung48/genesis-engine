import type {
	Basin,
	DrawPlaceParams,
	Impact,
	PlanBasinsParams,
	PlanCratersParams,
	StampedImpacts,
	StampImpactsParams,
	StampOneParams,
	VisitDiscParams,
} from "@/model/geography/young/impacts/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MESH } from "@/model/mesh"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const B = YOUNG_CONFIG.basins
const C = YOUNG_CONFIG.craters
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const BASIN_SALT = 0x72b1
const CRATER_SALT = 0x72b2
const WOBBLE_SALT = 0x72b3

function meshEdgeKm(numRegions: number): number {
	return Math.sqrt((8 * Math.PI) / (Math.sqrt(3) * numRegions)) * EARTH_KM
}

function drawPlace({ rng, nearest }: DrawPlaceParams): number {
	return nearest(360 * rng() - 180, (Math.asin(2 * rng() - 1) * 180) / Math.PI)
}

function apartKm({ a, b }: { a: Vec3; b: Vec3 }): number {
	return VEC3.greatCircleKm({ a, b, radiusKm: EARTH_KM })
}

function planBasins({ mesh, seed, inlandKm, belt }: PlanBasinsParams): Basin[] {
	const rng = RNG.makeRng((seed ^ BASIN_SALT) >>> 0)
	const nearest = MESH.buildRegionSpatialIndex(mesh).nearest
	const place = () => drawPlace({ rng, nearest })
	const at = (region: number) => VEC3.at({ xyz: mesh.r_xyz, cell: region })
	const toRiftKm = (p: Vec3) =>
		belt.points.reduce(
			(best, point) => Math.min(best, apartKm({ a: p, b: point.at })),
			Infinity,
		)
	const basins: Basin[] = []
	const add = ({
		region,
		diameterKm,
	}: {
		region: number
		diameterKm: number
	}) =>
		basins.push({
			at: at(region),
			region,
			diameterKm,
			sea: inlandKm[region] < 0,
			key: basins.length + 1,
		})
	let great = 0
	let bestScore = -Infinity
	for (let i = 0; i < B.candidates; i++) {
		const region = place()
		const score =
			Math.min(1, -inlandKm[region] / B.seawardKm) +
			Math.min(1, toRiftKm(at(region)) / B.riftGapKm)
		if (score > bestScore) {
			bestScore = score
			great = region
		}
	}
	add({
		region: great,
		diameterKm:
			B.greatDiameterKm[0] +
			(B.greatDiameterKm[1] - B.greatDiameterKm[0]) * rng(),
	})
	const count = B.count[0] + Math.floor((B.count[1] - B.count[0] + 1) * rng())
	for (let i = 0; i < B.candidates && basins.length <= count; i++) {
		const region = place()
		const diameterKm =
			B.diameterKm[0] + (B.diameterKm[1] - B.diameterKm[0]) * rng()
		const p = at(region)
		const clear = basins.every(
			(basin) =>
				apartKm({ a: p, b: basin.at }) >
				B.apron * 0.5 * (diameterKm + basin.diameterKm),
		)
		if (clear && toRiftKm(p) > 0.5 * diameterKm) add({ region, diameterKm })
	}
	return basins
}

function planCraters({
	mesh,
	seed,
	inlandKm,
	basins,
}: PlanCratersParams): Impact[] {
	const rng = RNG.makeRng((seed ^ CRATER_SALT) >>> 0)
	const nearest = MESH.buildRegionSpatialIndex(mesh).nearest
	const smallest = Math.max(
		C.diameterKm[0],
		C.minMeshEdges * meshEdgeKm(mesh.numRegions),
	)
	const largest = Math.max(smallest, C.diameterKm[1])
	const tail = (smallest / largest) ** C.sizeSlope
	const craters: Impact[] = []
	for (let key = 0; key < C.count; key++) {
		const region = drawPlace({ rng, nearest })
		const diameterKm = smallest * (1 - rng() * (1 - tail)) ** (-1 / C.sizeSlope)
		const freshness = rng()
		const keep = rng()
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: region })
		const flooded = basins.some(
			(basin) => apartKm({ a: p, b: basin.at }) < 0.5 * basin.diameterKm,
		)
		const lowland = flooded || inlandKm[region] < C.highlandFromKm
		if (lowland && keep > C.lowlandKeep) continue
		craters.push({ region, diameterKm, freshness, key })
	}
	return craters.sort((a, b) => a.freshness - b.freshness || a.key - b.key)
}

function visitDisc({ mesh, region, reachKm, visit }: VisitDiscParams): void {
	const { adjOffset, adjList, r_xyz } = mesh
	const centre = VEC3.at({ xyz: r_xyz, cell: region })
	const seen = new Set([region])
	const queue = [region]
	for (let head = 0; head < queue.length; head++) {
		const r = queue[head]
		const km = apartKm({ a: centre, b: VEC3.at({ xyz: r_xyz, cell: r }) })
		if (km > reachKm) continue
		visit({ region: r, km })
		for (let k = adjOffset[r]; k < adjOffset[r + 1]; k++) {
			const nb = adjList[k]
			if (seen.has(nb)) continue
			seen.add(nb)
			queue.push(nb)
		}
	}
}

function bump({ t, at, width }: { t: number; at: number; width: number }) {
	return Math.exp(-0.5 * ((t - at) / width) ** 2)
}

function stampCrater({
	mesh,
	heightKm,
	mark,
	impact,
	edgeKm,
	wobble,
}: StampOneParams<Impact>): void {
	const { region, diameterKm, freshness, key } = impact
	const radiusKm = 0.5 * diameterKm
	const cells: { region: number; km: number }[] = []
	let sum = 0
	let inside = 0
	visitDisc({
		mesh,
		region,
		reachKm: C.reach * radiusKm,
		visit: (cell) => {
			cells.push(cell)
			if (cell.km > radiusKm) return
			sum += heightKm[cell.region]
			inside++
		},
	})
	const ground = sum / Math.max(1, inside)
	const wear = 1 - C.wornShare * (1 - freshness)
	const depth = wear * C.depthKm * (diameterKm / C.depthAtKm) ** C.depthPower
	const rimWidth = Math.max(C.rimWidth, (0.45 * edgeKm) / radiusKm)
	for (const { region: r, km } of cells) {
		const t =
			km / radiusKm + C.wobble * wobble({ region: r, km: radiusKm, key })
		const bowl = 1 - MATH.smoothstep({ edge0: C.floorTo, edge1: 1, x: t })
		const broken = MATH.ramp({
			range: [-0.9 * (1.4 - wear), 0.25],
			x: wobble({ region: r, km: 1.6 * radiusKm, key: key + 0.5 }),
		})
		const rim = C.rimShare * depth * (0.35 + 0.65 * broken)
		heightKm[r] += (ground - heightKm[r]) * C.level * bowl - depth * bowl
		heightKm[r] += rim * bump({ t, at: 1, width: rimWidth })
		if (t > 1)
			heightKm[r] += rim * C.ejectaShare * (1 / t ** 3 - 1 / C.reach ** 3)
		if (diameterKm > C.ringFromKm)
			heightKm[r] +=
				C.peakShare * depth * broken * bump({ t, at: 0.5, width: rimWidth })
		else if (diameterKm > C.peakFromKm)
			heightKm[r] += C.peakShare * depth * bump({ t, at: 0, width: rimWidth })
		if (t < 1 + rimWidth) mark[r] = 1
	}
}

function stampBasin({
	mesh,
	heightKm,
	mark,
	impact,
	edgeKm,
	wobble,
}: StampOneParams<Basin>): void {
	const { region, diameterKm, sea, key } = impact
	const radiusKm = 0.5 * diameterKm
	const cells: { region: number; km: number }[] = []
	let sum = 0
	visitDisc({
		mesh,
		region,
		reachKm: B.apron * radiusKm,
		visit: (cell) => {
			cells.push(cell)
			sum += heightKm[cell.region]
		},
	})
	const floor = sea
		? -B.floorKm
		: sum / Math.max(1, cells.length) - B.landDropKm
	const width = Math.max(B.ringWidth, (0.55 * edgeKm) / radiusKm)
	for (const { region: r, km } of cells) {
		const t =
			km / radiusKm + B.wobble * wobble({ region: r, km: 0.45 * radiusKm, key })
		const fill = 1 - MATH.smoothstep({ edge0: 1, edge1: B.apron, x: t })
		heightKm[r] += (floor - heightKm[r]) * fill
		B.rings.forEach((ring, i) => {
			const broken = MATH.ramp({
				range: B.ringBreak,
				x: wobble({ region: r, km: 0.3 * radiusKm, key: key + 0.31 * (i + 1) }),
			})
			heightKm[r] += B.ringRiseKm[i] * broken * bump({ t, at: ring, width })
		})
		if (t < 1 + 2 * width) mark[r] = 1
	}
}

function stamp({
	mesh,
	planetRadiusKm,
	seed,
	heightKm,
	basins,
	craters,
}: StampImpactsParams): StampedImpacts {
	const noise = new SimplexNoise((seed ^ WOBBLE_SALT) >>> 0)
	const { r_xyz } = mesh
	const wobble = ({
		region,
		km,
		key,
	}: {
		region: number
		km: number
		key: number
	}) => {
		const f = EARTH_KM / km
		return noise.noise3D(
			r_xyz[3 * region] * f + 13.7 * key,
			r_xyz[3 * region + 1] * f,
			r_xyz[3 * region + 2] * f - 7.9 * key,
		)
	}
	const mark = new Uint8Array(mesh.numRegions)
	const common = {
		mesh,
		heightKm,
		mark,
		edgeKm: meshEdgeKm(mesh.numRegions),
		wobble,
	}
	for (const impact of basins) stampBasin({ ...common, impact })
	for (const impact of craters) stampCrater({ ...common, impact })
	return {
		mark,
		craters: [...basins, ...craters].map(({ region, diameterKm }) => ({
			region,
			diameterKm: (diameterKm * planetRadiusKm) / EARTH_KM,
		})),
	}
}

export const IMPACTS = { planBasins, planCraters, stamp }
