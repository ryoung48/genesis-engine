import * as THREE from "three"
import type {
	PlantRing,
	PlantsParams,
	PlantsView,
	ScenePlants,
} from "@/ui/genesis/local-terrain/scene/plants/types"
import { FLAT_VERTEX } from "@/ui/genesis/local-terrain/scene/shaders/ground"
import {
	PLACE_FRAGMENT,
	PLANT_FRAGMENT,
	PLANT_VERTEX,
} from "@/ui/genesis/local-terrain/scene/shaders/plants"

const DEFINES: Record<PlantRing["kind"], Record<string, string>> = {
	tree: { TREE: "" },
	clump: { TREE: "", CLUMP: "" },
	bush: { BUSH: "" },
	stone: { STONE: "" },
	grass: { GRASS: "" },
}
// Smallest a lattice point can be, in km
const POINT_KM = 0.17
const TRUNK_SIDES = 5
const BLADES = 8

interface Shape {
	position: number[]
	// 0 a trunk, 1 a crown, 2 to 4 the corners of a spray of leaves
	crown: number[]
	// From the point of the crown a leaf hangs on to its own corners
	leaf: number[]
	index: number[]
}

const emptyShape = (): Shape => ({
	position: [],
	crown: [],
	leaf: [],
	index: [],
})

interface TubeParams {
	shape: Shape
	around: number
	up: number
	crown: number
}

// Rings of points from foot to top. Shaders give them their width
function tube({ shape, around, up, crown }: TubeParams): void {
	const first = shape.crown.length
	for (let v = 0; v <= up; v++)
		for (let u = 0; u < around; u++) {
			const angle = (2 * Math.PI * (u + (v % 2) / 2)) / around
			shape.position.push(Math.cos(angle), v / up, Math.sin(angle))
			shape.crown.push(crown)
			shape.leaf.push(0, 0, 0)
		}
	for (let v = 0; v < up; v++)
		for (let u = 0; u < around; u++) {
			const a = first + v * around + u
			const b = first + v * around + ((u + 1) % around)
			shape.index.push(a, a + around, b, b, a + around, b + around)
		}
}

function lump({ around, up }: { around: number; up: number }): Shape {
	const shape: Shape = emptyShape()
	tube({ shape, around, up, crown: 1 })
	// A rounded heap: rings draw in toward the top
	for (let at = 0; at < shape.crown.length; at++) {
		const v = shape.position[3 * at + 1]
		const wide = Math.sqrt(Math.max(0, 1 - v * v * 0.98))
		shape.position[3 * at] *= wide
		shape.position[3 * at + 2] *= wide
	}
	return shape
}

// Sprays of leaves all over a crown, spread evenly by the golden angle
function addLeaves({ shape, leaves }: { shape: Shape; leaves: number }): void {
	for (let leaf = 0; leaf < leaves; leaf++) {
		const angle = leaf * 2.39996
		const v = 0.04 + (0.94 * (leaf + 0.5)) / leaves
		const [x, z] = [Math.cos(angle), Math.sin(angle)]
		const first = shape.crown.length
		const tilt = Math.sin(leaf * 7.13)
		const wide = 0.55 + 0.35 * Math.sin(leaf * 3.7)
		const sprays = [
			[-z * wide, tilt * 0.5, x * wide],
			[z * wide, -tilt * 0.5, -x * wide],
			[x * 0.8, 0.75 + 0.35 * tilt, z * 0.8],
		]
		sprays.forEach((spray, corner) => {
			shape.position.push(x, v, z)
			shape.crown.push(2 + corner)
			shape.leaf.push(...spray)
		})
		shape.index.push(first, first + 1, first + 2)
	}
}

function blades(): Shape {
	const shape: Shape = emptyShape()
	for (let blade = 0; blade < BLADES; blade++) {
		const angle = (2 * Math.PI * blade) / BLADES
		const [x, z] = [Math.cos(angle), Math.sin(angle)]
		const first = shape.crown.length
		const lean = 0.35 + 0.3 * (blade % 2)
		shape.position.push(
			...[x * 0.3 - z * 0.055, 0, z * 0.3 + x * 0.055],
			...[x * 0.3 + z * 0.055, 0, z * 0.3 - x * 0.055],
			...[x * (0.3 + lean), 1 - 0.2 * (blade % 3), z * (0.3 + lean)],
		)
		shape.crown.push(1, 1, 1)
		shape.leaf.push(0, 0, 0, 0, 0, 0, 0, 0, 0)
		shape.index.push(first, first + 1, first + 2)
	}
	return shape
}

