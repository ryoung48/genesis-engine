import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import { PLATE_CURVES } from "@/model/geography/distributed/lines"
import type {
	Arc,
	CellPairParams,
	Corner,
	Edge,
	LinkParams,
	NextStepParams,
	PlanNetParams,
	PlateNet,
	Step,
	WalkParams,
} from "@/model/geography/distributed/net/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const N = DISTRIBUTED_CONFIG.net
const NET_SALT = 0xd101

function scatter(rng: () => number): Vec3[] {
	const count = Math.round(MATH.within({ range: N.plates, at: rng() }))
	const seeds: Vec3[] = []
	for (let i = 0; i < count; i++) {
		const spots = Array.from({ length: N.looks }, () => {
			const at = SWELLS.randomPoint(rng)
			return {
				at,
				gapKm: seeds.reduce(
					(least, seed) => Math.min(least, SWELLS.apartKm({ a: at, b: seed })),
					Infinity,
				),
			}
		})
		seeds.push(
			spots.reduce((best, spot) => (spot.gapKm > best.gapKm ? spot : best)).at,
		)
	}
	return seeds
}

function cornersOf(seeds: Vec3[]): Corner[] {
	const corners: Corner[] = []
	const n = seeds.length
	for (let a = 0; a < n; a++)
		for (let b = a + 1; b < n; b++)
			for (let c = b + 1; c < n; c++) {
				const axis = VEC3.unit(
					VEC3.cross({
						a: seeds[b].map((x, i) => x - seeds[a][i]) as Vec3,
						b: seeds[c].map((x, i) => x - seeds[a][i]) as Vec3,
					}),
				)
				for (const side of [-1, 1]) {
					const at = axis.map((x) => side * x) as Vec3
					const reach = VEC3.dot({ a: at, b: seeds[a] })
					if (
						seeds.every(
							(seed, i) =>
								i === a ||
								i === b ||
								i === c ||
								VEC3.dot({ a: at, b: seed }) < reach,
						)
					)
						corners.push({ at, cells: [a, b, c] })
				}
			}
	return corners
}

function pairKey({ a, b }: CellPairParams): string {
	return a < b ? `${a}:${b}` : `${b}:${a}`
}

function edgesOf(corners: Corner[]): Map<string, Edge> {
	const edges = new Map<string, Edge>()
	corners.forEach(({ cells }, id) => {
		for (const [a, b] of [
			[cells[0], cells[1]],
			[cells[0], cells[2]],
			[cells[1], cells[2]],
		]) {
			const key = pairKey({ a, b })
			const edge = edges.get(key)
			if (edge) edge.corners.push(id)
			else edges.set(key, { key, corners: [id], cells: [a, b] })
		}
	})
	return new Map(
		[...edges].filter(([, { corners: ends }]) => ends.length === 2),
	)
}

