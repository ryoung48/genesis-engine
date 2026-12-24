import * as THREE from "three"
import type {
	ApplyLakeShoresParams,
	FaceDirectionsParams,
} from "@/ui/genesis/renderer/types"
import {
	computeLakeSeasonShores,
	LAKE_SHORE_MASK,
} from "@/ui/genesis/shared/lake-season-overlay"
import { EXPOSED_SHORE_COLOR } from "@/ui/genesis/shared/region-colors/palette"

// Further than any ring reaches, for the faces of regions with fewer than three shore edges
const NO_SHORE = 1000

export const LAKE_SHORE_GLSL = `
	const vec3 EXPOSED_SHORE = vec3(${EXPOSED_SHORE_COLOR.map((c) => c.toFixed(4)).join(", ")});
	vec3 withLakeShore(vec3 water, vec3 shore, vec3 shoreDistances) {
		float d = min(shoreDistances.x, min(shoreDistances.y, shoreDistances.z));
		float inWater = clamp((d - 1.0) / max(fwidth(d), 1e-5) + 0.5, 0.0, 1.0);
		return mix(shore, water, inWater);
	}
`

function faceDirections({
	geometry,
	face,
}: FaceDirectionsParams): THREE.Vector3[] {
	const lonLat = geometry.getAttribute("lonLat")
	const position = geometry.getAttribute("position")
	return [0, 1, 2].map((vertex) => {
		const index = face * 3 + vertex
		if (!lonLat)
			return new THREE.Vector3()
				.fromBufferAttribute(position, index)
				.normalize()
		const lon = lonLat.getX(index)
		const lat = lonLat.getY(index)
		return new THREE.Vector3(
			Math.cos(lat) * Math.cos(lon),
			Math.cos(lat) * Math.sin(lon),
			Math.sin(lat),
		)
	})
}

// A lake face's occColor holds no colour: each component is the distance to one of the three nearest shore edges, in
// ring widths
export function applyLakeShores({
	meshObject,
	faceToRegion,
	world,
	occupationOverlay,
}: ApplyLakeShoresParams): void {
	if (!meshObject || !occupationOverlay) return
	const { geometry } = meshObject
	const distances = geometry.getAttribute("occColor")
	const { normals, ringWidth } = computeLakeSeasonShores(world)
	for (let face = 0; face < faceToRegion.length; face++) {
		const region = faceToRegion[face]
		if (occupationOverlay[region * 4 + 3] !== LAKE_SHORE_MASK) continue
		const list = normals.get(region) ?? []
		const corners = faceDirections({ geometry, face })
		const edges: number[][] = []
		for (let i = 0; i < list.length; i += 3) {
			const normal = new THREE.Vector3(list[i], list[i + 1], list[i + 2])
			edges.push(corners.map((c) => c.dot(normal) / ringWidth[region]))
		}
		const sum = (edge: number[]) => edge[0] + edge[1] + edge[2]
		edges.sort((a, b) => sum(a) - sum(b))
		for (let vertex = 0; vertex < 3; vertex++)
			distances.setXYZ(
				face * 3 + vertex,
				edges[0]?.[vertex] ?? NO_SHORE,
				edges[1]?.[vertex] ?? NO_SHORE,
				edges[2]?.[vertex] ?? NO_SHORE,
			)
	}
	distances.needsUpdate = true
}
