import { BLEND } from "@/model/geography/terrain/local-terrain/blend"
import { GROUND } from "@/model/geography/terrain/local-terrain/ground"
import type { GroundNoise } from "@/model/geography/terrain/local-terrain/ground/types"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import { STREAMS } from "@/model/geography/terrain/local-terrain/streams"
import type {
	AreaPlan,
	AreaRequest,
	LocalArea,
	LocalSurroundings,
	LocalSurvey,
	LocalTerrainMaker,
	SurveyParams,
	TerrainWindow,
	WindowId,
	WindowStage,
} from "@/model/geography/terrain/local-terrain/types"
import { VALLEYS } from "@/model/geography/terrain/local-terrain/valleys"
import type { CarveStage } from "@/model/geography/terrain/local-terrain/valleys/types"
import { WATERWAYS } from "@/model/geography/terrain/local-terrain/waterways"
import type { CourseContext } from "@/model/geography/terrain/local-terrain/waterways/types"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"

const DEFAULT_TOP_M = 6000
const NOISE_SALT = { shape: 71, coast: 1723 }
// Areas start on the grid the ground is read on, so two areas read it at the same points
const ALIGN = 8

// Half the fade between windows and the ground a window carves beyond it, in lattice points
const FADE = { wide: 128, close: 32 }
const MARGIN = { wide: 32, close: 24 }
const STAGES: Record<WindowStage, readonly CarveStage[]> = {
	wide: [
		{ stride: 8, rounds: 22, bumps: { lengthKm: 17, height: 2.6 } },
		{ stride: 4, rounds: 8, bumps: { lengthKm: 7, height: 0.7 } },
	],
	close: [
		{ stride: 4, rounds: 4, bumps: { lengthKm: 7, height: 0.25 } },
		{ stride: 2, rounds: 5, bumps: { lengthKm: 3.2, height: 0.35 } },
		{ stride: 1, rounds: 4, bumps: { lengthKm: 1.5, height: 0.16 } },
	],
}
const START_STRIDE = 4
// Ground shown beyond an area on each side, in lattice points; the wide windows always reach this far
const SURROUND = 384
const KEPT = { wide: 64, close: 24 }

function survey({ world, rivers }: SurveyParams): LocalSurvey {
	const cells = GROUND.cellsOf({ world })
	return {
		seed: world.params.seed,
		lattice: LATTICE.specOf(world.params.planetRadiusKm),
		topKm: (world.params.maxElevation ?? DEFAULT_TOP_M) / 1000,
		cells,
		waterways: WATERWAYS.build({ world, cells, rivers }),
	}
}

const keyOf = ({ face, column, row }: WindowId) => `${face},${column},${row}`

// The rivers of a world, bent as they are asked for
function coursesOf(survey: LocalSurvey): CourseContext {
	const { seed, lattice, cells, waterways } = survey
	const noise: GroundNoise = {
		shape: new SimplexNoise(seed + NOISE_SALT.shape),
		coast: new SimplexNoise(seed + NOISE_SALT.coast),
	}
	return { waterways, lattice, seed, cells, noise, courses: new Map() }
}