function plan({ seed }: PlanNetParams): PlateNet {
	const rng = RNG.makeRng((seed ^ NET_SALT) >>> 0)
	const seeds = scatter(rng)
	const corners = cornersOf(seeds)
	const edges = edgesOf(corners)
	const used = new Set<string>()
	const drawn = new Map<number, Vec3[]>()
	const lengthOf = ({ from, to }: Step) =>
		SWELLS.apartKm({ a: corners[from].at, b: corners[to].at })

	const next = ({ step, keepOver }: NextStepParams): Step | null => {
		const { over, under, to } = step
		const third = corners[to].cells.find((id) => id !== over && id !== under)
		if (third === undefined) return null
		const options = [
			{ over, under: third },
			{ over: third, under },
		]
		for (const sides of keepOver ? options : options.reverse()) {
			const edge = edges.get(pairKey({ a: sides.over, b: sides.under }))
			if (!edge || used.has(edge.key) || !edge.corners.includes(to)) continue
			const far = edge.corners.find((id) => id !== to)
			if (far === undefined) continue
			return { ...sides, from: to, to: far, key: edge.key }
		}
		return null
	}

	const walk = ({ step, lengthKm }: WalkParams): Step[] => {
		const steps = [step]
		const seen = new Set([step.from, step.to])
		used.add(step.key)
		let km = lengthOf(step)
		const extend = (front: boolean): boolean => {
			const { over, ...end } = front ? steps[steps.length - 1] : steps[0]
			const lately = front
				? steps.slice(-N.mostSame)
				: steps.slice(0, N.mostSame)
			const found = next({
				step: front
					? { ...end, over }
					: { ...end, over, from: end.to, to: end.from },
				keepOver:
					rng() < N.keepOver &&
					lately.filter((other) => other.over === over).length < N.mostSame,
			})
			if (!found || seen.has(found.to)) return false
			seen.add(found.to)
			used.add(found.key)
			km += lengthOf(found)
			if (front) steps.push(found)
			else steps.unshift({ ...found, from: found.to, to: found.from })
			return true
		}
		let front = true
		let stuck = 0
		while (km < lengthKm && stuck < 2) {
			if (extend(front)) {
				stuck = 0
				if (rng() < 0.5) front = !front
				continue
			}
			stuck++
			front = !front
		}
		if (drawn.size > 0)
			for (const side of [true, false])
				for (let i = 0; i < N.reachOn; i++) {
					const end = side ? steps[steps.length - 1].to : steps[0].from
					if (drawn.has(end) || !extend(side)) break
				}
		return steps
	}

	const linked = ({ corner, points }: LinkParams): Vec3[] => {
		const line = drawn.get(corner)
		const end = corners[corner].at
		if (!line) return points
		const at = line.reduce((best, spot) =>
			SWELLS.apartKm({ a: spot, b: end }) < SWELLS.apartKm({ a: best, b: end })
				? spot
				: best,
		)
		return points.map((point) => (point === end ? at : point))
	}

	const arcs: Arc[] = []
	let left = MATH.within({ range: N.arcsKm, at: rng() })
	while (left > 0) {
		const free = [...edges.values()].filter(({ key }) => !used.has(key))
		const touching = free.filter(({ corners: ends }) =>
			ends.some((id) => drawn.has(id)),
		)
		const pool =
			touching.length > 0 && arcs.length >= N.roots && rng() < N.linked
				? touching
				: free
		if (pool.length === 0) break
		const lines = arcs.flatMap(({ track }) => track.points)
		const roomKm = ({ corners: [a] }: Edge) =>
			lines.reduce(
				(least, { at }) =>
					Math.min(least, SWELLS.apartKm({ a: at, b: corners[a].at })),
				Infinity,
			)
		const drawEdge = () => pool[Math.floor(rng() * pool.length)]
		const edge =
			arcs.length < N.roots
				? Array.from({ length: N.rootLooks }, drawEdge).reduce((best, spot) =>
						roomKm(spot) > roomKm(best) ? spot : best,
					)
				: drawEdge()
		const flip = rng() < 0.5
		const [over, under] = flip ? edge.cells : [...edge.cells].reverse()
		const [from, to] = edge.corners
		const steps = walk({
			step: { from, to, over, under, key: edge.key },
			lengthKm: MATH.within({ range: N.lengthKm, at: rng() ** N.shortPower }),
		})
		const ends = [steps[0].from, steps[steps.length - 1].to]
		let points = [
			corners[steps[0].from].at,
			...steps.flatMap((step) => {
				const [a, b] = [corners[step.from].at, corners[step.to].at]
				const middle = VEC3.slerp({ from: a, to: b, fraction: 0.5 })
				return [
					WALKS.stride({
						at: middle,
						along: WALKS.toward({ from: middle, to: seeds[step.under] }),
						km: N.bulge * lengthOf(step),
					}).at,
					b,
				]
			}),
		]
		const { at } = corners[steps[0].from]
		const side = VEC3.dot({
			a: VEC3.cross({ a: at, b: points[1] }),
			b: seeds[steps[0].over],
		})
		if (side < 0) {
			points = points.reverse()
			steps.reverse()
		}
		for (const corner of ends) points = linked({ corner, points })
		const track = PLATE_CURVES.through({ points, smoothKm: N.smoothKm })
		const line = track.points.map(({ at: spot }) => spot)
		steps
			.flatMap(({ from: a, to: b }) => [a, b])
			.forEach((corner) => {
				if (!drawn.has(corner)) drawn.set(corner, line)
			})
		const owner = track.points.map(({ at: spot }) => {
			let best = 0
			let nearest = Infinity
			steps.forEach(({ from: a, to: b }, i) => {
				const middle = VEC3.slerp({
					from: corners[a].at,
					to: corners[b].at,
					fraction: 0.5,
				})
				const km = SWELLS.apartKm({ a: spot, b: middle })
				if (km >= nearest) return
				nearest = km
				best = i
			})
			return steps[best]
		})
		arcs.push({
			track,
			overs: owner.map(({ over: id }) => id),
			unders: owner.map(({ under: id }) => id),
			lane: arcs.length,
		})
		left -= track.lengthKm
	}
	return {
		seeds,
		arcs,
		quiet: [...edges.values()]
			.filter(({ key }) => !used.has(key))
			.map(({ corners: [a, b] }) =>
				PLATE_CURVES.through({
					points: [corners[a].at, corners[b].at],
					smoothKm: 0,
				}),
			),
	}
}

export const PLATE_NET = { plan }
