import type {
	BendParams,
	BetweenParams,
	CrossingParams,
	PathDistanceParams,
	PathPointParams,
	StepParams,
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

/** Towns are drawn from a little south of overhead, which shortens them from north to south. */
const FLATTENING = 0.78
const BEND_PIECE = 0.7

function between({ from, to, share }: BetweenParams): TownPoint {
	return [
		from[0] + (to[0] - from[0]) * share,
		from[1] + (to[1] - from[1]) * share,
	]
}

function step({ from, heading, length }: StepParams): TownPoint {
	return [from[0] + heading[0] * length, from[1] + heading[1] * length]
}

function heading(path: TownPath): TownPoint {
	const from = path[0]
	const to = path[path.length - 1]
	const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
	return [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
}

/** Way out of the middle at an angle, as long as the flattened ring is there. */
function ray(angle: number): TownPoint {
	return [Math.cos(angle), Math.sin(angle) * FLATTENING]
}

/** Distance from the middle with the flattening undone. */
function spread([across, up]: TownPoint): number {
	return Math.hypot(across, up / FLATTENING)
}

function angle([across, up]: TownPoint): number {
	return Math.atan2(up / FLATTENING, across)
}

function length(path: TownPath): number {
	let total = 0
	for (let i = 1; i < path.length; i++)
		total += Math.hypot(
			path[i][0] - path[i - 1][0],
			path[i][1] - path[i - 1][1],
		)
	return total
}

function pointAt({ path, length: target }: PathPointParams): TownPoint {
	let left = target
	for (let i = 1; i < path.length; i++) {
		const [from, to] = [path[i - 1], path[i]]
		const piece = Math.hypot(to[0] - from[0], to[1] - from[1])
		if (left <= piece && piece)
			return between({ from, to, share: Math.max(0, left / piece) })
		left -= piece
	}
	return path[path.length - 1]
}

function distance({ point, path }: PathDistanceParams): number {
	let least = Number.POSITIVE_INFINITY
	for (let i = 1; i < path.length; i++) {
		const [from, to] = [path[i - 1], path[i]]
		const along = [to[0] - from[0], to[1] - from[1]]
		const off = [point[0] - from[0], point[1] - from[1]]
		const size = along[0] ** 2 + along[1] ** 2
		const share = size
			? Math.min(1, Math.max(0, (off[0] * along[0] + off[1] * along[1]) / size))
			: 0
		least = Math.min(
			least,
			Math.hypot(off[0] - share * along[0], off[1] - share * along[1]),
		)
	}
	return least
}

/** Where a path crosses a straight line, if it does. */
function crossing({ path, from, to }: CrossingParams): TownPoint | null {
	const [runX, runY] = [to[0] - from[0], to[1] - from[1]]
	for (let i = 1; i < path.length; i++) {
		const [a, b] = [path[i - 1], path[i]]
		const [alongX, alongY] = [b[0] - a[0], b[1] - a[1]]
		const turn = runX * alongY - runY * alongX
		if (!turn) continue
		const [offX, offY] = [a[0] - from[0], a[1] - from[1]]
		const share = (offX * alongY - offY * alongX) / turn
		const along = (offX * runY - offY * runX) / turn
		if (share >= 0 && share <= 1 && along >= 0 && along <= 1)
			return between({ from, to, share })
	}
	return null
}

/** A gently curved path between two places. */
function bend({ from, to, bow }: BendParams): TownPoint[] {
	const middle: TownPoint = [
		(from[0] + to[0]) / 2 - (to[1] - from[1]) * bow,
		(from[1] + to[1]) / 2 + (to[0] - from[0]) * bow,
	]
	const pieces = Math.max(1, Math.round(length([from, to]) / BEND_PIECE))
	return Array.from({ length: pieces + 1 }, (_, k) => {
		const share = k / pieces
		return between({
			from: between({ from, to: middle, share }),
			to: between({ from: middle, to, share }),
			share,
		})
	})
}

export const PLANE = {
	between,
	step,
	heading,
	ray,
	spread,
	angle,
	length,
	pointAt,
	distance,
	crossing,
	bend,
}
