import { expect, it } from "vitest"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { RIVER_MOUTHS } from "@/ui/genesis/renderer/river-mouths"

const FLOW = { minFlow: 100, maxFlow: 10_000 }
const STEP = 0.45
const COLUMNS = 50
const ROWS = 11
// Land at the south pole, which leaves the water in the band small enough to count as a lake
const FAR_REGIONS = 60_000
const REGIONS = COLUMNS * ROWS + FAR_REGIONS
const regionAt = (column: number, row: number) => row * COLUMNS + column

// A band of square regions along the equator, with water in the given columns
function groundWith(isWater: (column: number) => boolean) {
	const r_xyz = new Float32Array(3 * REGIONS)
	const isLand = new Uint8Array(REGIONS)
	const adjOffset = new Int32Array(REGIONS + 1)
	const adjacent: number[] = []
	for (let row = 0; row < ROWS; row++)
		for (let column = 0; column < COLUMNS; column++) {
			const region = regionAt(column, row)
			const lon = (column * STEP * Math.PI) / 180
			const lat = ((row - (ROWS - 1) / 2) * STEP * Math.PI) / 180
			r_xyz.set(
				[
					Math.cos(lat) * Math.cos(lon),
					Math.cos(lat) * Math.sin(lon),
					Math.sin(lat),
				],
				3 * region,
			)
			isLand[region] = isWater(column) ? 0 : 1
			if (column > 0) adjacent.push(region - 1)
			if (column < COLUMNS - 1) adjacent.push(region + 1)
			if (row > 0) adjacent.push(region - COLUMNS)
			if (row < ROWS - 1) adjacent.push(region + COLUMNS)
			adjOffset[region + 1] = adjacent.length
		}
	for (let region = COLUMNS * ROWS; region < REGIONS; region++) {
		r_xyz[3 * region + 2] = -1
		isLand[region] = 1
		adjOffset[region + 1] = adjacent.length
	}
	return {
		mesh: {
			numRegions: REGIONS,
			r_xyz,
			adjOffset,
			adjList: Int32Array.from(adjacent),
		},
		isLand,
	}
}

const line = (columns: number, end = 0): RiverVertex[] =>
	Array.from({ length: columns }, (_, i) => [
		(i + (i === columns - 1 ? end : 0)) * STEP,
		0,
		FLOW.maxFlow,
		1,
		1,
	])

function trace(lines: RiverVertex[][], isWater: (column: number) => boolean) {
	const ground = groundWith(isWater)
	return RIVER_MOUTHS.trace({ rivers: { lines, ...FLOW }, ground }).map(
		(strand) => ({
			...strand,
			wet: strand.regions.map((region) => !ground.isLand[region]),
		}),
	)
}

it("leaves a river over land as it is", () => {
	const [river] = trace([line(30)], () => false)
	expect(river.opacities.every((opacity) => opacity === 1)).toBe(true)
})

it("widens a river into the sea and fades it out there", () => {
	const isSea = (column: number) => column >= 29
	const [river] = trace([line(30)], isSea)
	const [inland] = trace([line(30)], () => false)
	const shore = river.wet.indexOf(true)
	expect(shore).toBeGreaterThan(0)
	expect(river.halfWidths[shore]).toBeGreaterThan(
		1.3 * inland.halfWidths[shore],
	)
	expect(river.opacities[shore - 1]).toBe(1)
	expect(river.opacities.at(-1)).toBeCloseTo(0)
})

it("draws nothing across the middle of a lake", () => {
	const [river] = trace([line(40)], (column) => column >= 15 && column < 22)
	const first = river.wet.indexOf(true)
	const last = river.wet.lastIndexOf(true)
	expect(river.opacities[(first + last) >> 1]).toBe(0)
	expect(river.opacities[0]).toBe(1)
	expect(river.opacities.at(-1)).toBe(1)
	expect(river.halfWidths.every(Number.isFinite)).toBe(true)
})

it("carries a mouth that stops just short of the sea into it", () => {
	const isSea = (column: number) => column >= 30
	const [near] = trace([line(30, 0.3)], isSea)
	const [far] = trace([line(30)], isSea)
	expect(near.wet.at(-1)).toBe(true)
	expect(far.wet.at(-1)).toBe(false)
	expect(far.opacities.at(-1)).toBe(1)
})

it("draws no river across a spit between two parts of one lake", () => {
	const lake = (column: number) => column >= 15 && column < 22
	const spit = regionAt(18, (ROWS - 1) / 2)
	const ground = groundWith(lake)
	ground.isLand[spit] = 1
	const rivers = { lines: [line(40)], ...FLOW }
	const strands = RIVER_MOUTHS.trace({ rivers, ground })
	const onSpit = strands.flatMap(({ regions, opacities }) =>
		opacities.filter((_, i) => regions[i] === spit),
	)
	expect(Math.max(0, ...onSpit)).toBeCloseTo(0)
	expect(strands.some(({ opacities }) => opacities[0] === 1)).toBe(true)
	expect(strands.some(({ opacities }) => opacities.at(-1) === 1)).toBe(true)
})

it("leaves out a branch that runs from a lake into a river feeding the same lake", () => {
	const isLake = (column: number) => column < 10
	const river = line(30).reverse()
	const [lon, lat] = river[10]
	const branch: RiverVertex[] = [
		[9 * STEP, 2 * STEP, FLOW.minFlow, 1, 1],
		[14 * STEP, 2 * STEP, FLOW.minFlow, 1, 1],
		[lon, lat, FLOW.minFlow, 1, 1],
	]
	expect(trace([river, branch], isLake)).toHaveLength(1)
	expect(trace([river, branch], () => false)).toHaveLength(2)
})
