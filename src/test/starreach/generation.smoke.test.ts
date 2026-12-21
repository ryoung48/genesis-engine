import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { HOMES } from "@/model/starreach/generation/homes"
import { HYPERLANES } from "@/model/starreach/generation/hyperlanes"
import type { HyperlaneConfig } from "@/model/starreach/generation/hyperlanes/types"
import { PLACEMENT } from "@/model/starreach/generation/placement"
import type {
	GalaxyShapeRow,
	PlacementConfig,
	SystemPositions,
} from "@/model/starreach/generation/placement/types"
import { RNG } from "@/model/shared/random/rng"

const GENERATED = "src/model/starreach/tables/generated"
const SEEDS = 20
const ANGLE_BINS = 36
const RADIAL_BINS = 5

const shapes = (
	JSON.parse(readFileSync(`${GENERATED}/galaxy-shapes.json`, "utf8")) as {
		shapes: GalaxyShapeRow[]
	}
).shapes
const sizeFile = JSON.parse(
	readFileSync(`${GENERATED}/galaxy-size.json`, "utf8"),
) as {
	scenario: (HyperlaneConfig & {
		numStars: number
		radius: number
		numEmpireDefault: number
	})[]
	constants: (HyperlaneConfig & {
		galaxyGenerationRelaxIterations: number
		galaxyGenerationCenterDummyPoints: number
	})[]
}
const size = sizeFile.scenario[0]!
const constants = sizeFile.constants[0]!

const hyperlaneConfig: HyperlaneConfig = {
	maxHyperlaneDistance: size.maxHyperlaneDistance,
	homeSystemPartitions: size.homeSystemPartitions,
	openSpacePartitions: size.openSpacePartitions,
	hyperlaneGenRemovedMaxDist: constants.hyperlaneGenRemovedMaxDist,
	hyperlaneGenRemoveTooManyEdges: constants.hyperlaneGenRemoveTooManyEdges,
}

function placementConfig(shape: GalaxyShapeRow): PlacementConfig {
	return {
		shape,
		radius: size.radius,
		systemCount: size.numStars,
		relaxIterations: constants.galaxyGenerationRelaxIterations,
		dummyPoints: constants.galaxyGenerationCenterDummyPoints,
		maxHyperlaneDistance: size.maxHyperlaneDistance,
	}
}

function generate({ shape, seed }: { shape: GalaxyShapeRow; seed: number }) {
	for (let attempt = 0; attempt < 5; attempt++) {
		const rng = RNG.createRng({ seed: seed + attempt })
		const positions = PLACEMENT.generate({ config: placementConfig(shape), rng })
		const homes = HOMES.select({
			config: { count: size.numEmpireDefault, spacing: shape.countries },
			positions,
			rng,
		})
		if (!homes) continue
		const graph = HYPERLANES.build({
			config: hyperlaneConfig,
			positions,
			homes,
			rng,
			coreRadius: PLACEMENT.emptyCoreRadius({ config: placementConfig(shape) }),
		})
		return { positions, homes, graph, rerolls: attempt }
	}
	throw new Error(`no valid galaxy for ${shape.id} seed ${seed}`)
}

function minPairDistance({ positions }: { positions: SystemPositions }) {
	let min = Infinity
	const n = positions.x.length
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++)
			min = Math.min(
				min,
				Math.hypot(
					positions.x[i]! - positions.x[j]!,
					positions.y[i]! - positions.y[j]!,
				),
			)
	return min
}

function componentCount({
	offset,
	list,
}: {
	offset: Int32Array
	list: Int32Array
}) {
	const n = offset.length - 1
	const seen = new Uint8Array(n)
	let components = 0
	for (let s = 0; s < n; s++) {
		if (seen[s]) continue
		components++
		const stack = [s]
		seen[s] = 1
		while (stack.length) {
			const v = stack.pop()!
			for (let k = offset[v]!; k < offset[v + 1]!; k++) {
				const w = list[k]!
				if (!seen[w]) {
					seen[w] = 1
					stack.push(w)
				}
			}
		}
	}
	return components
}

