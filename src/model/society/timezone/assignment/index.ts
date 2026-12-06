import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import type {
	GroupZone,
	GroupZoneParams,
	SplitMinutesParams,
} from "@/model/society/timezone/assignment/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

const SPLIT_SPAN_DEG = 45
const WIDE_SINGLE_ZONE_SHARE = 0.15
const CAPITAL_SNAP_DEG = 7.5
const POLAR_LAT_DEG = 70
const HALF_HOUR_WINDOW_H = 0.1
const HALF_HOUR_SHARE = 0.4
const AMBIGUOUS_WINDOW_H = 0.15
const EAST_BIAS_H = 0.4
const MAX_OFFSET_MIN = 720
const SPLIT_CHANNEL = 0x7a01
const HALF_HOUR_CHANNEL = 0x7a02

const cache = new WeakMap<object, Int16Array>()

function clampMinutes(minutes: number): number {
	return Math.max(-MAX_OFFSET_MIN, Math.min(MAX_OFFSET_MIN, minutes))
}

function wrapDeg(deg: number): number {
	return ((((deg + 180) % 360) + 360) % 360) - 180
}

function wholeHourMinutes(lonDeg: number): number {
	return clampMinutes(Math.floor(lonDeg / 15 + EAST_BIAS_H + 0.5) * 60)
}

function oceanMinutes(lonDeg: number): number {
	return clampMinutes(Math.floor(lonDeg / 15 + 0.5) * 60)
}

function groupZone({ centreLonDeg, seed, group }: GroupZoneParams): GroupZone {
	const f = centreLonDeg / 15 + EAST_BIAS_H
	const hour = Math.floor(f)
	const offset = Math.abs(f - hour - 0.5)
	if (
		offset <= HALF_HOUR_WINDOW_H &&
		HASH.unit({ seed, channel: HALF_HOUR_CHANNEL, salt: group }) <
			HALF_HOUR_SHARE
	) {
		return { minutes: clampMinutes(hour * 60 + 30) }
	}
	const minutes = clampMinutes((f - hour >= 0.5 ? hour + 1 : hour) * 60)
	return offset <= AMBIGUOUS_WINDOW_H
		? { minutes, ambiguousLowMinutes: hour * 60 }
		: { minutes }
}

function splitMinutes({
	lonDeg,
	latDeg,
	capitalLonDeg,
}: SplitMinutesParams): number {
	const nearCapital =
		Math.abs(wrapDeg(lonDeg - capitalLonDeg)) <= CAPITAL_SNAP_DEG
	return wholeHourMinutes(
		nearCapital || Math.abs(latDeg) > POLAR_LAT_DEG ? capitalLonDeg : lonDeg,
	)
}

function compute(world: SerializedGenesisWorld): Int16Array | null {
	const provinces = world.provinces
	if (!provinces) return null
	const nations = world.nations
	const mesh = world.mesh
	const P = provinces.count
	const nationCount = nations?.count ?? 0
	const G = nationCount + P
	const seed = world.params.seed

	const px = new Float64Array(P)
	const py = new Float64Array(P)
	const pz = new Float64Array(P)
	for (let r = 0; r < mesh.numRegions; r++) {
		const p = provinces.regionProvince[r]
		if (p < 0) continue
		const w = mesh.regionArea[r]
		px[p] += mesh.r_xyz[3 * r] * w
		py[p] += mesh.r_xyz[3 * r + 1] * w
		pz[p] += mesh.r_xyz[3 * r + 2] * w
	}

	const lonDeg = new Float64Array(P)
	const latDeg = new Float64Array(P)
	const groupOf = new Int32Array(P)
	const firstProvince = new Int32Array(G).fill(-1)
	const gx = new Float64Array(G)
	const gy = new Float64Array(G)
	const gz = new Float64Array(G)
	for (let p = 0; p < P; p++) {
		const lonLat = VEC3.lonLatDeg([px[p], py[p], pz[p]])
		lonDeg[p] = lonLat.lonDeg
		latDeg[p] = lonLat.latDeg
		const owner = nations ? nations.assignment[p] : -1
		const g = owner >= 0 ? owner : nationCount + p
		groupOf[p] = g
		if (firstProvince[g] < 0) firstProvince[g] = p
		gx[g] += px[p]
		gy[g] += py[p]
		gz[g] += pz[p]
	}

	const centreLonDeg = new Float64Array(G)
	const maxOffsetDeg = new Float64Array(G)
	for (let g = 0; g < G; g++) {
		if (firstProvince[g] >= 0) {
			centreLonDeg[g] = VEC3.lonLatDeg([gx[g], gy[g], gz[g]]).lonDeg
		}
	}
	for (let p = 0; p < P; p++) {
		const g = groupOf[p]
		maxOffsetDeg[g] = Math.max(
			maxOffsetDeg[g],
			Math.abs(wrapDeg(lonDeg[p] - centreLonDeg[g])),
		)
	}

	const capitalOf = (g: number): number => {
		const capital = g < nationCount ? (nations?.seeds[g] ?? -1) : -1
		return capital >= 0 && groupOf[capital] === g ? capital : firstProvince[g]
	}

	const split = new Uint8Array(G)
	const zones: GroupZone[] = new Array(G)
	for (let g = 0; g < G; g++) {
		if (firstProvince[g] < 0) continue
		split[g] =
			maxOffsetDeg[g] * 2 > SPLIT_SPAN_DEG &&
			HASH.unit({ seed, channel: SPLIT_CHANNEL, salt: g }) >=
				WIDE_SINGLE_ZONE_SHARE
				? 1
				: 0
		zones[g] = groupZone({ centreLonDeg: centreLonDeg[g], seed, group: g })
	}

	const minutes = new Int16Array(P)
	for (let p = 0; p < P; p++) {
		const g = groupOf[p]
		minutes[p] = split[g]
			? splitMinutes({
					lonDeg: lonDeg[p],
					latDeg: latDeg[p],
					capitalLonDeg: lonDeg[capitalOf(g)],
				})
			: zones[g].minutes
	}

	const lowVotes = new Int32Array(G)
	const highVotes = new Int32Array(G)
	for (let p = 0; p < P; p++) {
		const g = groupOf[p]
		const low = split[g] ? undefined : zones[g].ambiguousLowMinutes
		if (low === undefined) continue
		for (let i = provinces.adjOffset[p]; i < provinces.adjOffset[p + 1]; i++) {
			const q = provinces.adjList[i]
			if (groupOf[q] === g) continue
			if (minutes[q] === low) lowVotes[g]++
			else if (minutes[q] === low + 60) highVotes[g]++
		}
	}
	const aligned = new Int16Array(minutes)
	for (let p = 0; p < P; p++) {
		const g = groupOf[p]
		const low = split[g] ? undefined : zones[g].ambiguousLowMinutes
		if (low === undefined || lowVotes[g] === highVotes[g]) continue
		aligned[p] = clampMinutes(lowVotes[g] > highVotes[g] ? low : low + 60)
	}
	return aligned
}

function provinceMinutes(world: SerializedGenesisWorld): Int16Array | null {
	const key = world.nations ?? world.provinces
	if (!key) return null
	const cached = cache.get(key)
	if (cached) return cached
	const computed = compute(world)
	if (computed) cache.set(key, computed)
	return computed
}

export const TIMEZONE_ASSIGNMENT = { provinceMinutes, oceanMinutes }
