import * as THREE from "three"
import { expect, it } from "vitest"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { COAST_WAVES } from "@/ui/genesis/renderer/coast-waves"
import { TOWN_CLEARINGS } from "@/ui/genesis/renderer/town-clearings"

const point = (angle: number) => [Math.cos(angle), Math.sin(angle), 0]

it("measures sea faces from the coast and leaves land and open sea without waves", () => {
	// A strip of regions 0.1 radians apart: one of land, then sea. Triangle i lies between regions i and i + 1.
	const count = 6
	const last = count - 1
	const angles = Array.from({ length: count }, (_value, i) => i * 0.1)
	const between = angles.slice(0, last)
	const world = {
		isLand: Uint8Array.from(angles, (_value, i) => (i === 0 ? 1 : 0)),
		mesh: {
			numRegions: count,
			numTriangles: last,
			numSides: 2 * last,
			r_xyz: Float32Array.from(angles.flatMap(point)),
			t_xyz: Float32Array.from(between.flatMap((a) => point(a + 0.05))),
			s_begin_r: Int32Array.from(between.flatMap((_a, i) => [i, i + 1])),
			s_end_r: Int32Array.from(between.flatMap((_a, i) => [i + 1, i])),
			s_inner_t: Int32Array.from(between.flatMap((_a, i) => [i, i])),
			s_outer_t: Int32Array.from(between.flatMap((_a, i) => [i, i])),
			adjOffset: Int32Array.from([0, 1, 3, 5, 7, 9, 10]),
			adjList: Int32Array.from([1, 0, 2, 1, 3, 2, 4, 3, 5, 4]),
		},
	} as unknown as SerializedGenesisWorld
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute(
		"lonLat",
		new THREE.BufferAttribute(new Float32Array(), 2),
	)
	const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())
	mesh.userData.faceSides = Int32Array.from({ length: 2 * last }, (_v, i) => i)

	COAST_WAVES.setVisible({
		mesh,
		world,
		worldPerRadian: 1,
		visible: true,
		clearings: TOWN_CLEARINGS.create().uniforms,
	})

	const distance = geometry.getAttribute("shoreDistance")
	const center = (side: number) => distance.getX(3 * side + 2)
	expect(center(0)).toBe(1000)
	expect(distance.getX(3)).toBe(0)
	expect(center(1)).toBeCloseTo(0.05, 3)
	expect(center(3)).toBeCloseTo(0.15, 2)
	expect(center(5)).toBeCloseTo(0.25, 2)
	expect(center(9)).toBe(1000)
})