function countPeaks({
	positions,
	shape,
}: {
	positions: SystemPositions
	shape: GalaxyShapeRow
}) {
	const arms = shape.arms!
	const hist = new Array<number>(ANGLE_BINS).fill(0)
	for (let i = 0; i < positions.x.length; i++) {
		const r = Math.hypot(positions.x[i]!, positions.y[i]!) / size.radius
		if (r < 0.4 || r > 0.9) continue
		let deg =
			(Math.atan2(positions.y[i]!, positions.x[i]!) * 180) / Math.PI -
			arms.tightnessWinding * r * 360
		deg = ((deg % 360) + 360) % 360
		hist[Math.floor((deg / 360) * ANGLE_BINS) % ANGLE_BINS]!++
	}
	const smooth = hist.map(
		(_, i) =>
			(hist[(i + ANGLE_BINS - 1) % ANGLE_BINS]! +
				2 * hist[i]! +
				hist[(i + 1) % ANGLE_BINS]!) /
			4,
	)
	const mean = smooth.reduce((a, b) => a + b, 0) / ANGLE_BINS
	const above = smooth.map((v) => v > mean)
	let peaks = 0
	for (let i = 0; i < ANGLE_BINS; i++)
		if (above[i] && !above[(i + ANGLE_BINS - 1) % ANGLE_BINS]) peaks++
	return peaks
}

