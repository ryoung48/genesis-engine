import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { HEIGHT_SCALE } from "@/model/geography/terrain/height-scale"
import { LAKES } from "@/model/geography/terrain/lakes"
import { CELL_FIELD } from "@/model/geography/terrain/local-terrain/cell-field"
import type {
	CellsOfParams,
	Ground,
	GroundCells,
	GroundParams,
	GroundPoint,
	GroundSpot,
	ReadParams,
	SpotAtParams,
} from "@/model/geography/terrain/local-terrain/ground/types"
import { LANDMARKS } from "@/model/geography/terrain/local-terrain/landmarks"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import { SPATIAL_BINS } from "@/model/geography/terrain/local-terrain/spatial-bins"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { MATH } from "@/model/shared/math/core"

const WATER = { none: 0, sea: 1, lake: 2 } as const
// Reach of a cell's say over the ground, in cell spacings
const REACH = 1.9
const LAND_ROUNDS = 4
const SEA_ROUNDS = 2
const LOWEST_LAND_KM = 0.002
const MAX_DEPTH_KM = 10
const DEFAULT_TOP_M = 6000
// Relief inside a cell against the slope to its neighbours, in m per km: 45 m on a plain, 2.1 km beside the steepest
const RELIEF = { plain: 0.045, range: 2.1, slope: 26, mountains: 0.75 }
const RELIEF_SHARE = { flat: 0.6, marsh: 0.3, plateau: 0.6, softRock: 0.6 }
// Relief against the slope of a 1 km2 stream, from the height a valley network of this erosion law gains over a cell
const RELIEF_PER_STEEPNESS = 3.6
// A valley floor lies this share of a place's relief below its mean height
const FLOOR_SHARE = 0.42
const STEP = 8
// Bends the field, so the round footprint of a cell never shows
const BEND = { reach: 0.33, frequency: 0.55 }

const topography = CLASSIFICATION.genesisTopographyLabels
const topoCode = Object.fromEntries(
	topography.map((label, code) => [label, code]),
) as Record<(typeof topography)[number], number>
const wetLakes = new Set([
	LAKES.kindCode.fresh,
	LAKES.kindCode.salt,
	LAKES.kindCode.brackish,
])
const softRocks = new Set([ROCKS.code.young, ROCKS.code.salt])

function cellsOf({ world }: CellsOfParams): GroundCells {
	const { mesh, rivers, params } = world
	const count = mesh.numRegions
	const spacing = Math.sqrt((4 * Math.PI) / count)
	const maxElevKm = (params.maxElevation ?? DEFAULT_TOP_M) / 1000
	const water = new Uint8Array(count)
	const lakeKm = new Float32Array(count)
	const heights = Float32Array.from(world.elevation_km)
	for (let cell = 0; cell < count; cell++) {
		if (!world.isLand[cell])
			water[cell] = wetLakes.has(rivers.lakeKind[cell])
				? WATER.lake
				: rivers.lakeKind[cell] === LAKES.kindCode.pan
					? WATER.none
					: WATER.sea
		if (water[cell] === WATER.sea) continue
		if (water[cell] === WATER.lake)
			lakeKm[cell] = Math.max(
				LOWEST_LAND_KM,
				HEIGHT_SCALE.elevToHeightKm({
					elev: rivers.waterLevel[cell],
					maxElevKm,
					maxDepthKm: MAX_DEPTH_KM,
				}),
			)
		heights[cell] = Math.max(
			LOWEST_LAND_KM,
			water[cell] === WATER.lake ? lakeKm[cell] : heights[cell],
		)
	}
	const reach = REACH * spacing
	const reliefKm = new Float32Array(count)
	const runoff = new Float32Array(count)
	const cellKm2 = spacing * spacing * params.planetRadiusKm ** 2
	for (let cell = 0; cell < count; cell++) {
		if (water[cell] === WATER.sea) continue
		runoff[cell] += rivers.flow[cell]
		const target = rivers.drainTarget[cell]
		if (target >= 0) runoff[target] -= rivers.flow[cell]
		let squares = 0
		let beside = 0
		for (let i = mesh.adjOffset[cell]; i < mesh.adjOffset[cell + 1]; i++) {
			const other = mesh.adjList[i]
			if (water[other] === WATER.sea) continue
			const rise =
				(1000 * (heights[other] - heights[cell])) /
				(mesh.neighborDist[i] * params.planetRadiusKm)
			squares += rise * rise
			beside++
		}
		const slope = beside ? Math.sqrt(squares / beside) : 0
		let relief =
			RELIEF.plain + RELIEF.range * (1 - Math.exp(-slope / RELIEF.slope))
		const kind = world.topography[cell]
		if (kind === topoCode.mountains) relief = Math.max(relief, RELIEF.mountains)
		if (kind === topoCode.flat) relief *= RELIEF_SHARE.flat
		if (kind === topoCode.marsh) relief *= RELIEF_SHARE.marsh
		if (kind === topoCode.plateau) relief *= RELIEF_SHARE.plateau
		if (world.rock && softRocks.has(world.rock[cell]))
			relief *= RELIEF_SHARE.softRock
		reliefKm[cell] = relief
	}
	for (let cell = 0; cell < count; cell++)
		runoff[cell] = Math.max(0, runoff[cell]) / cellKm2
	const fit = (sea: boolean) =>
		CELL_FIELD.fit({
			mesh,
			values: heights,
			include: water.map((kind) => ((kind === WATER.sea) === sea ? 1 : 0)),
			reach,
			rounds: sea ? SEA_ROUNDS : LAND_ROUNDS,
		})
	const xyz = Float32Array.from(mesh.r_xyz)
	return {
		xyz,
		water,
		spacing,
		landKm: fit(false),
		seaKm: fit(true),
		lakeKm,
		reliefKm,
		runoff,
		marks: LANDMARKS.of({ world }),
		bins: SPATIAL_BINS.build({ points: xyz, itemOf: (cell) => cell }),
	}
}

