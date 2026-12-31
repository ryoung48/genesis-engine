import type {
	BlendParams,
	LineParams,
	SharesParams,
	TileShare,
	UnderParams,
} from "@/model/geography/terrain/local-terrain/blend/types"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type { WindowId } from "@/model/geography/terrain/local-terrain/types"
import type { ValleyFields } from "@/model/geography/terrain/local-terrain/valleys/types"

const PLAN_STEP = 16

// The one or two windows that cover a lattice position, with shares that add up to 1
function sharesAt({ position, fade }: SharesParams): TileShare[] {
	const tile = Math.floor(position / LATTICE.tile)
	const into = position - tile * LATTICE.tile
	const shares: TileShare[] = []
	const under = LATTICE.ease((into + fade) / (2 * fade))
	const over = LATTICE.ease((into - LATTICE.tile + fade) / (2 * fade))
	if (under < 1) shares.push({ tile: tile - 1, share: 1 - under })
	if (under * (1 - over) > 0)
		shares.push({ tile, share: under < 1 ? under : 1 - over })
	if (over > 0) shares.push({ tile: tile + 1, share: over })
	return shares
}

// Windows laid over a grid, faded into each other. Every grid sees the same windows with the same shares, so two grids
// agree wherever they meet, on one cube face or across two
function mix({
	lattice,
	stage,
	fade,
	grid,
	window,
}: BlendParams): ValleyFields {
	const { columns, rows, stride } = grid
	const heights = new Float32Array(columns * rows)
	const drainage = new Float32Array(columns * rows)
	const push = new Float32Array(stage === "wide" ? columns * rows : 0)
	const points = LATTICE.pointsOf({ spec: lattice, grid, jitter: null })
	const weights = new Float64Array(LATTICE.faceCount)
	const point = [0, 0, 0]
	const sharesFrom = ({ start, count }: LineParams) =>
		Array.from({ length: count }, (_, step) =>
			sharesAt({ position: start + step * stride, fade }),
		)
	const acrossOwn = sharesFrom({ start: grid.i, count: columns })
	const upOwn = sharesFrom({ start: grid.j, count: rows })
	const span = lattice.tiles * LATTICE.tile
	const inside = ({ start, count }: LineParams) =>
		start >= fade && start + (count - 1) * stride <= span - fade
	const oneFace =
		inside({ start: grid.i, count: columns }) &&
		inside({ start: grid.j, count: rows })
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < columns; x++) {
			const at = y * columns + x
			if (oneFace) {
				weights.fill(0)
				weights[grid.face] = 1
			} else {
				for (let axis = 0; axis < 3; axis++) point[axis] = points[3 * at + axis]
				LATTICE.writeFaceWeights({ spec: lattice, fade, point, weights })
			}
			for (let face = 0; face < LATTICE.faceCount; face++) {
				if (weights[face] <= 0) continue
				const own = face === grid.face
				const place = own
					? { i: grid.i + x * stride, j: grid.j + y * stride }
					: LATTICE.placeOn({ spec: lattice, point, face })
				const across = own
					? acrossOwn[x]
					: sharesAt({ position: place.i, fade })
				const up = own ? upOwn[y] : sharesAt({ position: place.j, fade })
				for (const { tile: row, share: shareUp } of up)
					for (const { tile: column, share: shareAcross } of across) {
						const share = weights[face] * shareUp * shareAcross
						if (share <= 0) continue
						const source = window({ stage, face, column, row })
						const u = (place.i - source.grid.i) / source.grid.stride
						const v = (place.j - source.grid.j) / source.grid.stride
						const x0 = Math.floor(u)
						const y0 = Math.floor(v)
						const fx = u - x0
						const fy = v - y0
						const k = y0 * source.grid.columns + x0
						const right = fx > 0 ? 1 : 0
						const above = fy > 0 ? source.grid.columns : 0
						const a = share * (1 - fx) * (1 - fy)
						const b = share * fx * (1 - fy)
						const c = share * (1 - fx) * fy
						const d = share * fx * fy
						heights[at] +=
							a * source.heights[k] +
							b * source.heights[k + right] +
							c * source.heights[k + above] +
							d * source.heights[k + above + right]
						drainage[at] +=
							a * source.drainage[k] +
							b * source.drainage[k + right] +
							c * source.drainage[k + above] +
							d * source.drainage[k + above + right]
						if (!push.length) continue
						push[at] +=
							a * source.push[k] +
							b * source.push[k + right] +
							c * source.push[k + above] +
							d * source.push[k + above + right]
					}
			}
		}
	return { grid, heights, drainage, push }
}

// The windows a grid will need, so they can be shared out before it is put together
function under({ lattice, stage, fade, grid }: UnderParams): WindowId[] {
	const found = new Map<string, WindowId>()
	const weights = new Float64Array(LATTICE.faceCount)
	const wide = fade + PLAN_STEP
	const steps = (count: number) => {
		const last = (count - 1) * grid.stride
		const out: number[] = []
		for (let at = 0; at < last; at += PLAN_STEP) out.push(at)
		return [...out, last]
	}
	for (const y of steps(grid.rows))
		for (const x of steps(grid.columns)) {
			const point = LATTICE.pointAt({
				spec: lattice,
				place: { face: grid.face, i: grid.i + x, j: grid.j + y },
			})
			LATTICE.writeFaceWeights({ spec: lattice, fade, point, weights })
			for (let face = 0; face < LATTICE.faceCount; face++) {
				if (weights[face] <= 0) continue
				const { i, j } = LATTICE.placeOn({ spec: lattice, point, face })
				for (const { tile: row } of sharesAt({ position: j, fade: wide }))
					for (const { tile: column } of sharesAt({
						position: i,
						fade: wide,
					})) {
						const id = { stage, face, column, row }
						found.set(`${face},${column},${row}`, id)
					}
			}
		}
	return [...found.values()]
}

export const BLEND = { mix, under }