function radialDensity({ positions }: { positions: SystemPositions }) {
	const counts = new Array<number>(RADIAL_BINS).fill(0)
	for (let i = 0; i < positions.x.length; i++) {
		const r = Math.hypot(positions.x[i]!, positions.y[i]!) / size.radius
		counts[Math.min(RADIAL_BINS - 1, Math.floor(r * RADIAL_BINS))]!++
	}
	return counts.map((c, b) => {
		const inner = b / RADIAL_BINS
		const outer = (b + 1) / RADIAL_BINS
		return c / (Math.PI * size.radius ** 2 * (outer ** 2 - inner ** 2))
	})
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

describe("starreach generation: placement, homes, hyperlanes", () => {
	const report: Record<string, unknown> = {}

	for (const shape of shapes) {
		it(`${shape.id}: ${SEEDS} seeds`, { timeout: 300_000 }, () => {
			const meanDegrees: number[] = []
			const meanLengths: number[] = []
			const laneCounts: number[] = []
			const peakCounts: number[] = []
			const insideHalf: number[] = []
			const homePartitionSizes: number[] = []
			const rerolls: number[] = []
			const over50: number[] = []
			const bridgeEdges: number[] = []
			const densities: number[][] = []
			const homeMinDist: number[] = []
			const t0 = performance.now()

			for (let seed = 1; seed <= SEEDS; seed++) {
				const { positions, homes, graph, rerolls: rr } = generate({ shape, seed })
				const n = positions.x.length
				expect(n).toBe(size.numStars)
				for (let i = 0; i < n; i++)
					expect(
						Math.hypot(positions.x[i]!, positions.y[i]!),
					).toBeLessThanOrEqual(size.radius + 1e-6)
				const coreRadius = PLACEMENT.emptyCoreRadius({ config: placementConfig(shape) })
				for (let i = 0; i < n; i++)
					expect(
						Math.hypot(positions.x[i]!, positions.y[i]!),
					).toBeGreaterThanOrEqual(coreRadius)
				for (let l = 0; l < graph.laneCount; l++) {
					const a = graph.lanes[l * 2]!
					const b = graph.lanes[l * 2 + 1]!
					const ax = positions.x[a]!
					const ay = positions.y[a]!
					const dx = positions.x[b]! - ax
					const dy = positions.y[b]! - ay
					const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
					expect(Math.hypot(ax + t * dx, ay + t * dy)).toBeGreaterThanOrEqual(coreRadius)
				}
				expect(minPairDistance({ positions })).toBeGreaterThanOrEqual(
					shape.starsMinDist - 1e-6,
				)

				expect(homes.length).toBe(size.numEmpireDefault)
				const minHomeSq = shape.countries.minSqDistBetween
				let homeMin = Infinity
				for (let i = 0; i < homes.length; i++)
					for (let j = i + 1; j < homes.length; j++)
						homeMin = Math.min(
							homeMin,
							Math.hypot(
								positions.x[homes[i]!]! - positions.x[homes[j]!]!,
								positions.y[homes[i]!]! - positions.y[homes[j]!]!,
							),
						)
				expect(homeMin).toBeGreaterThanOrEqual(Math.sqrt(minHomeSq) - 1e-6)
				homeMinDist.push(homeMin)

				expect(
					componentCount({
						offset: graph.laneAdjOffset,
						list: graph.laneAdjList,
					}),
				).toBe(1)
				let totalLength = 0
				let long = 0
				for (let l = 0; l < graph.laneCount; l++) {
					const a = graph.lanes[l * 2]!
					const b = graph.lanes[l * 2 + 1]!
					const len = Math.hypot(
						positions.x[a]! - positions.x[b]!,
						positions.y[a]! - positions.y[b]!,
					)
					totalLength += len
					if (len > hyperlaneConfig.maxHyperlaneDistance) long++
				}
				expect(long).toBe(0)
				over50.push(long)
				meanLengths.push(totalLength / graph.laneCount)
				meanDegrees.push((2 * graph.laneCount) / n)
				laneCounts.push(graph.laneCount)
				bridgeEdges.push(
					graph.laneAdjList.length === 0 ? 0 : graph.laneCount - n + 1,
				)

				const partitionSizes = new Map<number, number>()
				for (const p of graph.partitionOf)
					partitionSizes.set(p, (partitionSizes.get(p) ?? 0) + 1)
				for (let h = 0; h < homes.length; h++) {
					const s = partitionSizes.get(h)!
					expect(s).toBeGreaterThanOrEqual(
						hyperlaneConfig.homeSystemPartitions.minSystems,
					)
					expect(s).toBeLessThanOrEqual(
						hyperlaneConfig.homeSystemPartitions.maxSystems,
					)
					homePartitionSizes.push(s)
				}
				rerolls.push(rr)

				const dens = radialDensity({ positions })
				densities.push(dens)
				let inside = 0
				for (let i = 0; i < n; i++)
					if (Math.hypot(positions.x[i]!, positions.y[i]!) < size.radius / 2)
						inside++
				insideHalf.push(inside / n)

				if (shape.id.startsWith("spiral_")) {
					const peaks = countPeaks({ positions, shape })
					peakCounts.push(peaks)
					expect(peaks).toBe(shape.numArms)
				}
				if (shape.id === "ring") expect(inside / n).toBeLessThan(0.05)
				if (shape.id === "elliptical" || shape.id === "starburst")
					expect(dens[2]!).toBeGreaterThan(dens[RADIAL_BINS - 1]!)
			}

			const meanDensity = Array.from({ length: RADIAL_BINS }, (_, b) =>
				mean(densities.map((d) => d[b]!)),
			)
			if (shape.id === "elliptical" || shape.id === "starburst")
				for (let b = 3; b < RADIAL_BINS; b++)
					expect(meanDensity[b]!).toBeLessThan(meanDensity[b - 1]!)

			report[shape.id] = {
				seeds: SEEDS,
				meanLaneDegree: mean(meanDegrees),
				meanLaneLength: mean(meanLengths),
				meanLaneCount: mean(laneCounts),
				meanFractionInsideHalfRadius: mean(insideHalf),
				meanRadialDensityPerBin: meanDensity,
				minHomeDistance: Math.min(...homeMinDist),
				homePartitionSize: {
					min: Math.min(...homePartitionSizes),
					mean: mean(homePartitionSizes),
					max: Math.max(...homePartitionSizes),
				},
				peaks: peakCounts,
				homeRerolls: rerolls.reduce((a, b) => a + b, 0),
				lanesOverCap: over50.reduce((a, b) => a + b, 0),
				meanCyclomaticExtraEdges: mean(bridgeEdges),
				secondsPerSeed: (performance.now() - t0) / 1000 / SEEDS,
			}
			mkdirSync("stats/starreach", { recursive: true })
			writeFileSync(
				"stats/starreach/generation.json",
				JSON.stringify(report, null, 2),
			)
		})
	}
})
