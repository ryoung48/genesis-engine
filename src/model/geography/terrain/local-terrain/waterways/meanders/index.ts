import type {
	DirectionShare,
	DriftParams,
	MeanderLine,
	MeanderParams,
	NecksParams,
} from "@/model/geography/terrain/local-terrain/waterways/meanders/types"
import { MATH } from "@/model/shared/math/core"
import { HASH } from "@/model/shared/random/hash"

// Bankfull width in m of a river with discharge Q in m3/s is 7.2 Q^0.5 (Moody and Troutman 2002)
const WIDTH = { scale: 0.0072, power: 0.5, swell: 0.18 }
// A full meander is about 11 river widths long (Leopold and Wolman 1960), so that is the length here before the bends
// lengthen it
const WAVE_WIDTHS = 11
const WAVE_SPREAD = { min: 0.5, max: 2.1 }
// Greatest angle between the river and its valley, in radians: a sine-generated curve (Langbein and Leopold 1966). At
// 1.9 the loops would nearly touch
const SWING = { steep: 0.35, flat: 1.62, least: 0.12 }
// Fall in m per km at which a river swings half as much as on level ground
const HALF_SWING_FALL = 1.2
// Winding reaches and nearly straight ones take turns: a run below the first number is straight, above the second one
// it winds all it can
const REACHES = { straight: 0.2, winding: 0.85 }
const STEP_WIDTHS = 0.45
const STEP_KM = { min: 0.03, max: 0.25 }
// A bend drifts back to its valley over this many waves
const RETURN_WAVES = 2.2
const END_WAVES = 1.5
const EASE_PASSES = 10
const LOOK_WAVES = 0.4
// How near a loop comes to its own river before it is cut off, and how long loops can be, in river widths
const NECK = { touch: 1.3, least: 6, most: 80 }

const CHANNEL = { wave: 11, swing: 12, swell: 13, phase: 14, lean: 15 } as const

const widthKm = (flow: number) => WIDTH.scale * Math.max(0, flow) ** WIDTH.power

// A smooth random run along the river: one value a wave, eased between
function drift({ seed, channel, turn }: DriftParams): number {
	const salt = Math.floor(turn)
	const t = turn - salt
	const from = HASH.unit({ seed, channel, salt })
	const to = HASH.unit({ seed, channel, salt: salt + 1 })
	return from + (to - from) * t * t * (3 - 2 * t)
}

// Takes the corner off the joints of the middle line
function eased(points: number[]): Float64Array {
	let line = Float64Array.from(points)
	for (let pass = 0; pass < EASE_PASSES; pass++) {
		const next = line.slice()
		for (let k = 3; k < line.length - 3; k += 3) {
			const x = line[k] / 2 + (line[k - 3] + line[k + 3]) / 4
			const y = line[k + 1] / 2 + (line[k - 2] + line[k + 4]) / 4
			const z = line[k + 2] / 2 + (line[k - 1] + line[k + 5]) / 4
			const size = Math.hypot(x, y, z)
			next[k] = x / size
			next[k + 1] = y / size
			next[k + 2] = z / size
		}
		line = next
	}
	return line
}

// Where a loop comes back to touch the river, the water breaks through the neck and the loop is left out
function cutNecks({ line, radiusKm }: NecksParams): MeanderLine {
	const { xyz, widthKm: widths } = line
	const kept: number[] = []
	for (let at = 0; at < widths.length; at++) {
		const width = widths[at]
		const step = Math.min(
			STEP_KM.max,
			Math.max(STEP_KM.min, STEP_WIDTHS * width),
		)
		const touch = ((NECK.touch * width + step) / radiusKm) ** 2
		const near = Math.ceil((NECK.least * width) / step) + 2
		const far = Math.ceil((NECK.most * width) / step)
		const hop = Math.max(1, Math.floor((0.5 * width) / step))
		for (let back = far; back >= near; back -= hop) {
			const slot = kept.length - back
			if (slot < 0) continue
			const k = 3 * kept[slot]
			const gap =
				(xyz[k] - xyz[3 * at]) ** 2 +
				(xyz[k + 1] - xyz[3 * at + 1]) ** 2 +
				(xyz[k + 2] - xyz[3 * at + 2]) ** 2
			if (gap >= touch) continue
			kept.length = slot + 1
			break
		}
		kept.push(at)
	}
	if (kept.length === widths.length) return line
	const pick = (values: Float32Array) =>
		Float32Array.from(kept, (at) => values[at])
	return {
		xyz: Float64Array.from(
			kept.flatMap((at) => [xyz[3 * at], xyz[3 * at + 1], xyz[3 * at + 2]]),
		),
		flows: pick(line.flows),
		bedKm: pick(line.bedKm),
		widthKm: pick(widths),
	}
}

