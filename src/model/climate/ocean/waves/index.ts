import { MECHANICS } from "@/model/celestial/moons/mechanics"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import type {
	OceanFetchParams,
	OceanFetchTracing,
	OceanIceCoveredParams,
	OceanTraceParams,
	OceanWaveField,
	OceanWaveFieldParams,
	OceanWaveHeightParams,
} from "@/model/climate/ocean/waves/types"

const MAX_FETCH_KM = 2000
const SEAWATER_FREEZING_C = -1.8
const PIERSON_MOSKOWITZ_WIND_FACTOR = 1.06
const M_PER_KM = 1000
const FULLY_DEVELOPED_PERIOD = 239.8
const SAVILLE_RADIALS_DEG = [-45, -22.5, 0, 22.5, 45]

const radials = SAVILLE_RADIALS_DEG.map((deg) => {
	const angle = (deg * Math.PI) / 180
	return { cos: Math.cos(angle), sin: Math.sin(angle) }
})
const radialWeightSum = radials.reduce((sum, radial) => sum + radial.cos, 0)

const tracingByField = new WeakMap<OceanWaveField, OceanFetchTracing>()

function tracing(field: OceanWaveField): OceanFetchTracing {
	const cached = tracingByField.get(field)
	if (cached) return cached
	const { adjOffset, adjList, r_xyz } = field
	const directionX = new Float64Array(adjList.length)
	const directionY = new Float64Array(adjList.length)
	const directionZ = new Float64Array(adjList.length)
	for (let r = 0; r < adjOffset.length - 1; r++) {
		const x = r_xyz[3 * r]
		const y = r_xyz[3 * r + 1]
		const z = r_xyz[3 * r + 2]
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const neighbor = adjList[j]
			const dx = r_xyz[3 * neighbor] - x
			const dy = r_xyz[3 * neighbor + 1] - y
			const dz = r_xyz[3 * neighbor + 2] - z
			const length = Math.hypot(dx, dy, dz)
			directionX[j] = length > 0 ? dx / length : Number.NaN
			directionY[j] = length > 0 ? dy / length : Number.NaN
			directionZ[j] = length > 0 ? dz / length : Number.NaN
		}
	}
	const result = {
		directionX,
		directionY,
		directionZ,
		visited: new Uint32Array(adjOffset.length - 1),
		stamp: 0,
	}
	tracingByField.set(field, result)
	return result
}

function field({
	mesh,
	openWater,
	planetRadiusKm,
}: OceanWaveFieldParams): OceanWaveField {
	const radiusM = planetRadiusKm * M_PER_KM
	return {
		adjOffset: mesh.adjOffset,
		adjList: mesh.adjList,
		neighborDist: mesh.neighborDist,
		r_xyz: mesh.r_xyz,
		openWater,
		radiusKm: planetRadiusKm,
		gravityMs2:
			(ORBIT_BODY.gravitationalConstantM3KgS2 *
				MECHANICS.derivePlanetMassKg(planetRadiusKm)) /
			(radiusM * radiusM),
	}
}

