import type { SphereMesh } from "@/model/mesh/types"
import type {
	ApportionParams,
	ClampParams,
	EulerVelocityAtParams,
	LerpParams,
	MaskedRanksParams,
	NormalizeToP99Params,
	PiecewiseParams,
	RampParams,
	SmoothstepParams,
} from "@/model/shared/math/core/types"

const RAD2DEG = 180 / Math.PI

function clamp({ value, lo, hi }: ClampParams): number {
	return Math.max(lo, Math.min(hi, value))
}

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, value))
}

function normalize(values: number[]): number[] {
	const sum = values.reduce((a, b) => a + b, 0) || 1
	return values.map((v) => v / sum)
}

function lerp({ start, end, position }: LerpParams): number {
	return start + (end - start) * position
}

function smoothstep({ edge0, edge1, x }: SmoothstepParams): number {
	if (edge0 === edge1) return x >= edge0 ? 1 : 0
	const t = clamp01((x - edge0) / (edge1 - edge0))
	return t * t * (3 - 2 * t)
}

function ramp({ range, x }: RampParams): number {
	return smoothstep({ edge0: range[0], edge1: range[1], x })
}

function eulerVelocityAt({
	pole,
	omega,
	x,
	y,
	z,
}: EulerVelocityAtParams): [number, number, number] {
	const [px, py, pz] = pole
	return [
		omega * (py * z - pz * y),
		omega * (pz * x - px * z),
		omega * (px * y - py * x),
	]
}

function getRegionLatLonDegrees(mesh: SphereMesh): {
	latDeg: Float32Array
	lonDeg: Float32Array
} {
	const N = mesh.numRegions
	const latDeg = new Float32Array(N)
	const lonDeg = new Float32Array(N)
	for (let r = 0; r < N; r++) {
		const z = mesh.r_xyz[3 * r + 2]
		latDeg[r] = Math.asin(Math.max(-1, Math.min(1, z))) * RAD2DEG
		lonDeg[r] = Math.atan2(mesh.r_xyz[3 * r + 1], mesh.r_xyz[3 * r]) * RAD2DEG
	}
	return { latDeg, lonDeg }
}

function piecewise({ domain, range, x }: PiecewiseParams): number {
	if (x <= domain[0]) return range[0]
	if (x >= domain[domain.length - 1]) return range[range.length - 1]
	for (let i = 1; i < domain.length; i++) {
		if (x <= domain[i]) {
			const t = (x - domain[i - 1]) / (domain[i] - domain[i - 1])
			return range[i - 1] + t * (range[i] - range[i - 1])
		}
	}
	return range[range.length - 1]
}

function apportion({ shares, total }: ApportionParams): number[] {
	const weight = shares.reduce((sum, share) => sum + share, 0)
	const counts = shares.map(() => 0)
	if (weight <= 0 || total <= 0) return counts
	const exact = shares.map((share) => (total * share) / weight)
	for (let i = 0; i < exact.length; i++) counts[i] = Math.floor(exact[i])
	const order = exact
		.map((value, i) => ({ i, rest: value - counts[i] }))
		.sort((a, b) => b.rest - a.rest || a.i - b.i)
	let left = total - counts.reduce((sum, count) => sum + count, 0)
	for (const { i } of order) {
		if (left <= 0) break
		counts[i]++
		left--
	}
	return counts
}

function maskedRanks({ values, mask }: MaskedRanksParams): Float32Array {
	const order: number[] = []
	for (let i = 0; i < values.length; i++)
		if (mask[i] && values[i] >= 0) order.push(i)
	order.sort((a, b) => values[a] - values[b])
	const ranks = new Float32Array(values.length).fill(-1)
	const last = Math.max(1, order.length - 1)
	for (let r = 0; r < order.length; r++) ranks[order[r]] = r / last
	return ranks
}

function normalizeToP99({ values }: NormalizeToP99Params): Float32Array {
	const nonZero: number[] = []
	for (let i = 0; i < values.length; i++)
		if (values[i] > 1e-5) nonZero.push(values[i])
	if (nonZero.length === 0) return values
	nonZero.sort((a, b) => a - b)
	const p99 =
		nonZero[Math.min(nonZero.length - 1, Math.floor(0.99 * nonZero.length))]
	if (p99 <= 0) return values
	const inv = 1 / p99
	for (let i = 0; i < values.length; i++)
		values[i] = Math.min(1, values[i] * inv)
	return values
}

export const MATH = {
	normalizeToP99,
	maskedRanks,
	apportion,
	clamp,
	clamp01,
	lerp,
	normalize,
	smoothstep,
	ramp,
	eulerVelocityAt,
	getRegionLatLonDegrees,
	piecewise,
}