function bend({
	xyz,
	flows,
	bedKm,
	room,
	radiusKm,
	seed,
	river,
}: MeanderParams): MeanderLine {
	const own = (seed ^ Math.imul(river + 1, 0x9e3779b1)) | 0
	const count = xyz.length / 3
	const along = new Float64Array(count)
	for (let at = 1; at < count; at++)
		along[at] =
			along[at - 1] +
			radiusKm *
				Math.hypot(
					xyz[3 * at] - xyz[3 * at - 3],
					xyz[3 * at + 1] - xyz[3 * at - 2],
					xyz[3 * at + 2] - xyz[3 * at - 1],
				)
	const length = along[count - 1]
	const points: number[] = []
	const outFlows: number[] = []
	const outBeds: number[] = []
	const outWidths: number[] = []
	let distance = 0
	let offset = 0
	let phase =
		2 * Math.PI * HASH.unit({ seed: own, channel: CHANNEL.phase, salt: 0 })
	let turn = 0
	let at = 0
	const limit = Math.ceil((8 * length) / STEP_KM.min) + 16
	for (let guard = 0; guard < limit; guard++) {
		while (at < count - 2 && along[at + 1] < distance) at++
		while (at > 0 && along[at] > distance) at--
		const span = along[at + 1] - along[at] || 1
		const t = Math.min(1, Math.max(0, (distance - along[at]) / span))
		const flow = flows[at] + (flows[at + 1] - flows[at]) * t
		const bed = bedKm[at] + (bedKm[at + 1] - bedKm[at]) * t
		const width =
			widthKm(flow) *
			(1 +
				WIDTH.swell *
					(2 * drift({ seed: own, channel: CHANNEL.swell, turn: turn * 1.7 }) -
						1))
		const wave =
			WAVE_WIDTHS *
			widthKm(flow) *
			(WAVE_SPREAD.min +
				(WAVE_SPREAD.max - WAVE_SPREAD.min) *
					drift({ seed: own, channel: CHANNEL.wave, turn: turn * 0.6 }))
		const back = Math.max(0, at - 3)
		const ahead = Math.min(count - 1, at + 4)
		const fall =
			(1000 * Math.max(0, bedKm[back] - bedKm[ahead])) /
			(along[ahead] - along[back] || 1)
		const level = 1 / (1 + fall / HALF_SWING_FALL)
		const toEnd = Math.min(distance, length - distance)
		const free = Math.min(1, Math.max(0, toEnd / (END_WAVES * wave)))
		const swing =
			(SWING.steep + (SWING.flat - SWING.steep) * level) *
			(SWING.least +
				(1 - SWING.least) *
					MATH.ramp({
						range: [REACHES.straight, REACHES.winding],
						x: drift({
							seed: own,
							channel: CHANNEL.swing,
							turn: turn * 0.38,
						}),
					})) *
			free *
			(room[at] + (room[at + 1] - room[at]) * t)
		// The middle line's direction over a good part of a meander, or a wide river would fold at its small corners
		const px = xyz[3 * at] + (xyz[3 * at + 3] - xyz[3 * at]) * t
		const py = xyz[3 * at + 1] + (xyz[3 * at + 4] - xyz[3 * at + 1]) * t
		const pz = xyz[3 * at + 2] + (xyz[3 * at + 5] - xyz[3 * at + 2]) * t
		const look = 1 + Math.round((LOOK_WAVES * wave * (count - 1)) / length)
		const before = Math.max(0, at - look)
		const beyond = Math.min(count - 1, at + 1 + look)
		let tx = 0
		let ty = 0
		let tz = 0
		const add = ({ from, to, share }: DirectionShare) => {
			const dx = xyz[3 * to] - xyz[3 * from]
			const dy = xyz[3 * to + 1] - xyz[3 * from + 1]
			const dz = xyz[3 * to + 2] - xyz[3 * from + 2]
			const size = Math.hypot(dx, dy, dz) || 1
			tx += (share * dx) / size
			ty += (share * dy) / size
			tz += (share * dz) / size
		}
		add({ from: before, to: Math.min(count - 1, at + look), share: 1 - t })
		add({ from: Math.max(0, at + 1 - look), to: beyond, share: t })
		// Across the river: the middle line's normal on the globe
		let nx = py * tz - pz * ty
		let ny = pz * tx - px * tz
		let nz = px * ty - py * tx
		const size = Math.hypot(nx, ny, nz) || 1
		const side = (offset * free) / radiusKm / size
		nx *= side
		ny *= side
		nz *= side
		const reach = Math.hypot(px + nx, py + ny, pz + nz)
		points.push((px + nx) / reach, (py + ny) / reach, (pz + nz) / reach)
		outFlows.push(flow)
		outBeds.push(
			outBeds.length ? Math.min(outBeds[outBeds.length - 1], bed) : bed,
		)
		outWidths.push(width)
		if (distance >= length) break
		const step = Math.min(
			STEP_KM.max,
			Math.max(STEP_KM.min, STEP_WIDTHS * width),
		)
		// A second, longer wave keeps one bend from repeating the last
		const angle =
			swing * Math.sin(phase) +
			0.5 *
				free *
				level *
				(2 * drift({ seed: own, channel: CHANNEL.lean, turn: turn * 0.8 }) - 1)
		// A sine-generated river is 1 / J0(swing) times as long as its valley; 1 - swing^2 / 4 stands in for J0
		const channelWave = wave / Math.max(0.35, 1 - (swing * swing) / 4)
		phase += (2 * Math.PI * step) / channelWave
		turn += step / channelWave
		offset +=
			Math.sin(angle) * step - (offset * step) / (RETURN_WAVES * channelWave)
		distance = Math.min(length, Math.max(0, distance + Math.cos(angle) * step))
	}
	return cutNecks({
		line: {
			xyz: eased(points),
			flows: Float32Array.from(outFlows),
			bedKm: Float32Array.from(outBeds),
			widthKm: Float32Array.from(outWidths),
		},
		radiusKm,
	})
}

export const MEANDERS = { bend, widthKm }
