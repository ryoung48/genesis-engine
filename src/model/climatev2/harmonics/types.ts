import type { HelmholtzSolver } from "@/model/climatev2/vendor/solver.js"
import type { CellRange } from "@/model/shared/parallel/types"

export interface HarmonicGrid {
	w: number
	h: number
	radiusM: number
}

export interface HarmonicJob {
	frequency: number
	sr: Float64Array
	fr: Float64Array
	fi: Float64Array
	xr: Float64Array
	xi: Float64Array | null
}

export interface HarmonicBatchParams {
	grid: HarmonicGrid
	diffusion: number
	eastDiffusion: number
	u: Float64Array | null
	v: Float64Array | null
	gamma: number
	faces: { e: Float64Array; n: Float64Array } | null
	heatCapacity: Float64Array
	omega: number
	relax: number
	tol: number
	deflate: boolean
	jobs: HarmonicJob[]
}

export interface HarmonicKernelParams extends HarmonicBatchParams, CellRange {
	metrics: Float64Array
}

export interface HarmonicBatchResult {
	cycles: number[]
	operatorMs: number
	solveMs: number
	wallMs: number
}

export interface HarmonicSolverCache {
	key: string
	solver: HelmholtzSolver
}
