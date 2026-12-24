import type {
	AdjacentParams,
	ShortcutParams,
	StraightenParams,
} from "@/model/society/infrastructure/trade/routing/search/straighten/types"

function adjacent({ adjOffset, adjList, from, to }: AdjacentParams): boolean {
	for (let slot = adjOffset[from]; slot < adjOffset[from + 1]; slot++) {
		if (adjList[slot] === to) return true
	}
	return false
}

function swapPass({
	path: input,
	r_xyz,
	adjOffset,
	adjList,
	passable,
	stepCost,
}: StraightenParams): number[] {
	const result = input.slice()
	const members = new Set(result)
	const isAdjacent = (from: number, to: number) =>
		adjacent({ adjOffset, adjList, from, to })
	let changed = true
	while (changed) {
		changed = false
		for (let i = 1; i < result.length - 1; i++) {
			const a = result[i - 1]
			const p = result[i]
			const c = result[i + 1]
			const oldCost =
				stepCost({ from: a, to: p }) + stepCost({ from: p, to: c })
			if (isAdjacent(a, c) && stepCost({ from: a, to: c }) <= oldCost) {
				result.splice(i, 1)
				members.delete(p)
				changed = true
				i--
				continue
			}
			const mx = (r_xyz[3 * a] + r_xyz[3 * c]) / 2
			const my = (r_xyz[3 * a + 1] + r_xyz[3 * c + 1]) / 2
			const mz = (r_xyz[3 * a + 2] + r_xyz[3 * c + 2]) / 2
			const offset = (region: number) =>
				(r_xyz[3 * region] - mx) ** 2 +
				(r_xyz[3 * region + 1] - my) ** 2 +
				(r_xyz[3 * region + 2] - mz) ** 2
			let best = offset(p)
			let pick = -1
			for (let slot = adjOffset[a]; slot < adjOffset[a + 1]; slot++) {
				const n = adjList[slot]
				if (n === p || members.has(n) || !passable(n) || !isAdjacent(n, c))
					continue
				const d = offset(n)
				if (
					d < best &&
					stepCost({ from: a, to: n }) + stepCost({ from: n, to: c }) <= oldCost
				) {
					best = d
					pick = n
				}
			}
			if (pick >= 0) {
				members.delete(p)
				members.add(pick)
				result[i] = pick
				changed = true
			}
		}
	}
	return result
}

function shortcutPass({
	path: input,
	r_xyz,
	adjOffset,
	adjList,
	passable,
	stepCost,
	reach,
}: ShortcutParams): number[] {
	const result = input.slice()
	const distance = (from: number, to: number) =>
		Math.hypot(
			r_xyz[3 * from] - r_xyz[3 * to],
			r_xyz[3 * from + 1] - r_xyz[3 * to + 1],
			r_xyz[3 * from + 2] - r_xyz[3 * to + 2],
		)
	let changed = true
	while (changed) {
		changed = false
		const position = new Map(result.map((region, at) => [region, at]))
		for (let i = 0; i < result.length - 2 && !changed; i++) {
			for (let j = Math.min(result.length - 1, i + reach); j >= i + 2; j--) {
				const start = result[i]
				const end = result[j]
				let oldCost = 0
				let oldLength = 0
				for (let k = i; k < j; k++) {
					oldCost += stepCost({ from: result[k], to: result[k + 1] })
					oldLength += distance(result[k], result[k + 1])
				}
				const walk: number[] = []
				let current = start
				let cost = 0
				let length = 0
				let reached = false
				while (walk.length < j - i && cost <= oldCost) {
					let pick = -1
					let best = distance(current, end)
					for (
						let slot = adjOffset[current];
						slot < adjOffset[current + 1];
						slot++
					) {
						const n = adjList[slot]
						const at = position.get(n)
						const outside = at !== undefined && (at <= i || at >= j)
						if (n !== end && (outside || walk.includes(n))) continue
						if (n !== end && !passable(n)) continue
						const d = distance(n, end)
						if (d < best) {
							best = d
							pick = n
						}
					}
					if (pick < 0) break
					cost += stepCost({ from: current, to: pick })
					length += distance(current, pick)
					current = pick
					if (pick === end) {
						reached = true
						break
					}
					walk.push(pick)
				}
				if (reached && cost <= oldCost && length < oldLength - 1e-9) {
					result.splice(i + 1, j - i - 1, ...walk)
					changed = true
					break
				}
			}
		}
	}
	return result
}

function path(params: ShortcutParams): number[] {
	return shortcutPass({ ...params, path: swapPass(params) })
}

export const STRAIGHTEN = { path }
