import type {
	AirMassBatchParams,
	AirMassKernelParams,
} from "@/model/climatev2/air-masses/types"
import { HelmholtzSolver } from "@/model/climatev2/vendor/solver.js"
import { PARALLEL } from "@/model/shared/parallel"

const AIR_CYCLES = 6

function kernel(params: AirMassKernelParams): void {
	const {
		grid,
		jobs,
		c0,
		c1r,
		c1i,
		c2r,
		c2i,
		landFrac,
		landKm,
		lapseEff,
		uM,
		vM,
		out,
	} = params
	const n = grid.w * grid.h
	const solver = new HelmholtzSolver(grid, 0, 0)
	const zero = new Float64Array(n)
	const sig = new Float64Array(n)
	const u = new Float64Array(n)
	const v = new Float64Array(n)
	const theta = new Float64Array(n)
	const rhs = new Float64Array(n)
	const real = new Float64Array(n)
	const imaginary = new Float64Array(n)
	const day = 86400
	const sSea = 1 / (params.seaDays * day)
	for (let index = params.start; index < params.end; index++) {
		const { time, sun } = jobs[index]
		const th = (2 * Math.PI * time) / 12
		const co = Math.cos(th),
			sn = Math.sin(th),
			co2 = Math.cos(2 * th),
			sn2 = Math.sin(2 * th)
		const pos = time - 0.5,
			m0 = Math.floor(pos),
			fm = pos - m0,
			ma = ((m0 % 12) + 12) % 12,
			mb = (ma + 1) % 12
		for (let c = 0; c < n; c++) {
			const t =
				c0[c] +
				2 * (c1r[c] * co - c1i[c] * sn) +
				2 * (c2r[c] * co2 - c2i[c] * sn2)
			const f = landFrac[c]
			const iceX = (params.iceWarmC - t) / (params.iceWarmC - params.iceColdC)
			const ice = iceX <= 0 ? 0 : iceX >= 1 ? 1 : iceX * iceX * (3 - 2 * iceX)
			let x = (params.mixedSun - sun[c]) / (params.mixedSun - params.stableSun)
			x = x <= 0 ? 0 : x >= 1 ? 1 : x
			const dark = x * x * (3 - 2 * x)
			const sLand =
				1 / ((params.sunDays + (params.darkDays - params.sunDays) * dark) * day)
			sig[c] = f * sLand + (1 - f) * ((1 - ice) * sSea + ice * sLand)
			theta[c] = t + (params.dryLapse - lapseEff[c]) * f * landKm[c]
			rhs[c] = sig[c] * theta[c]
			u[c] = (1 - fm) * uM[ma * n + c] + fm * uM[mb * n + c]
			v[c] = (1 - fm) * vM[ma * n + c] + fm * vM[mb * n + c]
		}
		real.set(theta)
		imaginary.fill(0)
		solver.setOperator(sig, zero, u, v, 1, params.faces)
		solver.solve(rhs, zero, real, imaginary, {
			maxCycles: AIR_CYCLES,
			tol: 1e-4,
		})
		for (let c = 0; c < n; c++)
			out[index * n + c] =
				real[c] - (params.dryLapse - lapseEff[c]) * landFrac[c] * landKm[c]
	}
}

function batch(params: AirMassBatchParams): Float64Array[] {
	const out = PARALLEL.shared(
		new Float64Array(params.jobs.length * params.grid.w * params.grid.h),
	)
	PARALLEL.mapItems({
		task: "temperatureAirMasses",
		kernel,
		count: params.jobs.length,
		payload: {
			...params,
			jobs: params.jobs.map((job) => ({
				...job,
				sun: PARALLEL.shared(job.sun),
			})),
			c0: PARALLEL.shared(params.c0),
			c1r: PARALLEL.shared(params.c1r),
			c1i: PARALLEL.shared(params.c1i),
			c2r: PARALLEL.shared(params.c2r),
			c2i: PARALLEL.shared(params.c2i),
			landFrac: PARALLEL.shared(params.landFrac),
			landKm: PARALLEL.shared(params.landKm),
			lapseEff: PARALLEL.shared(params.lapseEff),
			uM: PARALLEL.shared(params.uM),
			vM: PARALLEL.shared(params.vM),
			faces: params.faces
				? {
						e: PARALLEL.shared(params.faces.e),
						n: PARALLEL.shared(params.faces.n),
					}
				: null,
			out,
		},
	})
	const n = params.grid.w * params.grid.h
	const fields: Float64Array[] = []
	for (let index = 0; index < params.jobs.length; index++)
		fields.push(out.subarray(index * n, (index + 1) * n))
	return fields
}

export const CLIMATEV2_AIR_MASSES = { batch, kernel }
