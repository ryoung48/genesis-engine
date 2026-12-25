import * as THREE from "three"
import type {
	AverageTriangleValuesInput,
	CenterCornersParams,
	CornerValuesParams,
} from "@/ui/genesis/renderer/triangle-values/types"

function average({ mesh, values }: AverageTriangleValuesInput): Float32Array {
	const result = new Float32Array(mesh.numTriangles)
	for (let triangle = 0; triangle < mesh.numTriangles; triangle++) {
		const offset = triangle * 3
		result[triangle] =
			(values[mesh.s_begin_r[offset]] +
				values[mesh.s_begin_r[offset + 1]] +
				values[mesh.s_begin_r[offset + 2]]) /
			3
	}
	return result
}

/** Map faces end on the region's centre. Globe faces hold it second or third, depending on their winding. */
function centerCorners({ mesh, world }: CenterCornersParams): Uint8Array {
	const { geometry, userData } = mesh
	if (userData.centerCorners) return userData.centerCorners
	const { s_begin_r, r_xyz } = world.mesh
	const faceSides: Int32Array = userData.faceSides
	const result = new Uint8Array(faceSides.length).fill(2)
	if (!geometry.hasAttribute("lonLat")) {
		const position = geometry.getAttribute("position")
		const corner = new THREE.Vector3()
		const center = new THREE.Vector3()
		faceSides.forEach((side, face) => {
			center.fromArray(r_xyz, 3 * s_begin_r[side])
			const gaps = [1, 2].map((k) =>
				corner
					.fromBufferAttribute(position, 3 * face + k)
					.normalize()
					.distanceToSquared(center),
			)
			if (gaps[0] < gaps[1]) result[face] = 1
		})
	}
	userData.centerCorners = result
	return result
}

/** One value per vertex of the globe or map mesh, from values held by regions and triangles. */
function corners({
	mesh,
	world,
	regions,
	triangles,
	skip,
}: CornerValuesParams): Float32Array {
	const { s_begin_r, s_inner_t, s_outer_t } = world.mesh
	const faceSides: Int32Array = mesh.userData.faceSides
	const centers = centerCorners({ mesh, world })
	const values = new Float32Array(faceSides.length * 3).fill(skip)
	faceSides.forEach((side, face) => {
		const region = s_begin_r[side]
		if (regions[region] === skip) return
		const center = centers[face]
		values[3 * face] = triangles[s_inner_t[side]]
		values[3 * face + center] = regions[region]
		values[3 * face + 3 - center] = triangles[s_outer_t[side]]
	})
	return values
}

export const TRIANGLE_VALUES = { average, corners }