// What the cells around a point make of it. Reads nothing else, so two windows that share a point agree on it
function read({ cells, noise, near, x, y, z, out }: ReadParams): void {
	const { xyz, water, spacing } = cells
	const kernelReach2 = (REACH * spacing) ** 2
	const f = 1 / spacing
	const bendF = f * BEND.frequency
	const bend = BEND.reach * spacing
	const [u, v, w] = [x * bendF, y * bendF, z * bendF]
	const px = x + bend * noise.shape.fbm(u, v, w, 4, 0.55)
	const py = y + bend * noise.shape.fbm(u + 17, v + 5, w, 4, 0.55)
	const pz = z + bend * noise.shape.fbm(u, v + 29, w + 13, 4, 0.55)
	let landSum = 0
	let landShare = 0
	let seaSum = 0
	let seaShare = 0
	let lakeSum = 0
	let lakeShare = 0
	let total = 0
	let inland = 0
	let lake = 0
	let relief = 0
	let runoff = 0
	for (const cell of near) {
		const dx = xyz[3 * cell] - px
		const dy = xyz[3 * cell + 1] - py
		const dz = xyz[3 * cell + 2] - pz
		const share = CELL_FIELD.kernel(
			(dx * dx + dy * dy + dz * dz) / kernelReach2,
		)
		if (share <= 0) continue
		const vote = share * share * share
		total += vote
		if (water[cell] === WATER.sea) {
			seaSum += share * cells.seaKm[cell]
			seaShare += share
			inland -= vote
		} else {
			landSum += share * cells.landKm[cell]
			relief += share * cells.reliefKm[cell]
			runoff += share * cells.runoff[cell]
			landShare += share
			inland += vote
		}
		if (water[cell] === WATER.lake) {
			lake += vote
			lakeSum += share * cells.lakeKm[cell]
			lakeShare += share
		} else lake -= vote
	}
	relief = landShare ? relief / landShare : RELIEF.plain
	const rough = Math.min(1, relief)
	const ragged = noise.coast.fbm(x * f * 1.3, y * f * 1.3, z * f * 1.3, 7, 0.55)
	inland = inland / total + ragged * (0.35 + 0.35 * rough)
	lake = lake / total + ragged * 0.35
	const hill = noise.coast.fbm(
		x * f * 1.7 + 3,
		y * f * 1.7,
		z * f * 1.7,
		3,
		0.5,
	)
	const mean = landShare ? landSum / landShare : 0.02
	const land = Math.max(
		0.004,
		mean + hill * 0.4 * relief * Math.min(1, mean / (0.6 * relief + 0.02)),
	)
	const sea = seaShare ? seaSum / seaShare : -0.05
	const steep = Math.min(1, relief / 0.8)
	let target =
		inland > 0
			? land *
					(0.12 * Math.min(1, inland * 4) +
						0.88 * MATH.ramp({ range: [0, 0.75 - 0.45 * steep], x: inland })) +
				0.004 * Math.min(1, inland * 8)
			: Math.min(
					-0.002,
					Math.max(sea, inland * 0.35) *
						MATH.ramp({ range: [0, 0.5], x: -inland }) +
						inland * 0.12,
				)
	const level = lakeShare ? lakeSum / lakeShare : 0
	if (lakeShare && lake > 0) target = level - 0.05 * Math.min(1, lake * 2)
	else if (lakeShare && lake > -0.5)
		target =
			level +
			(Math.max(target, level + 0.01) - level) *
				MATH.ramp({ range: [0, 0.45], x: -lake })
	const patch =
		0.5 + 0.5 * noise.shape.noise3D(x * f * 2.3, y * f * 2.3, z * f * 2.3)
	out.targetKm = target
	out.steepness =
		(relief / RELIEF_PER_STEEPNESS) *
		(0.75 + 0.5 * patch) *
		(inland > 0 ? 1 : 0.6)
	out.inland = inland
	out.lake = lakeShare ? lake : -1
	out.lakeKm = level
	out.runoff = landShare ? runoff / landShare : 0
}