function open(survey: LocalSurvey): LocalTerrainMaker {
	const { seed, lattice, cells, topKm } = survey
	const courses = coursesOf(survey)
	const { noise } = courses
	const kept: Record<WindowStage, Map<string, TerrainWindow>> = {
		wide: new Map(),
		close: new Map(),
	}

	function keep(window: TerrainWindow) {
		const shelf = kept[window.id.stage]
		const key = keyOf(window.id)
		shelf.delete(key)
		shelf.set(key, window)
		for (const oldest of shelf.keys()) {
			if (shelf.size <= KEPT[window.id.stage]) break
			shelf.delete(oldest)
		}
	}

	function carve(id: WindowId): TerrainWindow {
		const { stage, face, column, row } = id
		const beyond = FADE[stage] + MARGIN[stage]
		const across = LATTICE.tile + 2 * beyond
		const window: GridSpec = {
			face,
			i: column * LATTICE.tile - beyond,
			j: row * LATTICE.tile - beyond,
			columns: across + 1,
			rows: across + 1,
			stride: 1,
		}
		const start =
			stage === "wide"
				? null
				: BLEND.mix({
						lattice,
						stage: "wide",
						fade: FADE.wide,
						grid: startOf(window),
						window: windowFor,
					})
		const carved = VALLEYS.carve({
			cells,
			noise,
			lattice,
			courses,
			seed,
			window,
			stages: STAGES[stage],
			start,
		})
		return {
			id,
			...carved,
			push: stage === "wide" ? carved.push : new Float32Array(0),
		}
	}

	const startOf = (window: GridSpec): GridSpec => ({
		...window,
		columns: (window.columns - 1) / START_STRIDE + 2,
		rows: (window.rows - 1) / START_STRIDE + 2,
		stride: START_STRIDE,
	})

	function windowFor(id: WindowId): TerrainWindow {
		const done = kept[id.stage].get(keyOf(id))
		if (done) return done
		const window = carve(id)
		keep(window)
		return window
	}

	function place({ center, size }: AreaRequest): GridSpec {
		const { face, i, j } = LATTICE.placeOn({
			spec: lattice,
			point: center,
			face: LATTICE.faceOf(center),
		})
		const start = (middle: number) =>
			Math.round((middle - size / 2) / ALIGN) * ALIGN
		return {
			face,
			i: start(i),
			j: start(j),
			columns: size + 1,
			rows: size + 1,
			stride: 1,
		}
	}

	function plan(grid: GridSpec): AreaPlan {
		const close = BLEND.under({
			lattice,
			stage: "close",
			fade: FADE.close,
			grid,
		})
		const wide = new Map<string, WindowId>()
		const beyond = FADE.close + MARGIN.close
		for (const { face, column, row } of close) {
			const across = LATTICE.tile + 2 * beyond + 1
			for (const id of BLEND.under({
				lattice,
				stage: "wide",
				fade: FADE.wide,
				grid: startOf({
					face,
					i: column * LATTICE.tile - beyond,
					j: row * LATTICE.tile - beyond,
					columns: across,
					rows: across,
					stride: 1,
				}),
			}))
				wide.set(keyOf(id), id)
		}
		return { wide: [...wide.values()], close }
	}

	const riversOn = (grid: GridSpec) =>
		STREAMS.courseLines({
			grid,
			runs: WATERWAYS.nearRuns({ context: courses, grid }),
			placeOf: (point) =>
				LATTICE.placeOn({ spec: lattice, point, face: grid.face }),
		})

	function area(grid: GridSpec): LocalArea {
		const { heights, drainage } = BLEND.mix({
			lattice,
			stage: "close",
			fade: FADE.close,
			grid,
			window: windowFor,
		})
		const { ground, channels, targetKm } = VALLEYS.finish({
			cells,
			noise,
			lattice,
			courses,
			grid,
			heights,
			topKm,
		})
		return {
			grid,
			spacingKm: LATTICE.metricOf({ spec: lattice, grid }).spacingKm,
			heights,
			lake: ground.lake,
			lakeLevel: ground.lakeKm,
			rivers: riversOn(grid),
			streams: STREAMS.trace({
				seed,
				lattice,
				grid,
				heights,
				drainage,
				targetKm,
				ground,
				channels,
				noise: noise.shape,
			}),
		}
	}

	// Made of the wide windows that an area's close ones rest on, so it costs next to nothing more
	function surroundings(inner: GridSpec): LocalSurroundings {
		const across = (inner.columns - 1) * inner.stride + 2 * SURROUND
		const grid: GridSpec = {
			face: inner.face,
			i: inner.i - SURROUND,
			j: inner.j - SURROUND,
			columns: across / START_STRIDE + 1,
			rows: across / START_STRIDE + 1,
			stride: START_STRIDE,
		}
		const { heights } = BLEND.mix({
			lattice,
			stage: "wide",
			fade: FADE.wide,
			grid,
			window: windowFor,
		})
		const { ground } = VALLEYS.finish({
			cells,
			noise,
			lattice,
			courses,
			grid,
			heights,
			topKm,
		})
		return {
			grid,
			heights,
			lake: ground.lake,
			lakeLevel: ground.lakeKm,
			inland: ground.inland,
			rivers: riversOn(grid),
		}
	}

	return { place, plan, window: windowFor, keep, area, surroundings }
}

export const LOCAL_TERRAIN = { survey, open, coursesOf }
