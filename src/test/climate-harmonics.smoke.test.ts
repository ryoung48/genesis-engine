import { expect, it } from "vitest"
import { CLIMATEV2_HARMONICS } from "@/model/climatev2/harmonics"
import type { HarmonicBatchParams } from "@/model/climatev2/harmonics/types"
import { CLIMATEV2_TIMING } from "@/model/climatev2/timing"
import { HelmholtzSolver } from "@/model/climatev2/vendor/solver.js"

function fixture(): HarmonicBatchParams {
	const grid = { w: 24, h: 12, radiusM: 6371000 }
	const n = grid.w * grid.h
	const field = (value: (cell: number) => number) => {
		const out = new Float64Array(n)
		for (let c = 0; c < n; c++) out[c] = value(c)
		return out
	}
	return {
		grid,
		diffusion: 0.3,
		eastDiffusion: 0.5,
		u: field((c) => Math.sin(c / 17)),
		v: field((c) => Math.cos(c / 11)),
		gamma: 1,
		faces: { e: field(() => 0.9), n: field(() => 0.8) },
		heatCapacity: field((c) => 100 + c),
		omega: 0.000002,
		relax: 0.8,
		tol: 0.0001,
		deflate: false,
		jobs: [0, 1, 2].map((frequency) => ({
			frequency,
			sr: field((c) => 2 + c / n),
			fr: field((c) => Math.sin(c / 13)),
			fi: field((c) => (frequency ? Math.cos(c / 7) : 0)),
			xr: field((c) => 0.1 + c / n),
			xi: frequency ? field((c) => c / n) : null,
		})),
	}
}

function reference(params: HarmonicBatchParams) {
	const solver = new HelmholtzSolver(
		params.grid,
		params.diffusion,
		params.eastDiffusion,
	)
	return params.jobs.map((job) => {
		const si = Float64Array.from(
			params.heatCapacity,
			(capacity) => job.frequency * params.omega * capacity,
		)
		solver.setOperator(
			job.sr,
			si,
			params.u,
			params.v,
			params.gamma,
			params.faces,
		)
		const nr = new Float64Array(job.xr)
		const ni = job.xi ? new Float64Array(job.xi) : new Float64Array(nr.length)
		const result = solver.solve(job.fr, job.fi, nr, ni, {
			maxCycles: 30,
			tol: params.tol,
			deflate: params.deflate,
		})
		for (let c = 0; c < nr.length; c++) {
			nr[c] = job.xr[c] + params.relax * (nr[c] - job.xr[c])
			if (job.xi) ni[c] = job.xi[c] + params.relax * (ni[c] - job.xi[c])
		}
		return { xr: nr, xi: job.xi ? ni : null, cycles: result.cycles }
	})
}

it.each([
	false,
	true,
])("preserves real and complex solves with deflation %s", (deflate) => {
	const params = fixture()
	params.deflate = deflate
	const expected = reference(params)
	const result = CLIMATEV2_HARMONICS.batch(params)
	expect(result.cycles).toEqual(expected.map((entry) => entry.cycles))
	for (let i = 0; i < expected.length; i++) {
		expect(params.jobs[i].xr).toEqual(expected[i].xr)
		expect(params.jobs[i].xi).toEqual(expected[i].xi)
	}
})

it("retains nested climate timing without summing worker computation times", () => {
	const children = CLIMATEV2_TIMING.temperature({
		setup: 10,
		forcing: 20,
		harmonics: 30,
		operator: 25,
		solve: 50,
		output: 40,
	})
	const stages = CLIMATEV2_TIMING.toStages([
		{ stage: "temperature", ms: 120, children },
	])
	expect(stages[0].ms).toBe(120)
	expect(stages[0].children.map((entry) => entry.ms)).toEqual([10, 20, 30, 40])
})