const blank = (): GroundPoint => ({
	targetKm: 0,
	steepness: 0,
	inland: 0,
	lake: 0,
	lakeKm: 0,
	runoff: 0,
})

// The shape the global map gives a window, before any valley is cut
function shape({ cells, noise, lattice, window }: GroundParams): Ground {
	const span = (points: number) =>
		Math.ceil(((points - 1) * window.stride) / STEP) + 1
	const grid: GridSpec = {
		face: window.face,
		i: window.i,
		j: window.j,
		columns: span(window.columns),
		rows: span(window.rows),
		stride: STEP,
	}
	const count = grid.columns * grid.rows
	const layer = () => new Float32Array(count)
	const ground: Ground = {
		grid,
		step: STEP,
		targetKm: layer(),
		steepness: layer(),
		inland: layer(),
		lake: layer(),
		lakeKm: layer(),
		runoff: layer(),
	}
	const { center, reach } = LATTICE.boundsOf({ spec: lattice, grid })
	const near = SPATIAL_BINS.near({
		bins: cells.bins,
		center,
		reach: reach + REACH * cells.spacing * 1.7,
	})
	const marks = LANDMARKS.near({
		marks: cells.marks,
		center,
		reach,
		radiusKm: lattice.radiusKm,
	})
	const points = LATTICE.pointsOf({ spec: lattice, grid, jitter: null })
	const out = blank()
	for (let at = 0; at < count; at++) {
		const x = points[3 * at]
		const y = points[3 * at + 1]
		const z = points[3 * at + 2]
		read({ cells, noise, near, x, y, z, out })
		for (const mark of marks)
			LANDMARKS.raise({ mark, noise, radiusKm: lattice.radiusKm, x, y, z, out })
		ground.targetKm[at] = out.targetKm
		ground.steepness[at] = out.steepness
		ground.inland[at] = out.inland
		ground.lake[at] = out.lake
		ground.lakeKm[at] = out.lakeKm
		ground.runoff[at] = out.runoff
	}
	return ground
}

// The ground at one point, and its valley floor: some way below the mean height, by the relief of the place
function spotAt({ cells, noise, point }: SpotAtParams): GroundSpot {
	const out = blank()
	const [x, y, z] = point
	const near = SPATIAL_BINS.near({
		bins: cells.bins,
		center: point,
		reach: REACH * cells.spacing * 1.7,
	})
	read({ cells, noise, near, x, y, z, out })
	return {
		...out,
		floorKm: Math.max(
			0,
			out.targetKm - FLOOR_SHARE * RELIEF_PER_STEEPNESS * out.steepness,
		),
	}
}

export const GROUND = {
	water: WATER,
	floorShare: FLOOR_SHARE,
	cellsOf,
	shape,
	spotAt,
}