function shapeOf({ kind, shape: [around, up], leaves }: PlantRing): Shape {
	if (kind === "grass") return blades()
	if (kind === "stone") return lump({ around, up })
	const shape: Shape = emptyShape()
	if (kind !== "bush") tube({ shape, around, up, crown: 1 })
	if (kind === "tree" && around > TRUNK_SIDES)
		tube({ shape, around: TRUNK_SIDES, up: 1, crown: 0 })
	addLeaves({ shape, leaves })
	return shape
}

function create({
	renderer,
	scene,
	rings,
	shared,
	near,
}: PlantsParams): ScenePlants {
	const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
	const sheet = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(
		new THREE.PlaneGeometry(2, 2),
	)
	sheet.frustumCulled = false
	const stands = rings.map((ring) => {
		const { position, crown, leaf, index } = shapeOf(ring)
		const geometry = new THREE.InstancedBufferGeometry()
		geometry.setAttribute(
			"position",
			new THREE.Float32BufferAttribute(position, 3),
		)
		geometry.setAttribute("aCrown", new THREE.Float32BufferAttribute(crown, 1))
		geometry.setAttribute("aLeaf", new THREE.Float32BufferAttribute(leaf, 3))
		geometry.setIndex(index)
		geometry.instanceCount = ring.side * ring.side
		const middle = { value: new THREE.Vector2() }
		const cells = {
			uPlaced: { value: new THREE.Vector2() },
			uSide: { value: ring.side },
			uPerPoint: { value: ring.perPoint },
		}
		const defines = {
			...DEFINES[ring.kind],
			BLADE: ring.blade,
			// Leaves along and across a spray
			ROWS: ring.kind === "tree" ? "vec2(15., 13.)" : "vec2(8., 7.)",
			BODY: ring.leaves ? "0.55" : "1.",
			...(ring.kind === "tree" && ring.leaves ? { AIRY: "" } : {}),
		}
		const spots = new THREE.WebGLRenderTarget(ring.side, ring.side, {
			count: 3,
			type: THREE.HalfFloatType,
			format: THREE.RGBAFormat,
			minFilter: THREE.NearestFilter,
			magFilter: THREE.NearestFilter,
			depthBuffer: false,
		})
		const [tSize, tColor, tSun] = spots.textures
		const spot = new THREE.ShaderMaterial({
			glslVersion: THREE.GLSL3,
			vertexShader: FLAT_VERTEX,
			fragmentShader: PLACE_FRAGMENT,
			defines,
			uniforms: { ...shared, ...near, ...cells },
		})
		const mesh = new THREE.Mesh(
			geometry,
			new THREE.ShaderMaterial({
				vertexShader: PLANT_VERTEX,
				fragmentShader: PLANT_FRAGMENT,
				defines,
				side: THREE.DoubleSide,
				uniforms: {
					...shared,
					...cells,
					tSize: { value: tSize },
					tColor: { value: tColor },
					tSun: { value: tSun },
					uMiddle: middle,
					uRange: { value: new THREE.Vector2(...ring.range) },
				},
			}),
		)
		mesh.frustumCulled = false
		mesh.visible = false
		scene.add(mesh)
		// How far the view can go before the cells around it run out
		const slack = ring.side / ring.perPoint / 2 - ring.range[1] / POINT_KM
		return {
			...{ ring, mesh, middle, spot, spots, slack, stale: true },
			placed: cells.uPlaced.value,
		}
	})

	function place({ at, distanceKm, redrawn }: PlantsView) {
		for (const stand of stands) {
			const { ring, mesh, middle, placed, slack } = stand
			mesh.visible = distanceKm <= ring.within
			middle.value.copy(at)
			stand.stale ||= redrawn || placed.distanceTo(at) > slack
			if (!mesh.visible || !stand.stale) continue
			placed.copy(at)
			sheet.material = stand.spot
			renderer.setRenderTarget(stand.spots)
			renderer.render(sheet, flat)
			renderer.setRenderTarget(null)
			stand.stale = false
		}
	}

	function reset() {
		for (const stand of stands) stand.stale = true
	}

	function dispose() {
		sheet.geometry.dispose()
		for (const { mesh, spot, spots } of stands) {
			spot.dispose()
			spots.dispose()
			scene.remove(mesh)
			mesh.geometry.dispose()
			mesh.material.dispose()
		}
	}
	return { place, reset, dispose }
}

export const SCENE_PLANTS = { create }
