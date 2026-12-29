import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type {
	Flat,
	FrameParams,
	SceneFrame,
} from "@/ui/genesis/local-terrain/scene/frame/types"

const PROBE = 64

function of({ spec, scenery }: FrameParams): SceneFrame {
	const { area, surroundings } = scenery
	const { grid } = surroundings
	const across = (grid.columns - 1) * grid.stride
	const inner = area.grid.columns - 1
	const margin = area.grid.i - grid.i
	const half = across / 2
	const at = ({ x, y }: Flat): Vec3 =>
		LATTICE.pointAt({
			spec,
			place: { face: grid.face, i: grid.i + half + x, j: grid.j + half + y },
		})
	const up = at({ x: 0, y: 0 })
	// At a pole every way is south; any level direction will do
	const level = Math.hypot(up[0], up[1])
	const east: Vec3 =
		level > 1e-6 ? [-up[1] / level, up[0] / level, 0] : [1, 0, 0]
	const north = VEC3.cross({ a: up, b: east })
	const scale = spec.radiusKm / (2 * PROBE)
	const column = (step: Flat): [number, number] => {
		const ahead = at(step)
		const behind = at({ x: -step.x, y: -step.y })
		const way = ahead.map((value, axis) => value - behind[axis]) as Vec3
		return [
			VEC3.dot({ a: way, b: east }) * scale,
			VEC3.dot({ a: way, b: north }) * scale,
		]
	}
	const [a, b] = column({ x: PROBE, y: 0 })
	const [c, d] = column({ x: 0, y: PROBE })
	const area2 = a * d - b * c
	const toPoints: SceneFrame["toPoints"] = [
		d / area2,
		-b / area2,
		-c / area2,
		a / area2,
	]
	const kmOf = ({ x, y }: Flat): Flat => ({
		x: a * (x - half) + c * (y - half),
		y: b * (x - half) + d * (y - half),
	})
	const pointsOf = ({ x, y }: Flat): Flat => ({
		x: half + toPoints[0] * x + toPoints[2] * y,
		y: half + toPoints[1] * x + toPoints[3] * y,
	})
	function heightAt(km: Flat): number {
		const { x, y } = pointsOf(km)
		const inside = Math.min(x, y) >= margin && Math.max(x, y) <= margin + inner
		const source = inside ? area : surroundings
		const { columns, rows, stride } = source.grid
		const from = inside ? margin : 0
		const column = Math.round((x - from) / stride)
		const row = Math.round((y - from) / stride)
		if (column < 0 || row < 0 || column >= columns || row >= rows) return 0
		return Math.max(0, source.heights[row * columns + column])
	}
	// Lakes and the sea, whose grid is twice as coarse as the surroundings'
	function wetAt(km: Flat): boolean {
		if (heightAt(km) <= 0) return true
		const { x, y } = pointsOf(km)
		const side = Math.sqrt(surroundings.lake.length)
		const step = across / (side - 1)
		const column = Math.min(side - 1, Math.max(0, Math.round(x / step)))
		const row = Math.min(side - 1, Math.max(0, Math.round(y / step)))
		return surroundings.lake[row * side + column] > 0
	}
	return {
		across,
		inner,
		margin,
		toKm: [a, b, c, d],
		toPoints,
		kmOf,
		pointsOf,
		heightAt,
		wetAt,
	}
}

export const SCENE_FRAME = { of }
