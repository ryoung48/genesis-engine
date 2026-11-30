import type {
	HarmonicBatchParams,
	HarmonicBatchResult,
	HarmonicKernelParams,
	HarmonicSolverCache,
} from "@/model/climatev2/harmonics/types"
import { HelmholtzSolver } from "@/model/climatev2/vendor/solver.js"
import { PARALLEL } from "@/model/shared/parallel"

let cached: HarmonicSolverCache | null = null

function kernel(params: HarmonicKernelParams): void {
	const { grid, diffusion, eastDiffusion, jobs, metrics } = params
	const key = `${grid.w}|${grid.h}|${grid.radiusM}|${diffusion}|${eastDiffusion}`
	if (cached?.key !== key)
		cached = {
			key,
			solver: new HelmholtzSolver(grid, diffusion, eastDiffusion),
		}
	const solver = cached.solver
	for (let index = params.start; index < params.end; index++) {
		const job = jobs[index]
		const n = job.fr.length
		const si = new Float64Array(n)
		if (job.frequency !== 0)
			for (let c = 0; c < n; c++)
				si[c] = job.frequency * params.omega * params.heatCapacity[c]
		let startedAt = performance.now()
		solver.setOperator(
			job.sr,
			si,
			params.u,
			params.v,
			params.gamma,
			params.faces,
		)
		metrics[index * 4] = performance.now() - startedAt
		startedAt = performance.now()
		const nr = new Float64Array(job.xr)
		const ni = job.xi ? new Float64Array(job.xi) : new Float64Array(n)
		const result = solver.solve(job.fr, job.fi, nr, ni, {
			tol: params.tol,
			maxCycles: 30,
			deflate: params.deflate,
		})
		for (let c = 0; c < n; c++) {
			job.xr[c] += params.relax * (nr[c] - job.xr[c])
			if (job.xi) job.xi[c] += params.relax * (ni[c] - job.xi[c])
		}
		metrics[index * 4 + 1] = performance.now() - startedAt
		metrics[index * 4 + 2] = result.cycles
		metrics[index * 4 + 3] = result.rel
	}
}

function batch(params: HarmonicBatchParams): HarmonicBatchResult {
	const startedAt = performance.now()
	const shared = new Map<Float64Array, Float64Array>()
	const share = (field: Float64Array) => {
		let result = shared.get(field)
		if (!result) {
			result = PARALLEL.shared(field)
			shared.set(field, result)
		}
		return result
	}
	const jobs = params.jobs.map((job) => ({
		...job,
		sr: share(job.sr),
		fr: share(job.fr),
		fi: share(job.fi),
		xr: share(job.xr),
		xi: job.xi ? share(job.xi) : null,
	}))
	const metrics = PARALLEL.shared(new Float64Array(jobs.length * 4))
	PARALLEL.mapItems({
		task: "temperatureHarmonics",
		kernel,
		count: jobs.length,
		payload: {
			...params,
			grid: {
				w: params.grid.w,
				h: params.grid.h,
				radiusM: params.grid.radiusM,
			},
			u: params.u ? share(params.u) : null,
			v: params.v ? share(params.v) : null,
			faces: params.faces
				? { e: share(params.faces.e), n: share(params.faces.n) }
				: null,
			heatCapacity: share(params.heatCapacity),
			jobs,
			metrics,
		},
	})
	let operatorMs = 0
	let solveMs = 0
	const cycles: number[] = []
	for (let index = 0; index < jobs.length; index++) {
		params.jobs[index].xr.set(jobs[index].xr)
		params.jobs[index].xi?.set(jobs[index].xi!)
		operatorMs += metrics[index * 4]
		solveMs += metrics[index * 4 + 1]
		cycles.push(metrics[index * 4 + 2])
	}
	return { cycles, operatorMs, solveMs, wallMs: performance.now() - startedAt }
}

export const CLIMATEV2_HARMONICS = { batch, kernel }
