import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import type {
	FlowParams,
	FlowPaths,
	SmearParams,
	TracePathsParams,
} from "@/model/geography/deformable-lid/flow/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const F = DEFORMABLE_CONFIG.flow
const FLOW_SALT = 0x6d21
const POLE_Z = 0.9999

function heading({
	mesh,
	seed,
	belts,
	rings,
	coronae,
}: FlowParams): Float32Array {
	const n = mesh.numRegions
	const { adjOffset, adjList, r_xyz } = mesh
	const waves = SWELLS.waves({ mesh, seed: (seed ^ FLOW_SALT) >>> 0 })
	const stream = Float32Array.from({ length: n }, (_, r) =>
		waves({ r, km: F.waveKm, octaves: 1 }),
	)
	const out = new Float32Array(3 * n)
	const slope = (r: number): Vec3 => {
		const sum: Vec3 = [0, 0, 0]
		for (let k = adjOffset[r]; k < adjOffset[r + 1]; k++) {
			const nb = adjList[k]
			const rise = stream[nb] - stream[r]
			for (let i = 0; i < 3; i++)
				sum[i] += rise * (r_xyz[3 * nb + i] - r_xyz[3 * r + i])
		}
		return sum
	}
	for (let r = 0; r < n; r++) {
		const up = VEC3.at({ xyz: r_xyz, cell: r })
		const east = VEC3.unit(
			VEC3.cross({
				a: Math.abs(up[2]) < POLE_Z ? [0, 0, 1] : [1, 0, 0],
				b: up,
			}),
		)
		const north = VEC3.cross({ a: up, b: east })
		let cos2 = 0
		let sin2 = 0
		const lean = (along: Vec3, weight: number) => {
			const e = VEC3.dot({ a: along, b: east })
			const k = VEC3.dot({ a: along, b: north })
			const size = e * e + k * k
			if (size === 0) return
			cos2 += (weight * (e * e - k * k)) / size
			sin2 += (weight * 2 * e * k) / size
		}
		lean(VEC3.cross({ a: up, b: slope(r) }), 1)
		lean(
			[belts.along[3 * r], belts.along[3 * r + 1], belts.along[3 * r + 2]],
			F.beltWeight * belts.nearShare[r],
		)
		if (rings.nearest[r] >= 0) {
			const { at, pitch } = coronae[rings.nearest[r]]
			const around = VEC3.unit(VEC3.cross({ a: at, b: up }))
			lean(
				VEC3.rotateAbout({ p: around, axis: up, angle: pitch }),
				F.coronaWeight * MATH.ramp({ range: F.coronaFrom, x: rings.t[r] }),
			)
		}
		const angle = 0.5 * Math.atan2(sin2, cos2)
		for (let i = 0; i < 3; i++)
			out[3 * r + i] = Math.cos(angle) * east[i] + Math.sin(angle) * north[i]
	}
	return out
}

function trace({ mesh, heading: way, reachKm }: TracePathsParams): FlowPaths {
	const { numRegions: n, adjOffset, adjList, r_xyz } = mesh
	const stepKm = Math.max(
		F.stepEdges * DISCS.meshEdgeKm(n),
		reachKm / F.mostSteps,
	)
	const steps = Math.max(1, Math.round(reachKm / stepKm))
	const wide = 2 * steps + 1
	const cells = new Int32Array(wide * n)
	const angle = stepKm / SWELLS.earthKm
	for (let r = 0; r < n; r++) {
		cells[wide * r + steps] = r
		for (const side of [-1, 1]) {
			let x = r_xyz[3 * r]
			let y = r_xyz[3 * r + 1]
			let z = r_xyz[3 * r + 2]
			let dx = side * way[3 * r]
			let dy = side * way[3 * r + 1]
			let dz = side * way[3 * r + 2]
			let cell = r
			for (let i = 1; i <= steps; i++) {
				x += angle * dx
				y += angle * dy
				z += angle * dz
				const size = 1 / Math.sqrt(x * x + y * y + z * z)
				x *= size
				y *= size
				z *= size
				let nearest =
					x * r_xyz[3 * cell] +
					y * r_xyz[3 * cell + 1] +
					z * r_xyz[3 * cell + 2]
				for (let from = -1; from !== cell; ) {
					from = cell
					for (let k = adjOffset[from]; k < adjOffset[from + 1]; k++) {
						const nb = adjList[k]
						const cos =
							x * r_xyz[3 * nb] + y * r_xyz[3 * nb + 1] + z * r_xyz[3 * nb + 2]
						if (cos <= nearest) continue
						nearest = cos
						cell = nb
					}
				}
				const wx = way[3 * cell]
				const wy = way[3 * cell + 1]
				const wz = way[3 * cell + 2]
				const sign = wx * dx + wy * dy + wz * dz < 0 ? -1 : 1
				dx = sign * wx
				dy = sign * wy
				dz = sign * wz
				cells[wide * r + steps + side * i] = cell
			}
		}
	}
	return { steps, stepKm, cells }
}

function smear({ paths, values, km }: SmearParams): Float32Array {
	const { steps, stepKm, cells } = paths
	const wide = 2 * steps + 1
	const reach = MATH.clamp({
		value: Math.round(km / stepKm),
		lo: 1,
		hi: steps,
	})
	const weights = Array.from(
		{ length: reach + 1 },
		(_, i) => 0.5 + 0.5 * Math.cos((Math.PI * i) / (reach + 1)),
	)
	const total = weights.reduce((sum, weight) => sum + 2 * weight, -weights[0])
	return Float32Array.from(values, (value, r) => {
		const centre = wide * r + steps
		let sum = weights[0] * value
		for (let i = 1; i <= reach; i++)
			sum +=
				weights[i] * (values[cells[centre - i]] + values[cells[centre + i]])
		return sum / total
	})
}

export const FLOW = { heading, trace, smear }