function trace({
	field: waveField,
	sea,
	windU,
	windV,
	maxKm,
	visit,
}: OceanTraceParams): number {
	const { adjOffset, adjList, neighborDist, r_xyz, openWater, radiusKm } =
		waveField
	const ox = r_xyz[3 * sea]
	const oy = r_xyz[3 * sea + 1]
	const oz = r_xyz[3 * sea + 2]
	const eastLength = Math.hypot(-oy, ox, 0)
	const ex = eastLength > 0 ? -oy / eastLength : 0
	const ey = eastLength > 0 ? ox / eastLength : 1
	const ez = 0
	const nx = oy * ez - oz * ey
	const ny = oz * ex - ox * ez
	const nz = ox * ey - oy * ex
	const ux = -windU * ex - windV * nx
	const uy = -windU * ey - windV * ny
	const uz = -windU * ez - windV * nz
	const upwindLength = Math.hypot(ux, uy, uz)
	if (!(upwindLength > 0)) return 0
	const wx = ux / upwindLength
	const wy = uy / upwindLength
	const wz = uz / upwindLength
	const px = oy * wz - oz * wy
	const py = oz * wx - ox * wz
	const pz = ox * wy - oy * wx
	const trace = tracing(waveField)
	trace.stamp = (trace.stamp + 1) >>> 0
	if (trace.stamp === 0) {
		trace.visited.fill(0)
		trace.stamp = 1
	}
	const { directionX, directionY, directionZ, visited, stamp } = trace
	visited[sea] = stamp
	let current = sea
	let fetchKm = 0
	while (fetchKm < maxKm) {
		const hx = r_xyz[3 * current]
		const hy = r_xyz[3 * current + 1]
		const hz = r_xyz[3 * current + 2]
		const gx = py * hz - pz * hy
		const gy = pz * hx - px * hz
		const gz = px * hy - py * hx
		let best = -1
		let bestEdge = -1
		let bestDot = -Infinity
		for (let j = adjOffset[current]; j < adjOffset[current + 1]; j++) {
			const neighbor = adjList[j]
			const alignment =
				directionX[j] * gx + directionY[j] * gy + directionZ[j] * gz
			if (alignment > bestDot || (alignment === bestDot && neighbor < best)) {
				bestDot = alignment
				best = neighbor
				bestEdge = j
			}
		}
		if (best < 0 || bestDot <= 0 || visited[best] === stamp || !openWater[best])
			break
		fetchKm = Math.min(maxKm, fetchKm + neighborDist[bestEdge] * radiusKm)
		visited[best] = stamp
		current = best
		visit?.({ region: best, distanceKm: fetchKm, tangent: [gx, gy, gz] })
	}
	return fetchKm
}

function fetch(params: OceanFetchParams): number {
	return trace({ ...params, maxKm: MAX_FETCH_KM, visit: null })
}

function effectiveFetch({ field, sea, windU, windV }: OceanFetchParams) {
	let weighted = 0
	for (const radial of radials) {
		const fetchKm = fetch({
			field,
			sea,
			windU: windU * radial.cos - windV * radial.sin,
			windV: windU * radial.sin + windV * radial.cos,
		})
		weighted += fetchKm * radial.cos * radial.cos
	}
	return weighted / radialWeightSum
}

function frictionVelocity(windSpeedMs: number): number {
	return Math.sqrt(0.001 * (1.1 + 0.035 * windSpeedMs)) * windSpeedMs
}

function height({
	windSpeedMs,
	fetchKm,
	gravityMs2,
}: OceanWaveHeightParams): number {
	if (windSpeedMs <= 0 || fetchKm <= 0) return 0
	const friction = frictionVelocity(windSpeedMs)
	const fetchLimited =
		4.13e-2 * friction * Math.sqrt((fetchKm * M_PER_KM) / gravityMs2)
	const fullyDeveloped =
		(0.21 * (PIERSON_MOSKOWITZ_WIND_FACTOR * windSpeedMs) ** 2) / gravityMs2
	return Math.min(fetchLimited, fullyDeveloped)
}

function period({
	windSpeedMs,
	fetchKm,
	gravityMs2,
}: OceanWaveHeightParams): number {
	if (windSpeedMs <= 0 || fetchKm <= 0) return 0
	const friction = frictionVelocity(windSpeedMs)
	const fetchLimited =
		0.651 * Math.cbrt((gravityMs2 * fetchKm * M_PER_KM) / (friction * friction))
	return (
		(Math.min(fetchLimited, FULLY_DEVELOPED_PERIOD) * friction) / gravityMs2
	)
}

function iceCovered({ ice, temperatureNormalC }: OceanIceCoveredParams) {
	return (
		ice.perennial || (ice.seasonal && temperatureNormalC <= SEAWATER_FREEZING_C)
	)
}

export const OCEAN_WAVES = {
	field,
	trace,
	fetch,
	effectiveFetch,
	height,
	period,
	iceCovered,
}
