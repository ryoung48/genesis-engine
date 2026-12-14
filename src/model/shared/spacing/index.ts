import { VEC3 } from "@/model/shared/math/vec3"
import type {
	GreedySpacedParams,
	SelectSpacedParams,
} from "@/model/shared/spacing/types"

const CELL_BASE = 4096
const MIN_CELL = 1e-3

function cellKey(x: number, y: number, z: number): number {
	return (
		((x + CELL_BASE / 2) * CELL_BASE + (y + CELL_BASE / 2)) * CELL_BASE +
		(z + CELL_BASE / 2)
	)
}

function select({
	xyz,
	minDistanceKm,
	radiusKm,
}: SelectSpacedParams): Uint8Array {
	const count = minDistanceKm.length
	const accepted = new Uint8Array(count)
	const unit = new Float64Array(count * 3)
	const chord = new Float64Array(count)
	let cell = MIN_CELL
	for (let i = 0; i < count; i++) {
		const x = xyz[3 * i]
		const y = xyz[3 * i + 1]
		const z = xyz[3 * i + 2]
		const length = Math.hypot(x, y, z) || 1
		unit[3 * i] = x / length
		unit[3 * i + 1] = y / length
		unit[3 * i + 2] = z / length
		chord[i] = 2 * Math.sin(Math.min(minDistanceKm[i] / radiusKm, Math.PI) / 2)
		if (chord[i] > cell) cell = chord[i]
	}
	const grid = new Map<number, number[]>()
	for (let i = 0; i < count; i++) {
		const cx = Math.floor(unit[3 * i] / cell)
		const cy = Math.floor(unit[3 * i + 1] / cell)
		const cz = Math.floor(unit[3 * i + 2] / cell)
		const limit = chord[i] * chord[i]
		let blocked = false
		for (let dx = -1; dx <= 1 && !blocked; dx++)
			for (let dy = -1; dy <= 1 && !blocked; dy++)
				for (let dz = -1; dz <= 1 && !blocked; dz++) {
					const members = grid.get(cellKey(cx + dx, cy + dy, cz + dz))
					if (!members) continue
					for (const j of members) {
						const distance =
							(unit[3 * i] - unit[3 * j]) ** 2 +
							(unit[3 * i + 1] - unit[3 * j + 1]) ** 2 +
							(unit[3 * i + 2] - unit[3 * j + 2]) ** 2
						if (distance < limit) {
							blocked = true
							break
						}
					}
				}
		if (blocked) continue
		accepted[i] = 1
		const key = cellKey(cx, cy, cz)
		const members = grid.get(key)
		if (members) members.push(i)
		else grid.set(key, [i])
	}
	return accepted
}

function greedy<T>({
	ordered,
	existing,
	position,
	spacingKm,
	forced,
	radiusKm,
}: GreedySpacedParams<T>): boolean[] {
	const accepted = existing.map(position)
	return ordered.map((item) => {
		const at = position(item)
		const limit = spacingKm(item)
		const retained =
			forced(item) ||
			!accepted.some(
				(other) => VEC3.greatCircleKm({ a: at, b: other, radiusKm }) < limit,
			)
		if (retained) accepted.push(at)
		return retained
	})
}

export const SPACING = { select, greedy }
