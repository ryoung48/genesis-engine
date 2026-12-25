import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type {
	FrameBodiesParams,
	FramedBody,
	FramedStrand,
	FrameStrandParams,
	LevelParams,
	LevelsParams,
	Outline,
	OutlineParams,
	SettleParams,
} from "@/model/geography/distributed/outline/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"

const B = DISTRIBUTED_CONFIG.bodies
const FAR_KM = Math.PI * SWELLS.earthKm

function frameStrand({
	mesh,
	strand,
	reachKm,
}: FrameStrandParams): FramedStrand {
	const { track, halfKm } = strand
	const { alongKm, acrossKm } = TRACKS.frame({ mesh, track, reachKm })
	const distKm = new Float32Array(mesh.numRegions).fill(Infinity)
	const widthKm = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (acrossKm[r] === Infinity) continue
		const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
		distKm[r] = Math.hypot(acrossKm[r], beyond)
		widthKm[r] = DISTRIBUTED_BODIES.valueAt({
			values: halfKm,
			at: alongKm[r] / track.lengthKm,
		})
	}
	return { strand, alongKm, acrossKm, distKm, widthKm }
}

function frameBodies({ mesh, bodies }: FrameBodiesParams): FramedBody[] {
	const n = mesh.numRegions
	return bodies.map((body): FramedBody => {
		const limitKm = new Float32Array(n).fill(Infinity)
		const {
			front: { arc, side },
			gulf,
		} = body
		const front = TRACKS.frame({ mesh, track: arc.track, reachKm: FAR_KM })
		const sea = frameStrand({ mesh, strand: gulf, reachKm: FAR_KM })
		for (let r = 0; r < n; r++) {
			const beyond = Math.max(
				-front.alongKm[r],
				front.alongKm[r] - arc.track.lengthKm,
				0,
			)
			const across = side * front.acrossKm[r]
			limitKm[r] = Math.min(
				across -
					B.insetKm +
					2 * beyond +
					B.clip.slope * Math.max(0, -across - B.clip.reachKm),
				sea.distKm[r] - sea.widthKm[r],
			)
		}
		return {
			body,
			strands: body.strands.map((strand) =>
				frameStrand({ mesh, strand, reachKm: FAR_KM }),
			),
			limitKm,
		}
	})
}

function levelOf({ mesh, cells, values, area }: LevelParams): number {
	const order = cells.sort((a, b) => values[b] - values[a])
	let sum = 0
	for (const r of order) {
		sum += mesh.regionArea[r]
		if (sum >= area) return values[r]
	}
	return 0
}

function levels({ mesh, framed, owner, values, area }: LevelsParams): number[] {
	const cells = framed.map((): number[] => [])
	for (let r = 0; r < mesh.numRegions; r++)
		if (owner[r] >= 0) cells[owner[r]].push(r)
	return framed.map(({ body: { weight } }, id) =>
		levelOf({ mesh, cells: cells[id], values, area: weight * area }),
	)
}

function draw({ mesh, framed, landCoverage, extra }: OutlineParams): Outline {
	const n = mesh.numRegions
	const seas = landCoverage > 0.5
	const sign = seas ? -1 : 1
	const owner = new Int16Array(n).fill(-1)
	const apartKm = new Float32Array(n).fill(Infinity)
	const bestKm = new Float32Array(n).fill(-Infinity)
	const nextKm = new Float32Array(n).fill(-Infinity)
	framed.forEach(({ strands, limitKm }, id) => {
		for (let r = 0; r < n; r++) {
			let most = -Infinity
			for (const { distKm, widthKm } of strands)
				most = Math.max(most, widthKm[r] - distKm[r])
			most = Math.min(most, limitKm[r])
			if (most <= bestKm[r]) {
				nextKm[r] = Math.max(nextKm[r], most)
				continue
			}
			nextKm[r] = bestKm[r]
			bestKm[r] = most
			owner[r] = id
		}
	})
	const share = new Float32Array(n).fill(-Infinity)
	let area = 4 * Math.PI * (seas ? 1 - landCoverage : landCoverage)
	for (let r = 0; r < n; r++) {
		if (nextKm[r] > -B.partReachKm)
			apartKm[r] = bestKm[r] - nextKm[r] - B.partKm
		if (extra.inlandKm[r] > 0) {
			owner[r] = -1
			if (!seas) area -= mesh.regionArea[r]
			continue
		}
		if (framed.length === 0) continue
		const { strands, limitKm, body } = framed[owner[r]]
		let most = -Infinity
		for (const { distKm, widthKm } of strands)
			most = Math.max(most, 1 - distKm[r] / widthKm[r])
		share[r] = Math.min(
			most,
			Math.min(limitKm[r], apartKm[r]) / (0.1 * body.sizeKm),
		)
	}
	const level = levels({ mesh, framed, owner, values: share, area })
	const inlandKm = new Float32Array(n).fill(-sign * FAR_KM)
	const roomKm = new Float32Array(n)
	const stretched = new Uint8Array(n)
	for (let r = 0; r < n; r++) {
		if (owner[r] >= 0 && framed.length > 0) {
			const { strands, limitKm } = framed[owner[r]]
			const grown = 1 - level[owner[r]]
			let sum = 0
			let most = -Infinity
			let room = Infinity
			let crowd = 0
			for (const { strand, distKm, widthKm } of strands) {
				const inside = widthKm[r] * grown - distKm[r]
				sum += Math.exp(inside / B.blendKm)
				if (inside <= most) continue
				most = inside
				stretched[r] = strand.strip ? 1 : 0
			}
			for (const { distKm, widthKm } of strands) {
				const width = widthKm[r] * grown
				if (width - distKm[r] < most - B.crowdedKm) continue
				room = Math.min(room, Math.abs(width))
				crowd++
			}
			if (crowd > 1) room *= B.crowdedShare
			if (most > apartKm[r] - B.crowdedKm) room = Math.min(room, B.straitRoomKm)
			inlandKm[r] =
				sign *
				Math.max(
					-FAR_KM,
					Math.min(
						sum > 0 ? B.blendKm * Math.log(sum) : -FAR_KM,
						limitKm[r],
						apartKm[r],
					),
				)
			roomKm[r] = room
		}
		if (extra.inlandKm[r] <= inlandKm[r]) continue
		inlandKm[r] = extra.inlandKm[r]
		roomKm[r] = extra.roomKm[r]
		owner[r] = -1
	}
	return { inlandKm, roomKm, apartKm, stretched, owner }
}

function settle({
	mesh,
	framed,
	outline: { owner, apartKm },
	inlandKm,
	landCoverage,
}: SettleParams): void {
	if (framed.length === 0) return
	const seas = landCoverage > 0.5
	const sign = seas ? -1 : 1
	const values = inlandKm.map((inland, r) =>
		Math.min(sign * inland, apartKm[r]),
	)
	let area = 4 * Math.PI * (seas ? 1 - landCoverage : landCoverage)
	for (let r = 0; r < mesh.numRegions; r++)
		if (owner[r] < 0 && values[r] > 0) area -= mesh.regionArea[r]
	const level = levels({ mesh, framed, owner, values, area })
	for (let r = 0; r < mesh.numRegions; r++)
		inlandKm[r] =
			sign *
			Math.min(values[r] - (owner[r] < 0 ? 0 : level[owner[r]]), apartKm[r])
}

export const DISTRIBUTED_OUTLINE = { frameStrand, frameBodies, draw, settle }
